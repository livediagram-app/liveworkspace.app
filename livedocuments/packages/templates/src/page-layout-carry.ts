// A page's content carried into a new layout (docs/specs/007-editor/pages-mode.md "Content
// carries over"): the words, pictures and figures a person put on a page move into the matching
// places of the layout replacing it, each taking its new place's position, size and look. Words go
// by role (a title, a lead, body, a label, a figure), never into a label unless they were one and
// never shrunk to unreadable; words with no place land in one plain text box, never lost. Pure but
// for that box's new id: the page's elements and the layout's freshly built ones in, the layout's
// elements (same ids and order, so its pinned arrows hold) with the carried content out, and the
// box after them.
import {
  createText,
  LABEL_FONT_PX,
  labelFontPx,
  type Element,
  type ImageElement,
  type ShapeElement,
  type TextElement,
} from '@livedocuments/document';
import { solidWhenCarrying } from './layout-soft-boxes';
import { PAGE_LAYOUTS } from './page-layouts';
import { SLIDE_LAYOUTS } from './slide-layouts';

// What a shape carries into the next shape of its kind: its words and its data, never its
// geometry or look (the new place's own).
const SHAPE_CONTENT = [
  'label',
  'richText',
  'pageTitle',
  'pageSubtitle',
  'iconId',
  'stickerId',
  'progress',
  'rating',
  'stats',
  'processSteps',
  'checklistItems',
  'navLinks',
  'pieSlices',
  'lineCategories',
  'lineSeries',
  'legendItems',
  'conceptRows',
  'sankeyFlows',
  'sankeyNodes',
  'sankeyUnit',
] as const satisfies readonly (keyof ShapeElement)[];

// What a picture carries into a picture place: the picture itself and what credits it.
const IMAGE_CONTENT = [
  'imageId',
  'naturalWidth',
  'naturalHeight',
  'credit',
  'alt',
] as const satisfies readonly (keyof ImageElement)[];

// Type at least this large (px, its size times its scale) reads as a large line, and the most
// prominent such words as the title: the large text size.
const LARGE_PX = LABEL_FONT_PX.lg;
// A figure: short, with a digit, and no word of three letters or more ("73%", "7 in 10", "$4.2M").
const FIGURE_MAX_CHARS = 12;
// Two places whose tops are this close (px) read as one row, left to right.
const ROW_TOLERANCE = 4;
// Carried words shrink to fit their place, never below this share of its own size nor under
// READABLE_PX (a place set smaller than that never shrinks); words that would need more pass it by.
const MIN_SHRINK = 0.6;
const READABLE_PX = 14;
// A label (an eyebrow, a kicker, a column's heading, a field's name): type under this many px, or
// smaller than the large size and set in capitals (by its case, or typed so) or letter-spaced at
// least this much.
const LABEL_MAX_PX = 19;
const LABEL_TRACKING = 0.08;
// The words left with no place: one plain text box, in the body size, set left, this far under
// the layout.
const LEFTOVER_SIZE = 'md';
const LEFTOVER_GAP = 24;
// A lead runs under the title at least this share of the title's width (a subtitle, a standfirst),
// never one of a row of items side by side.
const LEAD_WIDTH_SHARE = 0.6;
// A kicker over the title: one line, at most this share of the title's size.
const KICKER_SHARE = 0.6;
// Boxes less than this far apart (px), touching or overlapping, read as one block (a heading on
// its detail) when the page is cut into its blocks for reading order.
const CUT_GAP = 4;
// The fit's estimate of a glyph's mean advance (a share of the type size; bold is wider) and of a
// line's height.
const GLYPH_WIDTH = 0.55;
const BOLD_GLYPH_WIDTH = 0.6;
const LINE_HEIGHT = 1.25;
// Reference content boxes (tall and wide) the placeholder words are gathered from.
const REFERENCE_BOXES = [
  { x: 0, y: 0, width: 760, height: 1075 },
  { x: 0, y: 0, width: 1700, height: 956 },
];

/** A text's part on its page: the title, the lead under it, a label, a figure, and the items'
 *  words, each item's heading (bold) and its detail. */
export type CarryRole = 'title' | 'lead' | 'head' | 'detail' | 'label' | 'figure';

type Box = { x: number; y: number; width: number; height: number };

/**
 * The layout's `placed` elements with the content of `previous` (the page's elements before the
 * layout) carried into them: words by role, pictures by size, a shape's data into the next shape
 * of its kind. Only what was written carries: any layout's placeholder stays behind. Written words
 * that find no place follow in one plain text box at the foot of `box` (the page's content box;
 * absent, the layout's own bounds).
 */
export function carryPageContent(
  previous: readonly Element[],
  placed: readonly Element[],
  box?: Box,
): Element[] {
  const out = [...placed];
  const at = new Map(out.map((el, i) => [el.id, i]));
  const put = (el: Element) => (out[at.get(el.id)!] = el);
  const marks = placeholders();
  // Written words with no place, kept for the leftover box.
  const unplaced: { y: number; x: number; label: string }[] = [];

  // Words, by role: a page's texts are read as their blocks (columns, then rows), so items keep
  // their order and each item's heading stays with its detail.
  const texts = (els: readonly Element[]) =>
    els.filter((el): el is TextElement => el.type === 'text' && !isMark(labelOf(el)));
  const fromRoles = textRoles(texts(previous));
  const slotRoles = textRoles(texts(placed));
  const written = (role: CarryRole) =>
    [...fromRoles]
      .filter(([el, r]) => r === role && !marks.labels.has(labelOf(el)))
      .map(([el]) => el);
  const places = (role: CarryRole) =>
    [...slotRoles].filter(([, r]) => r === role).map(([el]) => el);
  // Each word into the next place of `free` it fits, in order: places it passes by keep their own
  // words (a later word never goes back to one, so the order holds), and a word no place left fits
  // is kept below, taking none.
  const fill = (words: readonly TextElement[], free: TextElement[]) => {
    const left: TextElement[] = [];
    for (const el of words) {
      const title = (slot: TextElement) => slotRoles.get(slot) === 'title';
      const i = free.findIndex((slot) => fitShrink(slot, el.label ?? '', title(slot)) !== null);
      if (i < 0) {
        left.push(el);
        continue;
      }
      const slot = free.splice(0, i + 1)[i]!;
      put(withWords(slot, el, fitShrink(slot, el.label ?? '', title(slot))!));
    }
    return left;
  };
  const keep = (els: readonly TextElement[]) => {
    for (const el of els) unplaced.push(spot(el, labelOf(el)));
  };
  // The title, the lead, the labels and the figures each into their own places alone.
  for (const role of ['title', 'lead', 'label', 'figure'] as const) {
    keep(fill(written(role), places(role)));
  }
  // The items: headings into headings and details into details, each in order; what is left over
  // then fills the places left after them, in order.
  const heads = places('head');
  const details = places('detail');
  const order = [...fromRoles.keys()];
  const slotOrder = [...slotRoles.keys()];
  const rest = [...fill(written('head'), heads), ...fill(written('detail'), details)];
  keep(
    fill(
      rest.sort((x, y) => order.indexOf(x) - order.indexOf(y)),
      [...heads, ...details].sort((x, y) => slotOrder.indexOf(x) - slotOrder.indexOf(y)),
    ),
  );

  // Pictures, the largest first into the largest place.
  const pictures = bySize(
    previous.filter((el): el is ImageElement => el.type === 'image' && !!el.imageId),
  );
  const frames = bySize(placed.filter((el): el is ImageElement => el.type === 'image'));
  // Each takes its new frame's fit: a frame that shows its picture whole (a Product Shot's) shows it whole, the rest
  // fill theirs, cropped.
  pictures.forEach((el, i) => {
    const frame = frames[i];
    if (frame) put({ ...frame, ...pick(el, IMAGE_CONTENT), objectFit: frame.objectFit ?? 'cover' });
  });

  // A shape's data, into the next shape of its kind.
  const shapes = readingOrder(
    previous.filter(
      (el): el is ShapeElement =>
        el.type === 'shape' && hasContent(el) && !marks.shapes.has(contentKey(el)),
    ),
  );
  const kinds = new Map<string, ShapeElement[]>();
  for (const el of readingOrder(placed.filter((el): el is ShapeElement => el.type === 'shape'))) {
    kinds.set(el.shape, [...(kinds.get(el.shape) ?? []), el]);
  }
  for (const el of shapes) {
    // Words go only into a shape that holds words: a plain block of the same kind with none (Title Page's accent
    // rule is a thin `square`) would show them spilling off an 8 px bar. A shape with only words waits for one that
    // holds them; one with data too still takes the next of its kind. Words left out either way are kept below.
    const list = kinds.get(el.shape) ?? [];
    const onlyWords = !SHAPE_CONTENT.some((k) => !WORDS.has(k) && hasValue(el[k]));
    const i = list.findIndex((slot) => !onlyWords || holdsWords(slot));
    const words = labelOf(el);
    const keepWords = () => {
      if (words && !marks.labels.has(words)) unplaced.push(spot(el, words));
    };
    if (i < 0) {
      keepWords();
      continue;
    }
    const [slot] = list.splice(i, 1) as [ShapeElement];
    const content = pick(el, SHAPE_CONTENT);
    if (!holdsWords(slot)) {
      delete content.label;
      delete content.richText;
      keepWords();
    }
    put(solidWhenCarrying({ ...slot, ...content }));
  }

  // Words with no place: one plain text box, never lost.
  if (unplaced.length)
    out.push(
      leftoverBox(
        [...unplaced].sort((a, b) => (Math.abs(a.y - b.y) > ROW_TOLERANCE ? a.y - b.y : a.x - b.x)),
        placed,
        box,
      ),
    );
  return out;
}

// Where an element's words came from, for the leftover box's reading order.
function spot(el: Element, label: string): { y: number; x: number; label: string } {
  return { y: 'y' in el ? el.y : 0, x: 'x' in el ? el.x : 0, label };
}

// The words that found no place, each on its own line, in one plain text box across the content
// box: under the layout where there is room there, else over the layout's foot.
function leftoverBox(
  words: readonly { label: string }[],
  placed: readonly Element[],
  box: Box | undefined,
): TextElement {
  const area = box ?? boundsOf(placed);
  const label = words.map((w) => w.label).join('\n');
  const px = LABEL_FONT_PX[LEFTOVER_SIZE];
  const height = Math.ceil(wrappedHeight(label, px, GLYPH_WIDTH, area.width));
  const foot = area.y + area.height;
  const under = Math.max(area.y, ...placed.map((el) => ('y' in el ? el.y + el.height : area.y)));
  const y = under + LEFTOVER_GAP + height <= foot ? under + LEFTOVER_GAP : foot - height;
  return {
    ...createText(area.x, Math.max(area.y, y)),
    width: area.width,
    height,
    label,
    textSize: LEFTOVER_SIZE,
    textAlignX: 'left',
    textAlignY: 'top',
  };
}

function boundsOf(els: readonly Element[]): Box {
  const boxes = els.filter((el) => 'x' in el && 'width' in el) as unknown as Box[];
  if (boxes.length === 0) return { x: 0, y: 0, width: 600, height: 400 };
  const x = Math.min(...boxes.map((b) => b.x));
  const y = Math.min(...boxes.map((b) => b.y));
  return {
    x,
    y,
    width: Math.max(...boxes.map((b) => b.x + b.width)) - x,
    height: Math.max(...boxes.map((b) => b.y + b.height)) - y,
  };
}

// A shape's words, which go only into a shape that holds words.
const WORDS = new Set<keyof ShapeElement>(['label', 'richText']);

function holdsWords(el: ShapeElement): boolean {
  return labelOf(el) !== '' || el.richText !== undefined;
}

function hasValue(v: unknown): boolean {
  return typeof v === 'string' ? v.trim() !== '' : v !== undefined;
}

function labelOf(el: { label?: string }): string {
  return (el.label ?? '').trim();
}

// The px a text is set in: its size times its scale.
function typePx(el: TextElement): number {
  return labelFontPx(el.textSize) * (el.textScale ?? 1);
}

function isMark(label: string): boolean {
  return label !== '' && !/[\p{L}\p{N}]/u.test(label);
}

function isFigure(label: string): boolean {
  return label.length <= FIGURE_MAX_CHARS && /\d/.test(label) && !/\p{L}{3,}/u.test(label);
}

/** Whether a text is set as a label (an eyebrow, a kicker, a heading over a column, a field's name): small type, or
 *  capitals or letter-spacing under the large size. Words go into one only if they were one. */
export function isLabelText(el: TextElement): boolean {
  const px = typePx(el);
  if (px < LABEL_MAX_PX) return true;
  if (px >= LARGE_PX) return false;
  return (
    el.textCase === 'upper' ||
    (el.letterSpacing ?? 0) >= LABEL_TRACKING ||
    typedInCapitals(labelOf(el))
  );
}

// Two or more words typed in capitals ("HOW WE ARE ORGANISED"), not one short shout ("API").
function typedInCapitals(label: string): boolean {
  return /\s/.test(label) && /\p{Lu}.*\p{Lu}.*\p{Lu}/u.test(label) && !/\p{Ll}/u.test(label);
}

/** A page's texts (with words) in reading order, each with its part (`CarryRole`). The title is
 *  the most prominent words that are neither a figure nor a label, at least the large size, the
 *  first in reading order on a tie; a short line just over it is its kicker (a label); the first
 *  words after it, near as wide, are its lead; every other text is an item's heading (bold) or its
 *  detail. */
export function textRoles(all: readonly TextElement[]): Map<TextElement, CarryRole> {
  const order = xyOrder(all.filter((el) => labelOf(el)));
  const roles = new Map<TextElement, CarryRole>();
  for (const el of order) {
    roles.set(el, isFigure(labelOf(el)) ? 'figure' : isLabelText(el) ? 'label' : 'detail');
  }
  const words = order.filter((el) => roles.get(el) === 'detail');
  const title = words.reduce<TextElement | undefined>(
    (best, el) => (!best || typePx(el) > typePx(best) ? el : best),
    undefined,
  );
  if (title && typePx(title) >= LARGE_PX) {
    roles.set(title, 'title');
    const at = order.indexOf(title);
    const before = order[at - 1];
    if (
      before &&
      roles.get(before) === 'detail' &&
      typePx(before) <= typePx(title) * KICKER_SHARE &&
      before.height <= typePx(before) * LINE_HEIGHT * 2
    )
      roles.set(before, 'label');
    const after = order.slice(at + 1).find((el) => roles.get(el) === 'detail');
    if (after && after.width >= title.width * LEAD_WIDTH_SHARE) roles.set(after, 'lead');
  }
  for (const el of order) {
    if (roles.get(el) === 'detail' && el.textBold) roles.set(el, 'head');
  }
  return roles;
}

// Boxes in reading order, cut into blocks: side-by-side columns first (each read top to bottom),
// else stacked rows (each read left to right), each block cut again; a block that cuts no further
// reads top to bottom, then left to right.
function xyOrder<T extends TextElement>(items: readonly T[]): T[] {
  if (items.length <= 1) return [...items];
  for (const axis of ['x', 'y'] as const) {
    const groups = cut(items, axis);
    if (groups.length > 1) return groups.flatMap((g) => xyOrder(g));
  }
  return readingOrder(items);
}

// The items split where nothing spans a gap along `axis`, in order along it.
function cut<T extends TextElement>(items: readonly T[], axis: 'x' | 'y'): T[][] {
  const size = axis === 'x' ? 'width' : 'height';
  const sorted = [...items].sort((a, b) => a[axis] - b[axis]);
  const groups: T[][] = [];
  let end = -Infinity;
  for (const el of sorted) {
    if (el[axis] >= end + CUT_GAP) groups.push([el]);
    else groups.at(-1)!.push(el);
    end = Math.max(end, el[axis] + el[size]);
  }
  return groups;
}

// The slot with the words carried in, shrunk by `shrink` (fitShrink's) when they would overflow it.
function withWords(slot: TextElement, from: TextElement, shrink: number): TextElement {
  const carried: TextElement = { ...slot, label: from.label ?? '' };
  if (from.richText) carried.richText = from.richText;
  else delete carried.richText;
  // Rounded up to a hundredth, so the rounding never takes it under the readable floor.
  if (shrink < 1) carried.textScale = Math.ceil((slot.textScale ?? 1) * shrink * 100) / 100;
  return carried;
}

// How tall `label` sets at `px` in a box `width` wide: each line wrapped at the mean glyph width.
function wrappedHeight(label: string, px: number, glyph: number, width: number): number {
  return (
    label
      .split('\n')
      .reduce((n, line) => n + Math.max(1, Math.ceil((line.length * px * glyph) / width)), 0) *
    px *
    LINE_HEIGHT
  );
}

// How far the slot's type shrinks so the label fits its box: 1 when it fits as it is, else the
// largest factor that fits down to the readable floor (MIN_SHRINK of its size, never under
// READABLE_PX); null when even the floor would not hold it, so the words look for another place.
function fitShrink(slot: TextElement, label: string, title = false): number | null {
  const px = typePx(slot);
  const glyph = slot.textBold ? BOLD_GLYPH_WIDTH : GLYPH_WIDTH;
  const height = (p: number) => wrappedHeight(label, p, glyph, slot.width);
  if (height(px) <= slot.height) return 1;
  // A title keeps its place down to the large size, still a title, rather than leave it.
  const least = title ? Math.min(MIN_SHRINK, LARGE_PX / px) : MIN_SHRINK;
  const floor = Math.min(1, Math.max(least, READABLE_PX / px));
  if (height(px * floor) > slot.height) return null;
  let lo = floor;
  let hi = 1;
  for (let i = 0; i < 12; i += 1) {
    const mid = (lo + hi) / 2;
    if (height(px * mid) <= slot.height) lo = mid;
    else hi = mid;
  }
  return lo;
}

function readingOrder<T extends Element>(els: readonly T[]): T[] {
  return [...els].sort((a, b) => {
    const ay = 'y' in a ? a.y : 0;
    const by = 'y' in b ? b.y : 0;
    if (Math.abs(ay - by) > ROW_TOLERANCE) return ay - by;
    return ('x' in a ? a.x : 0) - ('x' in b ? b.x : 0);
  });
}

function bySize<T extends ImageElement>(els: readonly T[]): T[] {
  return readingOrder(els).sort((a, b) => b.width * b.height - a.width * a.height);
}

function pick<T extends object, K extends keyof T>(el: T, keys: readonly K[]): Partial<T> {
  const out: Partial<T> = {};
  for (const k of keys) if (el[k] !== undefined) out[k] = el[k];
  return out;
}

function contentKey(el: ShapeElement): string {
  return JSON.stringify([el.shape, pick(el, SHAPE_CONTENT)]);
}

function hasContent(el: ShapeElement): boolean {
  return SHAPE_CONTENT.some((k) => hasValue(el[k]));
}

/** Gathers every layout's placeholders ahead of the first carry (an idle moment while the layouts
 *  are open), so the first hover preview never pays for it. */
export function warmLayoutPlaceholders(): void {
  placeholders();
}

// Every layout's placeholder words and untouched shapes, gathered once (on the first carry, or
// warmLayoutPlaceholders) from each layout built in a tall and a wide box: ~15 ms each warm.
let marked: { labels: Set<string>; shapes: Set<string> } | null = null;
function placeholders(): { labels: Set<string>; shapes: Set<string> } {
  if (marked) return marked;
  const labels = new Set<string>(['']);
  const shapes = new Set<string>();
  for (const layout of [...PAGE_LAYOUTS, ...SLIDE_LAYOUTS]) {
    for (const box of REFERENCE_BOXES) {
      for (const el of layout.build(box)) {
        if (el.type === 'text') labels.add(labelOf(el));
        else if (el.type === 'shape') shapes.add(contentKey(el));
      }
    }
  }
  marked = { labels, shapes };
  return marked;
}
