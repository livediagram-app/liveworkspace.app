// The Concept Graphic section's drawer (docs/specs/030-site/section-library.md "Concept graphics"): the canvas element
// a graphic is (createShape, then its variant), at its size on a page, with the section's rows, filled in the theme's
// accent and drawn on the page's background by the canvas export's headless renderer. Kept apart from the site
// renderer (./concept-graphic.ts), which is handed it (setConceptDrawer), so the editor loads the canvas's drawing code
// only once a page shows a graphic: `@livesites/design/concept-draw`.
import { conceptFitPx, pyramidLayout, type ConceptRow } from '@liveworkspace/element-model/concept';
import { lineChars } from '@liveworkspace/element-model/svg-render-web';
import { r2, xmlEscape } from '@liveworkspace/element-model/svg-render-primitives';
import { cutText } from '@liveworkspace/model-core/text-cut';
import type { ShapeElement, Tab } from '../index';
import { createShape } from '@liveworkspace/design-model/shape-factory';
import { applyShapeVariant } from '@liveworkspace/design-model/shape-variants';
import { renderElementsToSvg } from '../svg-render';
import { mix } from './colour';
import { drawnRows, conceptGraphicCentre, type ConceptDraw } from './concept-graphic';

// No room round the drawing: the section's own spacing is its margin.
const PADDING = 4;
// The renderer paints its paper first; the picture is laid on the section's own background instead.
const PAPER = /^(<svg[^>]*>\s*)<rect [^>]*\/>/;
// The drawing's root tag, rewritten when the drawing is wider than the element in it (a Pyramid with its labels beside).
const ROOT = /^<svg[^>]*>/;

/** The smallest a word in a graphic is drawn: below it a Pyramid's labels move beside its tiers. */
export const CONCEPT_READABLE_PX = 12;
/** A Pyramid drawn with its labels beside it takes this share of the width; its labels the rest. */
const BESIDE_SHARE = 0.46;
/** The room between a Pyramid's widest tier and its labels, and the hairline's gap at each end. */
const BESIDE_GAP = 24;
const LEADER_GAP = 6;
const FACE = 'system-ui, sans-serif';
const LINE_HEIGHT = 1.25;

/** Whether a label sits in a slot one line wide at a readable size, as the renderer would draw it. */
function fitsInline(text: string, width: number, px: number): boolean {
  if (!text) return true;
  const at = conceptFitPx(text, width, px);
  return at >= CONCEPT_READABLE_PX && text.length <= lineChars(width, at);
}

/** Whether a Pyramid's labels cannot all sit in their tiers (a narrow apex, a long label, a phone's column): then they
 *  are drawn beside it. A Funnel's tiers are wide, and keep theirs. */
export function pyramidBeside(draw: ConceptDraw): boolean {
  const { graphic, concept, size } = draw;
  if (graphic.shape !== 'pyramid' || graphic.variant) return false;
  const rows = drawnRows(graphic, concept);
  const l = pyramidLayout(size.width, size.height, rows.length, 'pyramid');
  return rows.some((r, i) => !fitsInline(r.label, l.tiers[i]!.label.width, l.labelPx));
}

/** A label's lines in a column `width` wide: at the largest size from `px` down to readable that holds it on as many
 *  lines as its tier has room for (three at most), else at readable size with its last line cut. */
function wrapped(
  text: string,
  width: number,
  px: number,
  room: number,
): { lines: string[]; px: number } {
  const most = (at: number) => Math.max(1, Math.min(3, Math.floor(room / (at * LINE_HEIGHT))));
  for (let at = px; at >= CONCEPT_READABLE_PX; at--) {
    const lines = wrapWords(text, lineChars(width, at), most(at));
    if (!lines.cut) return { lines: lines.lines, px: at };
  }
  const at = CONCEPT_READABLE_PX;
  return { lines: wrapWords(text, lineChars(width, at), most(at)).lines, px: at };
}

/** Words broken at spaces into lines of at most `max` characters (a word longer than a line is cut), at most `count`
 *  of them, the last cut with an ellipsis when they do not hold it all. */
function wrapWords(text: string, max: number, count: number): { lines: string[]; cut: boolean } {
  const cutTo = (s: string) => `${cutText(s, Math.max(1, max - 1))}…`;
  const lines: string[] = [];
  let line = '';
  let cut = false;
  for (const word of text.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (next.length <= max) {
      line = next;
      continue;
    }
    if (line) lines.push(line);
    line = word.length <= max ? word : ((cut = true), cutTo(word));
  }
  if (line) lines.push(line);
  if (lines.length <= count) return { lines, cut };
  const kept = lines.slice(0, count);
  kept[count - 1] = cutTo(lines.slice(count - 1).join(' '));
  return { lines: kept, cut: true };
}

/** A Pyramid drawn on the left of its width, its labels beside its tiers: each at its tier's middle, left-aligned,
 *  joined to the tier by a hairline in the accent, wrapped over two lines where it needs them. */
function pyramidWithLabelsBeside(draw: ConceptDraw, rows: ConceptRow[]): string {
  const { size, palette } = draw;
  const pw = Math.round(size.width * BESIDE_SHARE);
  const bare = rows.map((r) => ({ ...r, label: '' }));
  const svg = drawn(draw, { width: pw, height: size.height }, bare);
  const l = pyramidLayout(pw, size.height, rows.length, 'pyramid');
  // The tiers' height, as the layout splits them (4 px between).
  const tierH = (size.height - 4 * Math.max(0, rows.length - 1)) / Math.max(1, rows.length);
  const x = pw + BESIDE_GAP;
  const column = Math.max(0, size.width - x);
  const px = Math.max(CONCEPT_READABLE_PX, Math.min(18, l.labelPx));
  const words = rows
    .map((row, i) => {
      if (!row.label) return '';
      const t = l.tiers[i]!;
      const mid = t.label.y + t.label.height / 2;
      // The tier's right side at that height (it widens from the apex down).
      const edge = pw / 2 + (mid / Math.max(1, size.height)) * (pw / 2);
      const { lines, px: at } = wrapped(row.label, column, px, tierH);
      const lh = at * LINE_HEIGHT;
      const top = mid - ((lines.length - 1) * lh) / 2;
      const text = lines
        .map(
          (line, k) =>
            `<text x="${r2(x)}" y="${r2(top + k * lh)}" dominant-baseline="central" font-family="${FACE}" font-size="${at}"` +
            ` font-weight="600" fill="${xmlEscape(palette.text)}">${xmlEscape(line)}</text>`,
        )
        .join('');
      return (
        `<line x1="${r2(edge + LEADER_GAP)}" y1="${r2(mid)}" x2="${r2(x - LEADER_GAP)}" y2="${r2(mid)}"` +
        ` stroke="${xmlEscape(palette.accent)}" stroke-opacity="0.5" stroke-width="1"/>` +
        text
      );
    })
    .join('');
  const w = size.width + PADDING * 2;
  const h = size.height + PADDING * 2;
  return svg
    .replace(
      ROOT,
      `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${-PADDING} ${-PADDING} ${w} ${h}">`,
    )
    .replace(/<\/svg>\s*$/, `<g>${words}</g></svg>`);
}

/** The graphic's canvas element at `size`, drawn by the export's renderer on the section's ground. */
function drawn(
  { graphic, concept, palette }: ConceptDraw,
  size: ConceptDraw['size'],
  rows: ConceptRow[],
): string {
  const made = applyShapeVariant(createShape(graphic.shape, 0, 0), graphic.variant);
  const el: ShapeElement = {
    ...made,
    id: 'concept',
    width: size.width,
    height: size.height,
    // Its rows step from the accent (the first) toward a soft tint of it (the last), as the canvas's ramp runs.
    strokeColor: palette.accent,
    fillColor: mix(palette.accent, palette.background, 0.82),
    conceptRows: rows,
    ...(conceptGraphicCentre(graphic) ? { label: concept.label ?? '' } : {}),
  };
  const tab: Tab = { id: 'concept', name: '', elements: [el] };
  return renderElementsToSvg(tab, { padding: PADDING, background: palette.background }).replace(
    PAPER,
    '$1',
  );
}

/** A graphic as an SVG document at `size`, plus a hairline of room; a Pyramid whose labels do not fit its tiers with
 *  them beside it (pyramidBeside). */
export function drawConcept(draw: ConceptDraw): string {
  const rows = drawnRows(draw.graphic, draw.concept);
  return pyramidBeside(draw) ? pyramidWithLabelsBeside(draw, rows) : drawn(draw, draw.size, rows);
}
