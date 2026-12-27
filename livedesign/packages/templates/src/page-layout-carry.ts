// A page's content carried into a new layout (docs/specs/007-editor/pages-mode.md "Content
// carries over"): the words, pictures and figures a person put on a page move into the matching
// places of the layout replacing it, each taking its new place's position, size and look. Pure:
// the page's elements and the layout's freshly built ones in, the layout's elements (same ids, so
// its pinned arrows hold) with the carried content out.
import {
  LABEL_FONT_PX,
  fitWords,
  labelFontPx,
  type Element,
  type ImageElement,
  type ShapeElement,
  type TextElement,
} from '@livedesign/design';
import { LOGO_LAYOUTS } from './logo-layouts';
import { WIREFRAME_LAYOUTS } from './wireframe-layouts';
import type { LayoutBox } from './page-layout-kit';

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
  'chartSheetSource',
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
  'originalImageId',
] as const satisfies readonly (keyof ImageElement)[];

// What a person fastened to an element, which goes wherever its words, picture or data go.
const ATTACHED = [
  'link',
  'note',
  'noteRich',
  'commentThread',
  'action',
] as const satisfies readonly (keyof TextElement & keyof ShapeElement & keyof ImageElement)[];

// Type at least this large (px, its size times its scale) reads as a large line, and the most
// prominent such words as the title: the large text size.
const LARGE_PX = LABEL_FONT_PX.lg;
// A figure: short, with a digit, and no word of three letters or more ("73%", "7 in 10", "$4.2M").
const FIGURE_MAX_CHARS = 12;
// Two places whose tops are this close (px) read as one row, left to right.
const ROW_TOLERANCE = 4;
// Carried words shrink to fit their place, never below this share of its own size.
const MIN_SHRINK = 0.4;
// Reference content boxes (tall and wide) the placeholder words are gathered from.
const REFERENCE_BOXES = [
  { x: 0, y: 0, width: 760, height: 1075 },
  { x: 0, y: 0, width: 1700, height: 956 },
];
// A wireframe layout's words follow its screen (a phone's column drops what a desktop's row shows), so its
// placeholders are gathered from a phone's safe area too; a watch's layouts from a watch's alone.
const SCREEN_BOXES = [...REFERENCE_BOXES, { x: 0, y: 0, width: 361, height: 760 }];
const WATCH_BOXES = [{ x: 0, y: 0, width: 174, height: 214 }];

type Role = 'title' | 'large' | 'body' | 'figure';

// Where leftover words look next once their own role is full (figures stay figures).
const ROLE_FALLBACK: Record<Role, readonly Role[]> = {
  title: ['large', 'body'],
  large: ['body', 'title'],
  body: ['large', 'title'],
  figure: [],
};

/**
 * The layout's `placed` elements with the content of `previous` (the page's elements before the
 * layout) carried into them: words by role, pictures by size, a shape's data into the next shape
 * of its kind. Only what was written carries: any layout's placeholder stays behind.
 */
export function carryPageContent(
  previous: readonly Element[],
  placed: readonly Element[],
): Element[] {
  const out = [...placed];
  const at = new Map(out.map((el, i) => [el.id, i]));
  const put = (el: Element) => (out[at.get(el.id)!] = el);
  const marks = placeholders();

  // Words, by role.
  const written = readingOrder(
    previous.filter(
      (el): el is TextElement => el.type === 'text' && !marks.labels.has(labelOf(el)),
    ),
  );
  // A text that is only a mark (a huge quote mark, a star) is an ornament, not a place for words.
  const slots = readingOrder(
    placed.filter((el): el is TextElement => el.type === 'text' && !isMark(labelOf(el))),
  );
  const from = byRole(
    previous.filter((el): el is TextElement => el.type === 'text'),
    written,
  );
  const into = byRole(slots, slots);
  const leftover: Record<Role, TextElement[]> = { title: [], large: [], body: [], figure: [] };
  for (const role of ['title', 'large', 'body', 'figure'] as const) {
    from[role].forEach((el, i) => {
      const slot = into[role][i];
      if (slot) put(withWords(slot, el));
      else leftover[role].push(el);
    });
    into[role] = into[role].slice(from[role].length);
  }
  for (const role of ['title', 'large', 'body'] as const) {
    for (const el of leftover[role]) {
      const next = ROLE_FALLBACK[role].find((r) => into[r].length > 0);
      if (next) put(withWords(into[next].shift()!, el));
    }
  }

  // Pictures, the largest first into the largest place.
  const pictures = bySize(
    previous.filter((el): el is ImageElement => el.type === 'image' && !!el.imageId),
  );
  const frames = bySize(placed.filter((el): el is ImageElement => el.type === 'image'));
  pictures.forEach((el, i) => {
    const frame = frames[i];
    if (frame)
      put({ ...frame, ...pick(el, IMAGE_CONTENT), ...pick(el, ATTACHED), objectFit: 'cover' });
  });

  // A shape's data, into the next shape of its kind.
  const shapes = readingOrder(
    previous.filter(
      (el): el is ShapeElement =>
        el.type === 'shape' && hasContent(el) && !marks.shapes.has(contentKey(el)),
    ),
  );
  const free = new Map<string, ShapeElement[]>();
  for (const el of readingOrder(placed.filter((el): el is ShapeElement => el.type === 'shape'))) {
    free.set(el.shape, [...(free.get(el.shape) ?? []), el]);
  }
  for (const el of shapes) {
    // Words go only into a shape that holds words: a plain block of the same kind with none (a card, a field's box)
    // would take a button's name. A shape with only words waits for one that holds them; one with data too still takes
    // the next of its kind, its words left behind.
    const list = free.get(el.shape) ?? [];
    const onlyWords = !SHAPE_CONTENT.some((k) => !WORDS.has(k) && hasValue(el[k]));
    const i = list.findIndex((slot) => !onlyWords || holdsWords(slot));
    if (i < 0) continue;
    const [slot] = list.splice(i, 1) as [ShapeElement];
    const content = pick(el, SHAPE_CONTENT);
    if (!holdsWords(slot)) {
      delete content.label;
      delete content.richText;
    }
    put({ ...slot, ...content, ...pick(el, ATTACHED) });
  }

  // What a person fastened to a placeholder left as its layout made it: its words stay behind, so it goes to the
  // new layout's element that reads the same (a linked "Continue" button to the next one), else with the rest.
  const same = new Map<string, Element[]>();
  for (const el of readingOrder(out)) {
    const key = sameKey(el);
    if (key && !isFastened(el)) same.set(key, [...(same.get(key) ?? []), el]);
  }
  for (const el of readingOrder(previous)) {
    if (!isFastened(el) || (el.type === 'text' && !marks.labels.has(labelOf(el)))) continue;
    if (el.type === 'shape' && hasContent(el) && !marks.shapes.has(contentKey(el))) continue;
    const key = sameKey(el);
    const slot = key ? same.get(key)?.shift() : undefined;
    if (slot) put({ ...slot, ...pick(el, ATTACHED) } as Element);
  }
  return out;
}

type Fastenable = TextElement | ShapeElement | ImageElement;

function isFastened(el: Element): el is Fastenable {
  return (
    (el.type === 'text' || el.type === 'shape' || el.type === 'image') &&
    ATTACHED.some((k) => el[k] !== undefined)
  );
}

// What makes two untouched elements the same one in two layouts: the kind and its words, or an empty picture place;
// null for one with neither (a plain card, a rule), which nothing tells apart.
function sameKey(el: Element): string | null {
  if (el.type === 'image') return el.imageId ? null : 'image';
  if (el.type !== 'text' && el.type !== 'shape') return null;
  const label = labelOf(el);
  return label ? JSON.stringify([el.type, el.type === 'shape' ? el.shape : '', label]) : null;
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

// A page's texts sorted into roles. `all` decides which is the title (the most prominent words,
// topmost on a tie), so a placeholder title left in place still holds the title's role; `kept`
// (in reading order) are the ones sorted.
function byRole(
  all: readonly TextElement[],
  kept: readonly TextElement[],
): Record<Role, TextElement[]> {
  const words = readingOrder(all.filter((el) => labelOf(el) && !isFigure(labelOf(el))));
  const top = words.reduce<TextElement | undefined>(
    (best, el) => (!best || typePx(el) > typePx(best) ? el : best),
    undefined,
  );
  const title = top && typePx(top) >= LARGE_PX ? top : undefined;
  const roles: Record<Role, TextElement[]> = { title: [], large: [], body: [], figure: [] };
  for (const el of kept) {
    const label = labelOf(el);
    if (!label) continue;
    const role: Role = isFigure(label)
      ? 'figure'
      : el === title
        ? 'title'
        : typePx(el) >= LARGE_PX
          ? 'large'
          : 'body';
    roles[role].push(el);
  }
  return roles;
}

// The slot with the words carried in, shrunk (never grown) when they would overflow it.
function withWords(slot: TextElement, from: TextElement): TextElement {
  const label = from.label ?? '';
  const carried: TextElement = { ...slot, label, ...pick(from, ATTACHED) };
  if (from.richText) carried.richText = from.richText;
  else delete carried.richText;
  return fitWords(carried, { floor: MIN_SHRINK });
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
// warmLayoutPlaceholders) from each layout built in a tall and a wide box, and a wireframe layout in each device
// class's screen too.
let marked: { labels: Set<string>; shapes: Set<string> } | null = null;
function placeholders(): { labels: Set<string>; shapes: Set<string> } {
  if (marked) return marked;
  const labels = new Set<string>(['']);
  const shapes = new Set<string>();
  // Every catalogue's: a wireframe screen's "Welcome Back" and its Sign In button are placeholders as much as a
  // logo's "Brand", so a template's untouched screen never scatters its words over the next layout.
  const gather = (
    layouts: readonly { build: (box: LayoutBox) => Element[] }[],
    boxes: readonly LayoutBox[],
  ) => {
    for (const layout of layouts) {
      for (const box of boxes) {
        for (const el of layout.build(box)) {
          if (el.type === 'text') labels.add(labelOf(el));
          else if (el.type === 'shape') shapes.add(contentKey(el));
        }
      }
    }
  };
  gather(LOGO_LAYOUTS, REFERENCE_BOXES);
  gather(
    WIREFRAME_LAYOUTS.filter((l) => l.category !== 'wf-watch'),
    SCREEN_BOXES,
  );
  gather(
    WIREFRAME_LAYOUTS.filter((l) => l.category === 'wf-watch'),
    WATCH_BOXES,
  );
  marked = { labels, shapes };
  return marked;
}
