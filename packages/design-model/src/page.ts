// What every pages product's page has (docs/specs/007-editor/pages-mode.md "The pages"): sheets in a row, each its own
// size (A4 unless it says otherwise), orientation, background and name. The first is centred on the row anchor (the
// canvas origin unless a page carries one) and each further one sits a gap to the right of the one before. The pages are
// the tab's (`Tab.pages`), so everyone lays out on the same ones; the sheets themselves are a view, never elements.
//
// Which kinds of page there are is the product's: it reads a stored page with `readStoredPage`, answers its own kinds,
// and leaves the ones every product has to `wireframePageOf` and `sheetPageOf`.
import { parseBulkFields, type BulkFields } from './bulk-fields';
import { isBoxed, type Element } from './element-union';
import {
  parsePageSides,
  parseRowAt,
  type PageSides,
  type RowAt,
} from '@liveworkspace/model-core/page-fit';
import {
  parseColourFill,
  parsePagePattern,
  type PageColourFill,
  type PagePattern,
} from '@liveworkspace/page-background';
import { parsePageImageFill, type PageImageFill } from './page-image';
import {
  DEFAULT_WIREFRAME_DEVICE,
  WIREFRAME_DEVICES,
  isWireframeDeviceId,
  isWireframeFrameLook,
  type WireframeDeviceId,
  type WireframeFrameLook,
} from './wireframe-device';
import { cutText } from '@liveworkspace/model-core/text-cut';
import { MAX_PAGES, type PageOrientation } from './page-sizes';
import { rowPageAt } from './page-layout';

export {
  PAGE_MOTIONS,
  PAGE_MOTION_SPEED_MAX,
  PAGE_MOTION_SPEED_MIN,
  PAGE_PATTERNS,
  isPageMotion,
  type PageColourFill,
  type PageMotion,
  type PagePattern,
} from '@liveworkspace/page-background';
// What a page is painted with (docs/specs/007-editor/pages-mode.md "Backgrounds"): a fill (absent is the paper: a
// colour, a gradient or a picture, "Image backgrounds") and a pattern over it.
export type PageFill = PageColourFill | PageImageFill;
export type PageBackground = { fill?: PageFill; pattern?: PagePattern };

// The longest page name kept: a label, not a caption.
export const PAGE_NAME_MAX = 60;

// Over the product's own kinds (`K`) and sizes (`S`).
/** A page. */
export type Page<K extends string = string, S extends string = string> = {
  id: string;
  orientation: PageOrientation;
  // Absent is A4.
  size?: S;
  // The page's own sides, whole canvas px, where its size takes them (Fit to Content).
  fit?: PageSides;
  // The row anchor (docs/specs/007-editor/pages-mode.md "A page"): where the first page's
  // centre sits, whole canvas px. A property of the row, carried by one page (any one); absent on
  // every page is the canvas origin.
  rowAt?: RowAt;
  // Absent is the plain paper.
  background?: PageBackground;
  // Absent shows the page's place ("Page 2").
  name?: string;
  // Absent is a page nobody has chosen a kind for yet (the first page offers the choice while it
  // is the only page and empty); 'wireframe' for a device's screen.
  kind?: K;
  // Locked (docs/specs/007-editor/pages-mode.md "Locking a page"): it and what is on it stay
  // as they are. Absent is unlocked.
  locked?: true;
  // A wireframe page's device, frame look (absent is Dark) and system bars (absent is shown);
  // present only on wireframe pages, whose size is always 'device'.
  device?: WireframeDeviceId;
  frameLook?: WireframeFrameLook;
  systemBars?: false;
  // Started blank (Start From Scratch on its Start From a Layout card): the card is not offered on it
  // again; its panel's Layouts still are. Absent while it may be offered.
  startedBlank?: true;
  // A Bulk Create template's fields (docs/specs/007-editor/pages-mode.md "A page"): element id to column name.
  // Absent on every other page.
  bulkFields?: BulkFields;
};

export type { PageOrientation } from './page-sizes';
export type PageRect = { x: number; y: number; width: number; height: number };

/** A page where it stands in the row (./page-layout). */
export type LaidOut<P> = P & { index: number; rect: PageRect };
export type LaidOutPage = LaidOut<Page>;

/** What a tab stores its pages as: the pages, or one page's orientation from before a tab had several. */
export type PagedTab = { pages?: unknown; pageOrientation?: unknown };

// The id the first page of a tab that never stored its pages answers to.
const FIRST_PAGE_ID = 'page-1';

function isPageOrientation(v: unknown): v is PageOrientation {
  return v === 'portrait' || v === 'landscape';
}

function parseFill(v: unknown): PageFill | undefined {
  const f = v as Record<string, unknown> | null;
  if (f && typeof f === 'object' && f.kind === 'image') return parsePageImageFill(f);
  return parseColourFill(v);
}

/** A stored page background, keeping what is valid (a fill, a pattern) and undefined when neither is. */
export function parsePageBackground(v: unknown): PageBackground | undefined {
  const b = v as Record<string, unknown> | null;
  if (!b || typeof b !== 'object') return undefined;
  const fill = parseFill(b.fill);
  const pattern = parsePagePattern(b.pattern);
  if (!fill && !pattern) return undefined;
  return { ...(fill ? { fill } : {}), ...(pattern ? { pattern } : {}) };
}

/** The marks a page keeps whatever its kind. */
export type PageMarks = Pick<Page, 'locked' | 'startedBlank' | 'bulkFields'>;

/** A stored page read as far as every kind reads it: what is valid of the fields they share, and the page as stored
 *  (`raw`) for the rest. */
export type StoredPage = {
  id: string;
  orientation: PageOrientation;
  background: PageBackground | undefined;
  name: string;
  marks: PageMarks;
  raw: Record<string, unknown>;
};

function readStoredPage(v: unknown): StoredPage | undefined {
  const p = v as Record<string, unknown> | null;
  if (!p || typeof p !== 'object' || typeof p.id !== 'string' || !isPageOrientation(p.orientation))
    return undefined;
  // A Bulk Create template's fields ride with the page's own marks.
  const bulkFields = parseBulkFields(p.bulkFields);
  return {
    id: p.id,
    orientation: p.orientation,
    background: parsePageBackground(p.background),
    name: typeof p.name === 'string' ? cutText(p.name.trim(), PAGE_NAME_MAX) : '',
    marks: {
      ...(p.locked === true ? { locked: true as const } : {}),
      ...(p.startedBlank === true ? { startedBlank: true as const } : {}),
      ...(bulkFields ? { bulkFields } : {}),
    },
    raw: p,
  };
}

/** A stored wireframe page: it is its device, so a device this build does not know is the iPhone, and a turn on one
 *  that does not turn is upright (docs/specs/007-editor/wireframe-pages.md "The devices"). */
export function wireframePageOf({
  id,
  orientation,
  background,
  name,
  marks,
  raw,
}: StoredPage): Page<'wireframe', 'device'> {
  const device = isWireframeDeviceId(raw.device) ? raw.device : DEFAULT_WIREFRAME_DEVICE;
  return {
    id,
    orientation: WIREFRAME_DEVICES[device].turns ? orientation : 'portrait',
    size: 'device',
    ...(background ? { background } : {}),
    ...(name ? { name } : {}),
    kind: 'wireframe',
    device,
    ...(isWireframeFrameLook(raw.frameLook) && raw.frameLook !== 'theme'
      ? { frameLook: raw.frameLook }
      : {}),
    ...(raw.systemBars === false ? { systemBars: false as const } : {}),
    ...marks,
  };
}

/** A stored page whose kind is not chosen yet: its sheet (A4), or Fit to Content with its sides. Any other stored size
 *  belongs to a kind, so it reads as the sheet. */
export function sheetPageOf({
  id,
  orientation,
  background,
  name,
  marks,
  raw,
}: StoredPage): Page<never, 'fit'> {
  const fit = raw.size === 'fit' ? parsePageSides(raw.fit) : undefined;
  return {
    id,
    orientation,
    ...(fit ? { size: 'fit' as const, fit } : {}),
    ...(background ? { background } : {}),
    ...(name ? { name } : {}),
    ...marks,
  };
}

/** Pages with the row anchor on the first page found carrying it, dropped from any other. Same
 *  array back when at most one carries it. */
function withOneRowAnchor<P extends Page>(pages: P[]): P[] {
  if (pages.filter((p) => p.rowAt).length <= 1) return pages;
  const first = pages.findIndex((p) => p.rowAt);
  return pages.map((p, i) => {
    if (i === first || !p.rowAt) return p;
    const next = { ...p };
    delete next.rowAt;
    return next;
  });
}

/**
 * The product's `pagesOf`: a tab's pages, in order. Its stored ones, each read by `parse` (undefined is a page the
 * product does not keep), or one page in its legacy orientation (portrait unless it said landscape). Never empty;
 * malformed entries, and a repeat of an id already seen, are skipped.
 */
export function pagesReader<P extends Page>(
  parse: (stored: StoredPage) => P,
): (tab: PagedTab | undefined) => P[] {
  const read = (v: unknown): P | undefined => {
    const stored = readStoredPage(v);
    if (!stored) return undefined;
    const page = parse(stored);
    // On any kind of page (docs/specs/007-editor/pages-mode.md "A page").
    const rowAt = parseRowAt(stored.raw.rowAt);
    return rowAt ? { ...page, rowAt } : page;
  };
  return (tab) => {
    const seen = new Set<string>();
    const stored = Array.isArray(tab?.pages)
      ? tab.pages.map(read).filter((p): p is P => {
          if (!p || seen.has(p.id)) return false;
          seen.add(p.id);
          return true;
        })
      : [];
    if (stored.length > 0) return withOneRowAnchor(stored.slice(0, MAX_PAGES));
    const orientation = isPageOrientation(tab?.pageOrientation) ? tab.pageOrientation : 'portrait';
    return [read({ id: FIRST_PAGE_ID, orientation })!];
  };
}

/** What a page's label says of it beside its name and place. */
export type PageLabelParts = {
  // Its size ("A4", "iPhone").
  size: string;
  // Whether it has an orientation to choose.
  turns: boolean;
  // Its kind's name, where it has one.
  kind: string | null;
};

/** The label above a page: its name, or "Page n" once there are several, then its size, where it
 *  has one its orientation, and its kind where it has one the size does not name ("Page 2 · A4 ·
 *  Landscape"). */
export function pageLabelOf(
  page: Pick<Page, 'orientation' | 'size' | 'name'>,
  index: number,
  count: number,
  { size: sizeLabel, turns, kind }: PageLabelParts,
): string {
  const parts: string[] = [];
  if (page.name) parts.push(page.name);
  else if (count > 1) parts.push(`Page ${index + 1}`);
  parts.push(sizeLabel);
  const size = page.size ?? 'a4';
  // The sheet says which way it faces.
  if (turns && size === 'a4') {
    parts.push(page.orientation === 'portrait' ? 'Portrait' : 'Landscape');
  }
  // A turned device says so; upright is how a device is seen.
  if (size === 'device' && page.orientation === 'landscape' && turns) parts.push('Landscape');
  // The kind closes it, where it has one the size does not already name.
  if (kind && !sizeLabel.toLowerCase().includes(kind.toLowerCase())) parts.push(kind);
  return parts.join(' · ');
}

/** `next` carrying the row anchor `current` carries: handed to its first page when the page that
 *  carried it is gone, so the row stays where it is. Same array back when nothing is lost. */
function withRowAnchorKept<P extends Page>(
  current: readonly P[],
  next: readonly P[],
): readonly P[] {
  const at = current.find((p) => p.rowAt)?.rowAt;
  if (!at || next.length === 0 || next.some((p) => p.rowAt)) return next;
  return [{ ...next[0]!, rowAt: at }, ...next.slice(1)];
}

/**
 * The tab with its pages replaced by `next`, every element moving with its page: an element whose
 * centre lies on a page that `next` keeps moves by however far that page moved (a page before it
 * turned, or was removed). Elements on a removed page, or on no page, stay where they are. One
 * tab edit, so one undo step. The legacy `pageOrientation` is dropped once pages are stored.
 * A product binds how it reads its pages and lays them out.
 */
export function withPagesFor<P extends Page>({
  pagesOf,
  layOutPages,
}: {
  pagesOf: (tab: PagedTab) => P[];
  layOutPages: (pages: readonly P[]) => LaidOut<P>[];
}) {
  return <T extends { elements: Element[] }>(
    tab: T & PagedTab,
    nextPages: readonly P[],
  ): T & { pages: P[] } => {
    const current = pagesOf(tab);
    const next = withRowAnchorKept(current, nextPages);
    const before = layOutPages(current);
    const after = new Map(layOutPages(next).map((p) => [p.id, p.rect]));
    // A page edit that moves no page (a name, a lock, a paint) moves no element: skip the walk.
    const still = before.every((p) => {
      const r = after.get(p.id);
      return (
        !r ||
        (r.x === p.rect.x &&
          r.y === p.rect.y &&
          r.width === p.rect.width &&
          r.height === p.rect.height)
      );
    });
    const shift = (point: { x: number; y: number }): { dx: number; dy: number } | null => {
      const page = rowPageAt(before, point);
      const moved = page && after.get(page.id);
      if (!page || !moved) return null;
      // A page's content is re-centred on the page's centre, so a page that turned keeps its content
      // about its middle.
      const dx = moved.x + moved.width / 2 - (page.rect.x + page.rect.width / 2);
      const dy = moved.y + moved.height / 2 - (page.rect.y + page.rect.height / 2);
      return dx === 0 && dy === 0 ? null : { dx, dy };
    };
    const elements = still
      ? tab.elements
      : tab.elements.map((el): Element => {
          if (isBoxed(el)) {
            const d = shift({ x: el.x + el.width / 2, y: el.y + el.height / 2 });
            return d ? { ...el, x: el.x + d.dx, y: el.y + d.dy } : el;
          }
          // An arrow's free ends move with the page they sit on; pinned ends follow their element.
          const from = el.from.kind === 'free' ? shift(el.from) : null;
          const to = el.to.kind === 'free' ? shift(el.to) : null;
          if (!from && !to) return el;
          return {
            ...el,
            from:
              from && el.from.kind === 'free'
                ? { ...el.from, x: el.from.x + from.dx, y: el.from.y + from.dy }
                : el.from,
            to:
              to && el.to.kind === 'free'
                ? { ...el.to, x: el.to.x + to.dx, y: el.to.y + to.dy }
                : el.to,
          };
        });
    const { pageOrientation: _legacy, ...rest } = tab;
    void _legacy;
    // Only where an element sits changes, so each stays the kind of element the tab holds.
    return { ...(rest as T), elements, pages: [...next] };
  };
}
