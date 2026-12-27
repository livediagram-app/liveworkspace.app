// Slide deck templates built from the slide layouts (docs/specs/008-canvas/canvas-and-palette.md
// "Templates on pages"): each a handful of slide pages, each page one slide layout
// (slide-layouts-*.ts) with its sample text replaced by the deck's own, in the order the layout
// writes it. Each opens and closes on an animated background of its own colours
// (docs/specs/007-editor/pages-mode.md "Animated backgrounds"); the slides between sit on a soft
// still gradient, so they read and print plainly. The decks' words are in template-layout-decks-content.ts, their
// types in template-layout-deck-types.ts and the sample portrait in template-sample-portrait.ts, all re-exported here.
// Pure: the pages are declared once and the elements built on them.
import {
  fitWords,
  isBoxed,
  layOutPages,
  pageInkFor,
  type Element,
  type LaidOutPage,
  type Page,
  type PageBackground,
} from '@livedocuments/document';
import { buildPageLayout } from './page-layout-build';
import { themeGradientBackground, themeMotionBackground } from './template-backgrounds';
import { templateSlidePage } from './template-page-kit';
import { LAYOUT_DECKS } from './template-layout-decks-content';
import type { LayoutDeck, LayoutDeckKind } from './template-layout-deck-types';
import { samplePortrait } from './template-sample-portrait';

export type { DeckSlide, LayoutDeck, LayoutDeckKind } from './template-layout-deck-types';
export { LAYOUT_DECKS } from './template-layout-decks-content';
export { samplePortrait } from './template-sample-portrait';

const animated = (d: LayoutDeck): PageBackground => themeMotionBackground(d.motion, d.dark);
const still = (d: LayoutDeck): PageBackground => themeGradientBackground(d.light);

// The band of a slide whose columns build (template-content.md "Constants"): below its heading, above its source line.
export const BUILD_TOP = 0.28;
export const BUILD_FOOT = 0.9;

/** A deck's pages: one 16:9 slide page per slide, the first and last on its animated background. */
export function layoutDeckPages(kind: LayoutDeckKind): Page[] {
  const deck = LAYOUT_DECKS[kind];
  const last = deck.slides.length - 1;
  return deck.slides.map((s, i) =>
    templateSlidePage(i + 1, s.name, i === 0 || i === last ? animated(deck) : still(deck)),
  );
}

const CHART_SHAPES: ReadonlySet<string> = new Set(['bar-chart', 'line-chart', 'pie-chart']);

// An element in the slide's build band takes its column's step, left to right, rising in; an arrow follows its ends
// and anything above or below the band is there from the start (template-content.md "Builds"). So is anything wider
// than a column and a half, such as the rail the steps sit on: it would otherwise arrive with one middle step.
function withColumnBuild(el: Element, page: LaidOutPage, columns: number): Element {
  if (!isBoxed(el)) return el;
  const { x, y, width, height } = page.rect;
  if (el.width > (width / columns) * 1.5) return el;
  const cx = el.x + el.width / 2 - x;
  const cy = el.y + el.height / 2 - y;
  if (cy < height * BUILD_TOP || cy > height * BUILD_FOOT) return el;
  const column = Math.min(columns - 1, Math.max(0, Math.floor((cx / width) * columns)));
  return { ...el, build: { order: column + 1, effect: 'rise' } } as Element;
}

// The deck's words fitted as the layout's own were ("Words that fit every page"): a layout sizes its type to its sample,
// and "92%" is wider than "3.1×". Parts set alike on one line (a row of figures) keep one size, the smallest of them.
function withWordsFitted(els: Element[]): Element[] {
  const fitted = els.map((el) => (el.type === 'text' ? fitWords(el) : el));
  const rowOf = (el: Element) =>
    el.type === 'text' ? `${Math.round(el.y)}|${el.textSize}|${el.textScale}` : null;
  const smallest = new Map<string, number>();
  fitted.forEach((el, i) => {
    const row = rowOf(els[i]!);
    if (row === null || el === els[i] || el.type !== 'text') return;
    smallest.set(row, Math.min(smallest.get(row) ?? Infinity, el.textScale ?? 1));
  });
  if (smallest.size === 0) return els;
  return els.map((el) => {
    const scale = smallest.get(rowOf(el) ?? '');
    return scale === undefined ? el : ({ ...el, textScale: scale } as Element);
  });
}

/** A deck's elements: each slide's layout on its page, its text the deck's own. */
export function buildLayoutDeck(kind: LayoutDeckKind): Element[] {
  const deck = LAYOUT_DECKS[kind];
  const declared = layoutDeckPages(kind);
  const pages = layOutPages(declared);
  // Picture frames drawn as sample portraits once the pages are inked: the portrait's own colours are a picture's,
  // never re-inked for the page.
  const portraits = new Set<string>();
  const built = pages.flatMap((page, i) => {
    const slide = deck.slides[i]!;
    let at = 0;
    let charted = false;
    let ring = 0;
    const filled = buildPageLayout(slide.layout, page).map((el): Element => {
      if (slide.portrait && el.type === 'image') portraits.add(el.id);
      const own = el;
      let out: Element = { ...el };
      if (typeof own.label === 'string' && own.label.length > 0) {
        if (at < slide.labels.length) out.label = slide.labels[at]!;
        at += 1;
      }
      if (slide.chart && !charted && out.type === 'shape' && CHART_SHAPES.has(out.shape)) {
        out = { ...out, ...slide.chart };
        charted = true;
      }
      if (
        slide.progress &&
        out.type === 'shape' &&
        (out.shape === 'progress-ring' || out.shape === 'progress-bar')
      ) {
        const progress = slide.progress[ring++];
        if (progress !== undefined) out = { ...out, progress };
      }
      return slide.build ? withColumnBuild(out, page, slide.build) : out;
    });
    return withWordsFitted(filled);
  });
  // Each page's content inked for its background, as a fill picked in the editor is (re-inking):
  // icons and text with no colour of their own read on the deck's dark and pale colours alike.
  let tab = { elements: built, pages: declared };
  for (const page of declared) tab = pageInkFor(tab, page.id, page.background).tab;
  return tab.elements.flatMap((el) =>
    el.type === 'image' && portraits.has(el.id) ? samplePortrait(el) : [el],
  );
}
