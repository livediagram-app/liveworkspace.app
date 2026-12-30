// An article's writing laid out without a browser (docs/specs/015-api/mcp-server.md §5, docs/specs/007-editor/
// article-pages.md "Everywhere a page goes"): what an agent's preview draws of an article page, and how many pages
// the writing reaches. The editor lays the writing out in the browser and reads the words off where they land
// (apps/editor/lib/article/article-snapshot.ts); here every block is set as app/article-pages.css sets it (its size,
// weight, face, line height and margins, from the article's resolved style), its words wrapped at an estimated width
// and flowed down the article's pages, a page break starting the next. An estimate: a line may break a word earlier
// or later than the browser would, so a long article can end a few lines off. Pure.
import { articleListMarkers, articlesOf } from '@liveworkspace/article/article-flow';
import { articleBandsFor, bandDate } from '@liveworkspace/article/article-bands';
import type { ArticleDrawOp } from '@liveworkspace/element-model/article-draw-ops';
import {
  ARTICLE_HEADER_BAND_PX,
  ARTICLE_LINE_HEIGHT,
  ARTICLE_PARAGRAPH_SPACE,
  ARTICLE_TEXT_SIZE_PX,
  articleMarginPx,
  articleTopMarginPx,
  resolveArticleStyle,
} from './article-style';
import type { ArticleRun } from '@liveworkspace/article/article-flow';
import type { ArticleTableBlock } from '@liveworkspace/article/article-table';
import { articleTocEntries, tocDepthOf } from '@liveworkspace/article/article-toc';
import { hexToRgb } from '@liveworkspace/element-model/colour-math';
import { isLightColor } from '@liveworkspace/document-model/colors';
import { resolveFontStack } from '@liveworkspace/model-core/fonts';
import { legibleOn, pageFillTone } from './page-content';
import { drawsPageMetaRow, PAGE_META_ROW } from './page-meta-row';
import type { LaidOutPage } from './page';
import { isContinuousPage } from './page-sizes';
import {
  MONO,
  drawnWidth,
  estimatedWidth,
  partsOf,
  readsRightToLeft,
  segmentsOf,
  styledText,
  withTabsOpen,
  wrapEstimated,
  wrapMeasured,
  type ArticleTextMeasure,
  type Segment,
  type Style,
} from '@liveworkspace/article/article-lines';
import {
  articleLineOps,
  articleSegmentFont,
  articleSegmentSize,
  type ArticleLineType,
} from '@liveworkspace/element-model/article-line-ops';
import { setOf } from './article-layout-set';
export {
  BOLD_EM,
  estimatedWidth,
  wrapEstimated,
  wrapMeasured,
  type ArticleTextMeasure,
} from '@liveworkspace/article/article-lines';

type EstimatedArticle = {
  // Each page's operations, by page id.
  ops: Map<string, ArticleDrawOp[]>;
  // How many pages the writing reaches: its own, and those the editor would add after its last.
  pagesUsed: number;
  // The pages it would add (the editor grows an article to the pages its writing reaches): each like the article's
  // last page, its id that page's with `~n`, set far off the canvas so no element is on it.
  added: LaidOutPage[];
  // Whether it runs past ARTICLE_ESTIMATE_PAGES_MAX pages even so.
  overflows: boolean;
  // On a continuous page (docs/specs/030-knowledgebase/knowledgebases-and-pages.md "The continuous page"): how tall
  // the page must be for the writing, from its top to the foot of its bottom margin, in canvas px. It is always one
  // page, never added to and never overflowing. Absent on paper pages.
  height?: number;
  // On a continuous page: each zone's top, by its id, in canvas px from the page's top (./continuous-page-width reads
  // what a wider column changes of it). Absent on paper pages.
  zoneTops?: Map<string, number>;
};

// The most pages an estimate grows an article to (a preview, never the article itself).
export const ARTICLE_ESTIMATE_PAGES_MAX = 30;
// Where an added page sits: far above the canvas, clear of every element.
const ADDED_PAGE_Y = -1_000_000;

// A footnote's type (app/article-pages.css .article-footnotes), as a share of the body's.
const NOTE_SCALE = 13 / 16;
type EstimatedNote = { n: number; text: string; lines: string[]; height: number };
// A block's words with each character's style, and its footnotes by where their numbers stand in them.
type BlockWords = {
  text: string;
  styles: Style[];
  notes: { at: number; note: EstimatedNote }[];
};

// A colour thinned to `alpha`, as rgba(): the PNG renderer reads no color-mix.
function rgbaOf(hex: string, alpha: number): string {
  const c = hexToRgb(hex);
  return c ? `rgba(${c.r}, ${c.g}, ${c.b}, ${alpha})` : `rgba(15, 23, 42, ${alpha / 2})`;
}

// A table cell's padding (app/article-pages.css), and a contents entry's indent a level.
const CELL_PAD_X = 10;
const CELL_PAD_Y = 6;
const TOC_INDENT = 20;
// The title's letter spacing (app/article-pages.css .article-title), in em.
const TITLE_TRACKING_EM = -0.02;
// A zone's margins (app/article-pages.css .article-zone), in lines.
const ZONE_ABOVE = 0.4;
const ZONE_BELOW = 0.6;

// The article `flow`'s writing set on its pages (`pages`, every laid-out page of the tab, in order), in the tab
// theme's accent `accent`. A contents block's page numbers come from a first pass that sets the writing once to
// see where each heading lands; only an article with a contents block takes the second. `measure`, where there is a
// browser to measure with, breaks each paragraph's lines where the browser would (wrapMeasured).
export function estimateArticle(
  tab: object,
  flow: string,
  pages: readonly LaidOutPage[],
  accent: string,
  measure?: ArticleTextMeasure,
  // Whether to draw each page's header, footer and page number: not where the caller draws them itself.
  bands = true,
): EstimatedArticle {
  const first = layoutOnce(tab, flow, pages, accent, null, measure, bands);
  const doc = articlesOf(tab)[flow];
  if (!doc?.blocks.some((b) => b.type === 'toc')) return first.estimate;
  return layoutOnce(tab, flow, pages, accent, first.headingPages, measure, bands).estimate;
}

function layoutOnce(
  tab: object,
  flow: string,
  pages: readonly LaidOutPage[],
  accent: string,
  tocPages: ReadonlyMap<string, number> | null,
  measure: ArticleTextMeasure | undefined,
  bands: boolean,
): { estimate: EstimatedArticle; headingPages: Map<string, number> } {
  const headingPages = new Map<string, number>();
  const ops = new Map<string, ArticleDrawOp[]>();
  const doc = articlesOf(tab)[flow];
  const own = pages.filter((p) => p.flow === flow);
  if (!doc || own.length === 0)
    return { estimate: { ops, pagesUsed: 0, added: [], overflows: false }, headingPages };
  const added: LaidOutPage[] = [];
  const continuous = isContinuousPage(own[0]!);
  const lastOwn = own[own.length - 1]!;
  // The next page: the article's own, else one added like its last.
  const nextPage = (): boolean => {
    if (at + 1 < own.length) return true;
    if (own.length >= ARTICLE_ESTIMATE_PAGES_MAX) return false;
    const n = added.length + 1;
    const page: LaidOutPage = {
      ...lastOwn,
      id: `${lastOwn.id}~${n}`,
      index: lastOwn.index + n,
      rect: { ...lastOwn.rect, x: n * (lastOwn.rect.width + 48), y: ADDED_PAGE_Y },
    };
    own.push(page);
    added.push(page);
    return true;
  };
  const style = resolveArticleStyle(doc.style);
  const size = ARTICLE_TEXT_SIZE_PX[style.textSize];
  const leading = ARTICLE_LINE_HEIGHT[style.lineSpacing];
  const line = size * leading;
  const margin = articleMarginPx(doc.style);
  const top = articleTopMarginPx(doc.style);
  const markers = articleListMarkers(doc.blocks);
  const body = resolveFontStack(style.bodyFont) ?? 'system-ui, sans-serif';
  const headingFace = resolveFontStack(style.headingFont) ?? body;
  let at = 0;
  let y = own[0]!.rect.y + top;
  let first = true;
  // The space the block before left under it, in lines: the stylesheet's margins collapse, so a block's own space above
  // adds only what it asks past that (the larger of the two stands between them, as in the browser).
  let below = 0;
  const gap = (above: number) => Math.max(0, above - below) * line;
  // A knowledgebase page's meta row under its Title (page-meta-row.ts), as the editor's writing leaves room for it.
  const metaRow = drawsPageMetaRow(doc.blocks);
  let overflows = false;
  const zoneTops = new Map<string, number>();
  const page = () => own[at]!;
  const inkOf = (p: LaidOutPage) => {
    const tone = p.background?.fill ? pageFillTone(p.background.fill) : '#ffffff';
    const dark = !isLightColor(tone);
    const a = legibleOn(style.accent ?? accent, tone);
    return {
      text: dark ? '#e2e8f0' : '#1e293b',
      muted: dark ? '#94a3b8' : '#64748b',
      // rgba(): the PNG renderer (resvg) reads no slash alpha, and painted "rgb(15 23 42 / 0.05)" solid black, so a
      // table's header row and a code block came out as black bars over their own text.
      rule: dark ? 'rgba(255, 255, 255, 0.22)' : 'rgba(15, 23, 42, 0.16)',
      code: dark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(15, 23, 42, 0.05)',
      accent: a,
      header: rgbaOf(a, 0.09),
    };
  };
  const pushOn = (p: LaidOutPage, op: ArticleDrawOp) => {
    const list = ops.get(p.id);
    if (list) list.push(op);
    else ops.set(p.id, [op]);
  };
  const push = (op: ArticleDrawOp) => pushOn(page(), op);
  // The footnotes at each page's foot, by its place: numbered through the writing, taking room from it.
  let footnotes = 0;
  const feet = new Map<number, { height: number; notes: EstimatedNote[] }>();
  const footTop = () => {
    const p = page();
    return p.rect.y + p.rect.height - margin - (feet.get(at)?.height ?? 0);
  };
  const notePx = size * NOTE_SCALE;
  const noteHead = 0.5 * line + 1 + 0.4 * notePx;
  const noteOf = (n: number, note: string, width: number): EstimatedNote => {
    const { text, styles } = styledText([{ text: note }], false, false);
    // The number and its gap before the text, the Remove button's room after it.
    const lines = linesOf(text, styles, width - 3.35 * notePx, noteType, 0);
    return { n, text, lines, height: lines.length * notePx * leading + 0.2 * notePx };
  };
  // Room for `h` more px on this page and the notes that land with them, else the next page; false past the last.
  const roomWith = (h: number, notes: readonly EstimatedNote[]): boolean => {
    if (notes.length === 0) return room(h);
    const height = notes.reduce((sum, n) => sum + n.height, 0);
    if (!room(h + height + (feet.has(at) ? 0 : noteHead))) return false;
    const foot = feet.get(at) ?? { height: noteHead, notes: [] };
    feet.set(at, { height: foot.height + height, notes: [...foot.notes, ...notes] });
    return true;
  };
  // A block's words: its footnotes numbered on from the last, each with where its number stands in the text.
  const wordsOf = (
    runs: readonly ArticleRun[],
    bold: boolean,
    italic: boolean,
    width: number,
  ): BlockWords => {
    const notes: { at: number; note: EstimatedNote }[] = [];
    const set = styledText(runs, bold, italic, (note, from) => {
      footnotes += 1;
      notes.push({ at: from, note: noteOf(footnotes, note, width) });
      return footnotes;
    });
    return { ...set, notes };
  };
  const linesOf = (
    text: string,
    styles: readonly Style[],
    width: number,
    type: ArticleLineType,
    tracking: number,
  ): string[] =>
    measure
      ? wrapMeasured(
          text,
          styles,
          width,
          { fontOf: (sg) => articleSegmentFont(sg, type), px: type.px, tracking },
          measure,
        )
      : // Wrapped as bold when every word of it is (a bold line runs wider).
        wrapEstimated(text, width, type.px, styles.length > 0 && styles.every((sg) => sg.b));
  const widthIn = (type: ArticleLineType) => (sg: Segment) =>
    measure
      ? measure(sg.text, articleSegmentFont(sg, type))
      : drawnWidth(sg.text, articleSegmentSize(sg, type.px), sg.b);
  const noteType: ArticleLineType = { px: notePx, weight: '400', family: body, mono: MONO };
  // Room for `h` more px on this page, else the next page; false past the last.
  const room = (h: number): boolean => {
    // A continuous page grows instead of breaking: there is always room.
    if (continuous) return true;
    if (y + h <= footTop()) return true;
    if (!nextPage()) {
      overflows = true;
      return false;
    }
    at += 1;
    y = own[at]!.rect.y + top;
    first = true;
    return true;
  };
  for (const [bi, b] of doc.blocks.entries()) {
    if (overflows) break;
    if (b.type === 'pageBreak') {
      // Honoured only where the writing is paginated (PDF, Word): the continuous page has no page to break to.
      if (continuous) continue;
      if (!nextPage()) {
        overflows = true;
        break;
      }
      at += 1;
      y = own[at]!.rect.y + top;
      first = true;
      continue;
    }
    if (b.type === 'table') {
      if (!first) y += gap(0.4);
      if (!placeTable(b)) break;
      below = 0.8;
      y += below * line;
      first = false;
      continue;
    }
    if (b.type === 'toc') {
      if (!first) y += gap(0.4);
      if (!placeToc(tocDepthOf(b))) break;
      below = 1;
      y += below * line;
      first = false;
      continue;
    }
    const set = setOf(b, ARTICLE_PARAGRAPH_SPACE[style.paragraphSpacing], style.rules);
    if (!first && b.type !== 'zone') y += gap(set.above);
    const p = page();
    const ink = inkOf(p);
    const width = p.rect.width - margin * 2;
    if (b.type === 'divider') {
      const pad = 0.6 * line;
      if (!room(pad * 2)) break;
      const at0 = page().rect.x + margin;
      push({
        k: 'line',
        x1: at0,
        y1: y + pad,
        x2: at0 + width,
        y2: y + pad,
        stroke: ink.rule,
        width: 1,
      });
      y += pad * 2;
      below = 0;
      first = false;
      continue;
    }
    if (b.type === 'zone') {
      // A zone keeps its room in the writing (its elements are drawn as elements).
      if (!first) y += gap(ZONE_ABOVE);
      if (!room(b.height)) break;
      if (continuous) zoneTops.set(b.id, y - own[0]!.rect.y);
      below = ZONE_BELOW;
      y += b.height + below * line;
      first = false;
      continue;
    }
    const px = size * set.scale;
    const lh = px * (set.leading ?? leading);
    const code = b.type === 'code';
    const words: BlockWords = code
      ? { ...styledText([{ text: withTabsOpen(b.text) }], false, false), notes: [] }
      : wordsOf(b.runs, set.weight !== '400', !!set.italic, width);
    const { text, styles } = words;
    const lineWidth = width - set.indent * (code ? 2 : 1);
    const type: ArticleLineType = {
      px,
      weight: set.weight,
      family: code ? MONO : set.heading ? headingFace : body,
      mono: MONO,
    };
    const title = b.type === 'paragraph' && b.style === 'title';
    const lines = linesOf(text, styles, lineWidth, type, title ? TITLE_TRACKING_EM : 0);
    const done = b.type === 'list' && b.list === 'todo' && !!b.checked;
    const quote = b.type === 'paragraph' && b.style === 'quote';
    // A block starts at its indent from the side its words start from, as `dir="auto"` reads them; code never turns.
    const rtl = !code && readsRightToLeft(text);
    const align = b.type === 'paragraph' || b.type === 'list' ? (b.align ?? 'left') : 'left';
    const lineLeft = margin + (rtl ? 0 : set.indent);
    const lineRight = lineLeft + lineWidth;
    const end = align === 'right' || (align !== 'center' && rtl);
    const anchor: 'start' | 'middle' | 'end' =
      align === 'center' ? 'middle' : end ? 'end' : 'start';
    // From the page's left edge, so a line that breaks onto the next page lands on it.
    const dx = align === 'center' ? (lineLeft + lineRight) / 2 : end ? lineRight : lineLeft;
    // A heading keeps with what follows it (the stylesheet's break-after: avoid): with no room for it and a line
    // after it, it starts the next page.
    if (set.heading && !room(lines.length * lh + set.below * line + line)) break;
    // Every line placed first, so what is drawn behind or beside them (code's panel, a quote's bar) follows them
    // onto each page they reach.
    const pad = code ? 10 : 0;
    const placed: { at: number; y: number; cut: ReturnType<typeof segmentsOf> }[] = [];
    let cursor = 0;
    for (const [i, t] of lines.entries()) {
      const cut = segmentsOf(text, styles, t, cursor);
      const notes = words.notes.flatMap((n) => (n.at >= cursor && n.at < cut.end ? [n.note] : []));
      cursor = cut.end;
      if (!roomWith(lh + (i === 0 ? pad : 0) + (i === lines.length - 1 ? pad : 0), notes)) break;
      if (i === 0) y += pad;
      placed.push({ at, y, cut });
      y += lh;
    }
    const whole = !overflows;
    if (whole) y += pad;
    for (const part of partsOf(placed)) {
      const p = own[part[0]!.at]!;
      const from = part[0]!.y - (part[0] === placed[0] ? pad : 0);
      const to = part.at(-1)!.y + lh + (whole && part.at(-1) === placed.at(-1) ? pad : 0);
      const left = p.rect.x + margin;
      if (code)
        pushOn(p, {
          k: 'rect',
          x: left,
          y: from,
          w: width,
          h: to - from,
          fill: inkOf(p).code,
          r: 8,
        });
      if (quote)
        pushOn(p, {
          k: 'rect',
          x: rtl ? left + width - 3 : left,
          y: from,
          w: 3,
          h: to - from,
          fill: inkOf(p).accent,
        });
    }
    placed.forEach((l, i) => {
      const p = own[l.at]!;
      const ink = inkOf(p);
      const baseline = l.y + (lh - px) / 2 + px * 0.8;
      if (i === 0 && set.heading) headingPages.set(b.id, l.at + 1);
      if (i === 0 && b.type === 'list') {
        // In the gutter before the item's words, on the side they start from, however they are aligned.
        const start = p.rect.x + (rtl ? lineRight : lineLeft);
        const marker = markers.get(b.id) ?? '';
        if (b.list === 'todo')
          pushOn(p, {
            k: 'check',
            x: rtl ? start + 8 : start - 24,
            y: l.y + (lh - 16) / 2,
            size: 16,
            stroke: ink.accent,
            done,
          });
        else if (marker)
          pushOn(p, {
            k: 'text',
            x: rtl ? start + 6 : start - 6,
            y: baseline,
            text: marker,
            family: body,
            size: px,
            weight: '400',
            style: 'normal',
            color: ink.accent,
            anchor: rtl ? 'start' : 'end',
            ...(rtl ? { rtl: true as const } : {}),
          });
      }
      for (const op of articleLineOps(l.cut.segments, {
        ...type,
        x: p.rect.x + dx,
        y: baseline,
        anchor,
        rtl,
        color:
          set.heading && style.accentHeadings
            ? ink.accent
            : set.muted || done
              ? ink.muted
              : ink.text,
        accent: ink.accent,
        codeFill: ink.code,
        strike: done,
        widthOf: widthIn(type),
      }))
        pushOn(p, op);
    });
    if (overflows) break;
    if (set.ruled) {
      // The rule under a title or a heading: its room, then the line.
      y += 0.18 * px;
      const left = page().rect.x + margin;
      push({
        k: 'line',
        x1: left,
        y1: y + 0.75,
        x2: left + width,
        y2: y + 0.75,
        stroke: inkOf(page()).accent,
        width: 1.5,
      });
      y += 1.5;
    }
    // The last item of a list run keeps a paragraph's space under it (app/article-pages.css), the others a quarter line.
    const next = doc.blocks[bi + 1];
    below =
      b.type === 'list' && next && next.type !== 'list'
        ? ARTICLE_PARAGRAPH_SPACE[style.paragraphSpacing]
        : set.below;
    y += below * line;
    first = false;
    if (bi === 0 && metaRow) {
      y += gap(PAGE_META_ROW.above / line) + PAGE_META_ROW.height;
      below = PAGE_META_ROW.below / line;
      y += below * line;
    }
  }
  // Each page's footnotes at its foot, under their rule; a continuous page's after its writing.
  if (continuous && feet.has(0)) y += feet.get(0)!.height;
  for (const [index, foot] of feet) {
    const p = own[index]!;
    const ink = inkOf(p);
    const left = p.rect.x + margin;
    const width = p.rect.width - margin * 2;
    let ny = (continuous ? y : p.rect.y + p.rect.height - margin) - foot.height + 0.5 * line;
    pushOn(p, {
      k: 'line',
      x1: left,
      y1: ny + 0.5,
      x2: left + width / 3,
      y2: ny + 0.5,
      stroke: ink.rule,
      width: 1,
    });
    ny += 1 + 0.4 * notePx;
    for (const note of foot.notes) {
      const rtl = readsRightToLeft(note.text);
      const words = (text: string, inset: number, ref: boolean, baseline: number) =>
        articleLineOps([{ text, b: false, i: false }], {
          ...noteType,
          weight: ref ? '600' : '400',
          x: rtl ? left + width - inset : left + inset,
          y: baseline,
          anchor: rtl ? 'end' : 'start',
          rtl,
          color: ink.muted,
          accent: ink.accent,
          codeFill: ink.code,
          widthOf: widthIn(noteType),
        });
      const base = ny + (notePx * leading - notePx) / 2 + notePx * 0.8;
      for (const op of words(String(note.n), 0, true, base)) pushOn(p, op);
      note.lines.forEach((text, i) => {
        if (!text) return;
        for (const op of words(text, 1.55 * notePx, false, base + i * notePx * leading))
          pushOn(p, op);
      });
      ny += note.height;
    }
  }
  // Each page's header and footer (and page number), as the page draws them (the document's name unknown here).
  const date = bandDate();
  // A continuous page has no paper pages to head, foot or number.
  (continuous || !bands ? [] : own.slice(0, at + 1)).forEach((p, index) => {
    const shown = articleBandsFor(doc.style, style.pageNumbers, index, at + 1, '', date);
    if (!shown) return;
    const ink = inkOf(p);
    const place = (band: typeof shown.header, baseline: number) => {
      if (!band) return;
      const parts = [
        ['left', p.rect.x + margin, 'start'],
        ['center', p.rect.x + p.rect.width / 2, 'middle'],
        ['right', p.rect.x + p.rect.width - margin, 'end'],
      ] as const;
      for (const [part, x, anchor] of parts) {
        const text = band[part];
        if (!text) continue;
        const list = ops.get(p.id) ?? [];
        list.push({
          k: 'text',
          x,
          y: baseline,
          text,
          family: body,
          size: 12,
          weight: '400',
          style: 'normal',
          color: ink.muted,
          anchor,
        });
        ops.set(p.id, list);
      }
    };
    place(shown.header, p.rect.y + top - ARTICLE_HEADER_BAND_PX / 2 + 4);
    place(shown.footer, p.rect.y + p.rect.height - margin / 2 + 4);
  });
  return {
    estimate: {
      ops,
      pagesUsed: at + 1,
      added,
      overflows,
      ...(continuous ? { height: Math.ceil(y - own[0]!.rect.y + margin), zoneTops } : {}),
    },
    headingPages,
  };

  // A table set row by row, each row as tall as its tallest cell, moving whole to the next page; a header row
  // keeps with the row after it and is set again at the top of every page the table continues onto. False past
  // the last page.
  function placeTable(t: ArticleTableBlock): boolean {
    const width = page().rect.width - margin * 2;
    const lefts: number[] = [];
    let acc = 0;
    for (const c of t.cols) {
      lefts.push(acc * width);
      acc += c.w;
    }
    const typeOf = (bold: boolean): ArticleLineType => ({
      px: size,
      weight: bold ? '650' : '400',
      family: body,
      mono: MONO,
    });
    const rows = t.rows.map((row, r) => {
      const bold = !!t.header && r === 0;
      const cells = row.cells.map((cell, c) => {
        // Measured in the face the cell is drawn in (a header row 650, a bold run 700), as the body is.
        const words = wordsOf(cell, bold, false, width);
        const cellWidth = width * t.cols[c]!.w - CELL_PAD_X * 2;
        let from = 0;
        const lines = linesOf(words.text, words.styles, cellWidth, typeOf(bold), 0).map((text) => {
          const cut = segmentsOf(words.text, words.styles, text, from);
          from = cut.end;
          return cut.segments;
        });
        return { lines, rtl: readsRightToLeft(words.text), notes: words.notes.map((n) => n.note) };
      });
      const lines = Math.max(1, ...cells.map((c) => c.lines.length));
      return {
        cells,
        bold,
        lines,
        h: lines * line + CELL_PAD_Y * 2,
        notes: cells.flatMap((c) => c.notes),
      };
    });
    // A row's lines from `from` up to `to`: all of them, but where a row taller than a page breaks inside.
    const draw = (r: (typeof rows)[number], from = 0, to = r.lines) => {
      const p = page();
      const ink = inkOf(p);
      const x0 = p.rect.x + margin;
      const h = (to - from) * line + CELL_PAD_Y * 2;
      if (r.bold) push({ k: 'rect', x: x0, y, w: width, h, fill: ink.header });
      r.cells.forEach((cell, c) => {
        const left = x0 + lefts[c]! + CELL_PAD_X;
        const right = x0 + (lefts[c + 1] ?? width) - CELL_PAD_X;
        cell.lines.slice(from, to).forEach((segments, k) => {
          if (segments.length === 0) return;
          for (const op of articleLineOps(segments, {
            ...typeOf(r.bold),
            x: cell.rtl ? right : left,
            y: y + CELL_PAD_Y + k * line + (line - size) / 2 + size * 0.8,
            anchor: cell.rtl ? 'end' : 'start',
            rtl: cell.rtl,
            color: r.bold && style.accentHeadings ? ink.accent : ink.text,
            accent: ink.accent,
            codeFill: ink.code,
            widthOf: widthIn(typeOf(r.bold)),
          }))
            push(op);
        });
      });
      // The hairlines: above and below the row, and either side of every cell.
      const rule = (x1: number, y1: number, x2: number, y2: number) =>
        push({ k: 'line', x1, y1, x2, y2, stroke: ink.rule, width: 1 });
      rule(x0, y, x0 + width, y);
      rule(x0, y + h, x0 + width, y + h);
      for (const left of [...lefts, width]) rule(x0 + left, y, x0 + left, y + h);
      y += h;
    };
    const pageRoom = page().rect.height - margin - top;
    const oneLine = line + CELL_PAD_Y * 2;
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i]!;
      // A header row keeps with the row after it, or with that one's first line where it is taller than a page can hold.
      const next = i === 0 && row.bold && rows[1] ? rows[1].h : 0;
      const keep = row.h + next <= pageRoom ? next : oneLine;
      // One taller than a page with no row of the table's own above it breaks where it stands, as in the editor
      // (article-table-repeat.ts): moved on, it left a page with a header alone, or nothing at all.
      const stays = row.h > pageRoom && i === (t.header ? 1 : 0);
      const head = t.header && i > 0 ? rows[0]! : undefined;
      const was = at;
      if (!roomWith(stays ? oneLine : row.h + keep, row.notes)) return false;
      if (at !== was && head) draw(head);
      if (continuous || y + row.h <= footTop()) {
        draw(row);
        continue;
      }
      // Taller than a page: it breaks inside, between its lines.
      let from = 0;
      while (from < row.lines) {
        const fits = Math.floor((footTop() - y - CELL_PAD_Y * 2) / line);
        const to = Math.min(row.lines, from + Math.max(1, fits));
        draw(row, from, to);
        from = to;
        if (from < row.lines && !room(pageRoom)) return false;
      }
    }
    return true;
  }

  // A contents block: "Contents" in the Heading 2 type, then a line per heading (indented by its level), a dotted
  // leader and the page the first pass put it on. False past the last page.
  function placeToc(depth: 1 | 2 | 3): boolean {
    const titlePx = size * (22 / 16);
    const titleH = titlePx * 1.25;
    if (!room(titleH + line)) return false;
    const width = page().rect.width - margin * 2;
    push({
      k: 'text',
      x: page().rect.x + margin,
      y: y + (titleH - titlePx) / 2 + titlePx * 0.8,
      text: 'Contents',
      family: headingFace,
      size: titlePx,
      weight: '650',
      style: 'normal',
      color: style.accentHeadings ? inkOf(page()).accent : inkOf(page()).text,
    });
    y += titleH + 0.3 * line;
    for (const entry of articleTocEntries(doc!.blocks, depth)) {
      if (!room(line)) return false;
      const ink = inkOf(page());
      const x = page().rect.x + margin + TOC_INDENT * (entry.level - 1);
      const right = page().rect.x + margin + width;
      const n = tocPages?.get(entry.id);
      const numberW =
        n === undefined
          ? 0
          : (measure
              ? measure(String(n), `400 ${size}px ${body}`)
              : estimatedWidth(String(n), size, false)) + 8;
      const avail = right - x - numberW - 16;
      const font = `400 ${size}px ${body}`;
      // The entry's first line only: measured where there is a browser, so a leader starts where the text ends.
      const text =
        (measure
          ? wrapMeasured(
              entry.text,
              styledText([{ text: entry.text }], false, false).styles,
              avail,
              { fontOf: () => font, px: size, tracking: 0 },
              measure,
            )
          : wrapEstimated(entry.text, avail, size, false))[0] ?? '';
      const textW = measure ? measure(text, font) : estimatedWidth(text, size, false);
      const baseline = y + (line - size) / 2 + size * 0.8;
      push({
        k: 'text',
        x,
        y: baseline,
        text,
        family: body,
        size,
        weight: '400',
        style: 'normal',
        color: ink.text,
      });
      if (n !== undefined) {
        const from = x + textW + 6;
        if (right - numberW > from)
          push({
            k: 'line',
            x1: from,
            y1: baseline,
            x2: right - numberW,
            y2: baseline,
            stroke: ink.muted,
            width: 1,
            dash: true,
          });
        push({
          k: 'text',
          x: right,
          y: baseline,
          text: String(n),
          family: body,
          size,
          weight: '400',
          style: 'normal',
          color: ink.text,
          anchor: 'end',
        });
      }
      y += line;
    }
    return true;
  }
}
