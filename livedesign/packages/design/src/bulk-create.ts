// Bulk Create's pure edits (docs/specs/007-editor/bulk-create.md): which elements on a template can take a column,
// the fields kept on it, a row's copy of the template, and the one tab edit that adds the made pages after it.
// Measuring words is the editor's (it needs the DOM); everything here is tab in, tab out.
import type { Element, Tab } from './index';
import { BULK_FIELDS_MAX, type BulkFields } from '@liveworkspace/design-model/bulk-fields';
import { remapPageLinks } from '@liveworkspace/model-core/id-remap';
import { elementIdsOnPage, pageCopiesMapped, pageCopySet } from './page-content';
import { layOutPages, MAX_PAGES, PAGE_NAME_MAX, pagesOf, withPages, type Page } from './page';
import type { PageEdit, PageEditRefusal } from './pages-edits';
import { cutText } from '@liveworkspace/model-core/text-cut';

/** Rows built between frames, so a run never holds the main thread long. */
export const BULK_BUILD_CHUNK = 25;

type PagesTab = Pick<Tab, 'elements'> & { pages?: unknown; pageOrientation?: unknown };

export type BulkTargetKind = 'text' | 'picture';

/** An element on the template that can take a column. */
export type BulkTarget = {
  id: string;
  kind: BulkTargetKind;
  label: string;
  elementType: Element['type'];
};

const refused = (why: PageEditRefusal): { refused: PageEditRefusal } => ({ refused: why });

/** What kind of field an element can be, or null: a text, a shape or sticky with words, a picture. */
export function bulkTargetKind(el: Element): BulkTargetKind | null {
  if (el.type === 'image') return 'picture';
  if (el.type === 'text') return 'text';
  if ((el.type === 'shape' || el.type === 'sticky') && (el.label ?? '').trim() !== '')
    return 'text';
  return null;
}

/** The elements on the template that can take a column, in reading order (top to bottom, then left to right). */
export function bulkTargets(tab: PagesTab, templateId: string): BulkTarget[] {
  const laid = layOutPages(pagesOf(tab));
  const on = elementIdsOnPage(tab.elements, laid, templateId);
  const out: (BulkTarget & { x: number; y: number })[] = [];
  for (const el of tab.elements) {
    if (!on.has(el.id) || el.type === 'arrow') continue;
    const kind = bulkTargetKind(el);
    if (!kind) continue;
    const words = kind === 'text' ? ((el as { label?: string }).label ?? '').trim() : '';
    const label =
      kind === 'picture'
        ? 'Picture'
        : words === ''
          ? 'Empty text'
          : cutText(words.replace(/\s+/g, ' '), 40);
    out.push({ id: el.id, kind, label, elementType: el.type, x: el.x, y: el.y });
  }
  out.sort((a, b) => (Math.abs(a.y - b.y) > 4 ? a.y - b.y : a.x - b.x));
  return out.map(({ x: _x, y: _y, ...t }) => t);
}

/** The template's fields whose element is still a target on it. */
export function bulkFieldsOf(tab: PagesTab, templateId: string): BulkFields {
  const page = pagesOf(tab).find((p) => p.id === templateId);
  if (!page?.bulkFields) return {};
  const targets = new Set(bulkTargets(tab, templateId).map((t) => t.id));
  const out: BulkFields = {};
  for (const [id, column] of Object.entries(page.bulkFields)) if (targets.has(id)) out[id] = column;
  return out;
}

/** The page whose fields a tab holds, offered first as the template: the first page with any. */
export function bulkTemplateWithFields(tab: PagesTab): string | null {
  return pagesOf(tab).find((p) => p.bulkFields && Object.keys(p.bulkFields).length > 0)?.id ?? null;
}

/**
 * A field set on the template (`column`) or cleared (null). Entries whose element has left the page go as it
 * changes; refused past BULK_FIELDS_MAX, on an unknown page and on a locked one.
 */
export function bulkFieldSet<T extends PagesTab>(
  tab: T,
  pageId: string,
  elementId: string,
  column: string | null,
): PageEdit<T> | { refused: 'field_limit' } {
  const pages = pagesOf(tab);
  const page = pages.find((p) => p.id === pageId);
  if (!page) return refused('unknown_page');
  if (page.locked) return refused('locked');
  const next: BulkFields = { ...bulkFieldsOf(tab, pageId) };
  if (column === null) delete next[elementId];
  else next[elementId] = column;
  const before = page.bulkFields ?? {};
  const same =
    Object.keys(next).length === Object.keys(before).length &&
    Object.entries(next).every(([id, c]) => before[id] === c);
  if (same) return { tab };
  if (Object.keys(next).length > BULK_FIELDS_MAX) return { refused: 'field_limit' };
  const pagesNext = pages.map((p): Page => {
    if (p.id !== pageId) return p;
    const { bulkFields: _drop, ...rest } = p;
    return Object.keys(next).length > 0 ? { ...rest, bulkFields: next } : rest;
  });
  return { tab: withPages(tab, pagesNext) };
}

/** Where a run's pages go: the tab's pages with them in, and how far each page's copy moves from the template. */
export type BulkPlan = {
  templateId: string;
  pages: Page[];
  made: { id: string; dx: number; dy: number }[];
  // The template's copy set (pageCopySet), the elements a made page copies.
  copyIds: Set<string>;
  // The tab's elements a copy can reach (the copy set, and arrows between its elements), in the tab's order, and every
  // id of the tab: so a row copies a few elements, not the whole tab, with Duplicate's result.
  source: Element[];
  existing: Set<string>;
};

/**
 * The pages a run of `names.length` rows adds after the template: each the template less its id, lock, name, fields
 * and row anchor, named from its row (cut to PAGE_NAME_MAX; blank leaves it unnamed), right after the template.
 * Refused on an unknown page, a photo or model template, and past MAX_PAGES.
 */
export function bulkPlan(
  tab: PagesTab,
  templateId: string,
  names: readonly string[],
  newId: (taken: ReadonlySet<string>) => string,
): BulkPlan | { refused: PageEditRefusal } {
  const pages = pagesOf(tab);
  const index = pages.findIndex((p) => p.id === templateId);
  if (index < 0) return refused('unknown_page');
  const template = pages[index]!;
  if (template.kind === 'photo' || template.kind === 'model') return refused('kind_not_offered');
  if (pages.length + names.length > MAX_PAGES) return refused('page_limit');
  const {
    id: _id,
    locked: _locked,
    name: _name,
    bulkFields: _fields,
    rowAt: _rowAt,
    startedBlank: _blank,
    ...look
  } = template;
  const taken = new Set(pages.map((p) => p.id));
  const fresh: Page[] = names.map((raw) => {
    const id = newId(taken);
    taken.add(id);
    const name = cutText(raw.trim().replace(/\s+/g, ' '), PAGE_NAME_MAX);
    return { ...look, id, ...(name ? { name } : {}) };
  });
  const next = [...pages.slice(0, index + 1), ...fresh, ...pages.slice(index + 1)];
  const before = layOutPages(pages);
  const after = new Map(layOutPages(next).map((p) => [p.id, p.rect]));
  const from = before[index]!.rect;
  const made = fresh.map((p) => {
    const to = after.get(p.id)!;
    return {
      id: p.id,
      dx: to.x + to.width / 2 - (from.x + from.width / 2),
      dy: to.y + to.height / 2 - (from.y + from.height / 2),
    };
  });
  const onPage = elementIdsOnPage(tab.elements, before, templateId);
  const copyIds = pageCopySet(tab.elements, onPage);
  const source = tab.elements.filter(
    (el) =>
      copyIds.has(el.id) ||
      (el.type === 'arrow' &&
        el.from.kind === 'pinned' &&
        el.to.kind === 'pinned' &&
        copyIds.has(el.from.elementId) &&
        copyIds.has(el.to.elementId)),
  );
  const existing = new Set(tab.elements.map((el) => el.id));
  return { templateId, pages: next, made, copyIds, source, existing };
}

/** A stored picture a picture field takes. */
export type BulkPicture = { imageId: string; naturalWidth?: number; naturalHeight?: number };

/** One row's values for its fields: element id on the template to its text, or to its picture. */
export type BulkRowValues = Map<string, { text: string } | { picture: BulkPicture }>;

/**
 * The values a row puts in the template's fields: each field whose column the data has takes the row's value; a
 * picture field takes the stored picture for its value from `pictures` (absent: a picture miss, left as it is).
 */
export function bulkRowValues(
  fields: BulkFields,
  targets: readonly BulkTarget[],
  columns: readonly string[],
  row: readonly string[],
  pictures: ReadonlyMap<string, BulkPicture>,
): BulkRowValues {
  const out: BulkRowValues = new Map();
  const kinds = new Map(targets.map((t) => [t.id, t.kind]));
  for (const [id, column] of Object.entries(fields)) {
    const at = columns.indexOf(column);
    const kind = kinds.get(id);
    if (at < 0 || !kind) continue;
    const value = row[at] ?? '';
    if (kind === 'text') out.set(id, { text: value });
    else {
      const picture = pictures.get(value.trim());
      if (picture) out.set(id, { picture });
    }
  }
  return out;
}

/** An element with a field's value in it: a text's words as plain text, a picture's stored picture. */
export function withBulkValue(
  el: Element,
  value: { text: string } | { picture: BulkPicture },
): Element {
  if ('text' in value) {
    if (el.type === 'image' || el.type === 'arrow') return el;
    const { richText: _rich, ...rest } = el as Element & { richText?: unknown };
    return { ...rest, label: value.text };
  }
  if (el.type !== 'image') return el;
  const {
    crop: _crop,
    originalImageId: _original,
    credit: _credit,
    // The words described the template's picture, and a row says none of its own.
    alt: _alt,
    naturalWidth: _w,
    naturalHeight: _h,
    ...rest
  } = el;
  return {
    ...rest,
    imageId: value.picture.imageId,
    ...(value.picture.naturalWidth ? { naturalWidth: value.picture.naturalWidth } : {}),
    ...(value.picture.naturalHeight ? { naturalHeight: value.picture.naturalHeight } : {}),
  };
}

/**
 * One made page's elements: a copy of the template's copy set moved onto its page (fresh ids, in paint order), with
 * the row's values in its fields. `fit` adjusts a text field once its words are in (the editor's hugging), and says
 * whether its words overflow; `overflowed` names the template element ids whose copies did.
 */
export function bulkPageElements(
  plan: Pick<BulkPlan, 'templateId' | 'copyIds' | 'source' | 'existing'>,
  made: BulkPlan['made'][number],
  values: BulkRowValues,
  fit?: (el: Element, template: Element) => { el: Element; overflows: boolean },
): { elements: Element[]; overflowed: string[] } {
  const { copies: copied, idMap } = pageCopiesMapped(
    plan.source,
    plan.copyIds,
    made.dx,
    made.dy,
    plan.existing,
  );
  // A link to the template goes to the page made from it.
  const copies = copied.map((el) => remapPageLinks(el, plan.templateId, made.id));
  if (values.size === 0) return { elements: copies, overflowed: [] };
  const sourceOf = new Map<string, string>();
  for (const [from, to] of idMap) if (values.has(from)) sourceOf.set(to, from);
  const byId = new Map(plan.source.map((el) => [el.id, el]));
  const overflowed: string[] = [];
  const out = copies.map((copy) => {
    const from = sourceOf.get(copy.id);
    if (!from) return copy;
    const valued = withBulkValue(copy, values.get(from)!);
    if (!fit || valued.type === 'image') return valued;
    const fitted = fit(valued, byId.get(from)!);
    if (fitted.overflows) overflowed.push(from);
    return fitted.el;
  });
  return { elements: out, overflowed };
}

/** The tab with a run's pages in (bulkPlan) and their elements after everything else: one tab edit. */
export function withBulkPages<T extends PagesTab>(
  tab: T,
  plan: BulkPlan,
  madeElements: readonly Element[][],
): T {
  const moved = withPages(tab, plan.pages);
  return { ...moved, elements: [...moved.elements, ...madeElements.flat()] };
}
