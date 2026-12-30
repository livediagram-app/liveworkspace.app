// A liveplanner plan's cards for a site (livesites/docs/specs/050-connected-content/connected-content.md "Cards";
// blueprint model-and-render.md "The content"): the plan's outline (`GET /api/projects/:id/plan`) and its cards
// (`GET /api/projects/:id/items?fields=`), read with the person's grant, narrowed by the link's board, column, type and
// done, ordered and cut to its count, each value written for the site. Only the fields the section's slots draw are
// read out (connected-content.md "Only the mapped fields leave the plan"), and only ones a site may show: never a person, an
// email, a phone, comments, votes, links to other cards or worked-out fields. Pure shaping, apart from the reads.
import { GROUPED_SHOWS, resolveSlots, type CardFieldKind } from './cards-slots';
import { itemPathOf, type AppReads } from './pictures';
import {
  CONNECTED_LIMITS,
  ReadFailure,
  type ConnectedCard,
  type ConnectedCardField,
  type CardsRef,
  type ConnectedCards,
} from './types';
import { contentVersion } from './version';

/** liveplanner's plan outline, as far as the reader reads it (`PlanResponse`). */
export type PlanOutline = {
  boards?: {
    tabId?: string;
    tabName?: string;
    elementId: string;
    title?: string;
    kind?: string;
    types?: string[] | null;
    columns?: { status: string; name: string; done?: boolean }[];
  }[];
  statuses?: { status: string; name: string }[];
  types?: {
    id: string;
    label?: string;
    fields?: readonly string[];
    custom?: readonly {
      id: string;
      label?: string;
      kind?: string;
      currency?: string;
      multiple?: boolean;
    }[];
  }[];
};

/** A card as liveplanner's items read answers it, as far as the reader reads it. */
export type PlanItem = {
  id: string;
  type: string;
  rank?: string;
  fields?: Record<string, unknown>;
  createdAt?: number;
  updatedAt?: number;
};

/** One of the plan's boards, for Connect Content's Which Cards. */
export type CardsBoardChoice = {
  id: string;
  name: string;
  columns: { status: string; name: string; done?: true }[];
  types: string[] | null;
};
export type CardsOutline = {
  boards: CardsBoardChoice[];
  types: { id: string; label: string }[];
  fields: ConnectedCardField[];
  sheets: SheetChoice[];
};
/** One of the plan's sheets, with the columns a section may map. */
export type SheetChoice = { id: string; name: string; columns: ConnectedCardField[] };

/** The built-in fields a site may show, with the kind each reads as. */
const BUILT_INS: readonly ConnectedCardField[] = [
  { id: 'title', label: 'Title', kind: 'text' },
  { id: 'description', label: 'Description', kind: 'longtext' },
  { id: 'status', label: 'Status', kind: 'status' },
  { id: 'priority', label: 'Priority', kind: 'priority' },
  { id: 'labels', label: 'Labels', kind: 'labels' },
  { id: 'due', label: 'Due', kind: 'date' },
  { id: 'start', label: 'Start', kind: 'date' },
  { id: 'estimate', label: 'Estimate', kind: 'number' },
  { id: 'attachments', label: 'Attachments', kind: 'attachments' },
  { id: 'createdAt', label: 'Created At', kind: 'date' },
  { id: 'updatedAt', label: 'Last Edited At', kind: 'date' },
];
/** Built-ins every card has, whatever its type lists. */
const ALWAYS = new Set(['title', 'status', 'createdAt', 'updatedAt']);

/** The custom field kinds a site may show, by liveplanner's kind. */
const CUSTOM_KINDS: Readonly<Record<string, CardFieldKind>> = {
  text: 'text',
  longtext: 'longtext',
  number: 'number',
  currency: 'currency',
  percent: 'percent',
  rating: 'rating',
  choice: 'choice',
  multichoice: 'multichoice',
  labels: 'labels',
  checkbox: 'checkbox',
  image: 'image',
  link: 'link',
  date: 'date',
  datetime: 'datetime',
};

type FieldInfo = ConnectedCardField & { currency?: string };

/** The fields the plan's types offer that a site may show, built-ins first, each once. */
export function cardFieldsOf(plan: PlanOutline): FieldInfo[] {
  const types = plan.types ?? [];
  const listed = new Set(types.flatMap((t) => t.fields ?? []));
  const out: FieldInfo[] = BUILT_INS.filter(
    (f) => ALWAYS.has(f.id) || listed.has(f.id) || types.length === 0,
  ).map((f) => ({ ...f }));
  const seen = new Set(out.map((f) => f.id));
  for (const t of types)
    for (const c of t.custom ?? []) {
      const kind = c.kind ? CUSTOM_KINDS[c.kind] : undefined;
      if (!kind || seen.has(c.id) || typeof c.id !== 'string') continue;
      seen.add(c.id);
      out.push({
        id: c.id,
        label: (c.label ?? '').trim() || 'Field',
        kind,
        ...(kind === 'currency' ? { currency: c.currency || 'GBP' } : {}),
      });
    }
  return out;
}

/** The boards a section may show (never an Archive board), with their columns. */
export function boardsOf(plan: PlanOutline): CardsBoardChoice[] {
  return (plan.boards ?? [])
    .filter((b) => b.kind !== 'archive' && typeof b.elementId === 'string')
    .map((b) => ({
      id: b.elementId,
      name: (b.title ?? '').trim() || (b.tabName ?? '').trim() || 'Board',
      columns: (b.columns ?? []).map((c) => ({
        status: c.status,
        name: c.name || c.status,
        ...(c.done ? { done: true as const } : {}),
      })),
      types: Array.isArray(b.types) ? b.types : null,
    }));
}

export function cardsOutlineOf(
  plan: PlanOutline,
  sheets: readonly SheetChoice[] = [],
): CardsOutline {
  return {
    boards: boardsOf(plan),
    types: (plan.types ?? []).map((t) => ({ id: t.id, label: (t.label ?? '').trim() || t.id })),
    fields: cardFieldsOf(plan).map(({ id, label, kind }) => ({ id, label, kind })),
    sheets: [...sheets],
  };
}

const BODY_MAX = 400;
/** A text cut to what a site draws of it. */
export const cut = (text: string) =>
  text.length > BODY_MAX ? `${text.slice(0, BODY_MAX - 1).trimEnd()}…` : text;
const isoDay = (ms: number) => new Date(ms).toISOString().slice(0, 10);

function money(n: number, currency: string): string {
  try {
    return new Intl.NumberFormat('en-GB', { style: 'currency', currency }).format(n);
  } catch {
    return new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP' }).format(n);
  }
}

/** A web address a site may link to (`http`, `https`), or null. */
export function webHref(text: string): string | null {
  const t = text.trim();
  if (t.length > 2_048 || !/^https?:\/\//i.test(t)) return null;
  try {
    return new URL(t).href;
  } catch {
    return null;
  }
}

function dayOf(v: unknown): string | null {
  if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v)) return v.slice(0, 10);
  if (typeof v === 'number' && Number.isFinite(v)) return isoDay(v);
  if (v && typeof v === 'object' && typeof (v as { ms?: unknown }).ms === 'number')
    return isoDay((v as { ms: number }).ms);
  return null;
}

const strings = (v: unknown): string[] =>
  (Array.isArray(v) ? v : [v])
    .filter((x): x is string => typeof x === 'string')
    .map((x) => x.trim())
    .filter(Boolean);

/** A picture address of the plan's (`/api/images/<id>?p=<plan>`). */
export const cardPictureSrc = (planId: string, imageId: string) =>
  `/api/images/${encodeURIComponent(imageId)}?p=${encodeURIComponent(planId)}`;

/** The picture a card's attachments offer: its cover, else its first picture. */
function coverOf(v: unknown): string | null {
  if (!Array.isArray(v)) return null;
  const pics = (v as { id?: unknown; type?: unknown; cover?: unknown }[]).filter(
    (a) =>
      a && typeof a.id === 'string' && (typeof a.type !== 'string' || a.type.startsWith('image/')),
  );
  const pick = pics.find((a) => a.cover === true) ?? pics[0];
  return pick ? (pick.id as string) : null;
}

/** The image ids a field value names: an Image field's id, or a Several Images field's first. */
const imageOf = (v: unknown): string | null => strings(v)[0] ?? null;

/** One field's value written for the site, or null for none. */
export function cardValue(
  field: FieldInfo,
  item: PlanItem,
  ctx: { planId: string; statusName: (s: string) => string },
): string | string[] | null {
  const raw =
    field.id === 'createdAt'
      ? item.createdAt
      : field.id === 'updatedAt'
        ? item.updatedAt
        : item.fields?.[field.id];
  if (raw === undefined || raw === null || raw === '') return null;
  switch (field.kind) {
    case 'text':
    case 'longtext':
      return typeof raw === 'string' && raw.trim() ? cut(raw.trim()) : null;
    case 'number':
    case 'percent':
    case 'rating':
      return typeof raw === 'number' && Number.isFinite(raw) ? String(raw) : null;
    case 'currency':
      return typeof raw === 'number' && Number.isFinite(raw)
        ? money(raw, field.currency ?? 'GBP')
        : null;
    case 'link':
      return typeof raw === 'string' ? webHref(raw) : null;
    case 'choice':
      return typeof raw === 'string' && raw.trim() ? raw.trim() : null;
    case 'multichoice':
    case 'labels': {
      const list = strings(raw).slice(0, 12);
      return list.length ? list : null;
    }
    case 'priority':
      return typeof raw === 'string' && raw ? raw[0]!.toUpperCase() + raw.slice(1) : null;
    case 'status':
      return typeof raw === 'string' && raw ? ctx.statusName(raw) : null;
    case 'checkbox':
      return raw === true ? 'true' : null;
    case 'image': {
      const id = imageOf(raw);
      return id ? cardPictureSrc(ctx.planId, id) : null;
    }
    case 'attachments': {
      const id = coverOf(raw);
      return id ? cardPictureSrc(ctx.planId, id) : null;
    }
    case 'date':
    case 'datetime':
      return dayOf(raw);
  }
}

/** What a section's cards are filtered and ordered by, whatever its slots draw. */
const WORKING_FIELDS = ['status', 'archived'];

const byText = (a: string, b: string) => a.localeCompare(b, 'en', { sensitivity: 'base' });
const byValue = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/** The plan's cards as a Cards section reads them. */
export function cardsOf(
  plan: PlanOutline,
  items: readonly PlanItem[],
  source: CardsRef,
  name: string,
): ConnectedCards {
  const boards = boardsOf(plan);
  const board = source.board ? boards.find((b) => b.id === source.board) : undefined;
  if (source.board && !board)
    throw new ReadFailure('gone', "This board isn't in the plan any more. Choose another.");
  const doneAnywhere = new Set(
    boards.flatMap((b) => b.columns.filter((c) => c.done).map((c) => c.status)),
  );
  const columns = board
    ? board.columns
    : (plan.statuses ?? []).map((s) => ({
        status: s.status,
        name: s.name || s.status,
        ...(doneAnywhere.has(s.status) ? { done: true as const } : {}),
      }));
  const done = new Set(columns.filter((c) => c.done).map((c) => c.status));
  const order = new Map(columns.map((c, i) => [c.status, i] as const));
  const names = new Map(columns.map((c) => [c.status, c.name] as const));
  const statusOf = (i: PlanItem) => (typeof i.fields?.status === 'string' ? i.fields.status : '');

  const offered = cardFieldsOf(plan);
  const { slots, missing } = resolveSlots(offered, source.slots, source.show);
  const mapped = new Set(Object.values(slots).filter(Boolean));
  const fields = offered.filter((f) => mapped.has(f.id));
  const byId = new Map(fields.map((f) => [f.id, f] as const));
  const ctx = { planId: source.itemId, statusName: (s: string) => names.get(s) ?? s };
  const slotText = (item: PlanItem, id: string | undefined) => {
    const f = id ? byId.get(id) : undefined;
    const v = f ? cardValue(f, item, ctx) : null;
    return typeof v === 'string' ? v : '';
  };

  const shown = items
    .filter((i) => i && typeof i.id === 'string' && i.fields?.archived !== true)
    .filter(
      (i) => !board || ((!board.types || board.types.includes(i.type)) && order.has(statusOf(i))),
    )
    .filter((i) => !source.column || statusOf(i) === source.column)
    .filter((i) => !source.type || i.type === source.type)
    .filter((i) => !source.hideDone || !done.has(statusOf(i)))
    .sort((a, b) => {
      const ca = order.get(statusOf(a)) ?? columns.length;
      const cb = order.get(statusOf(b)) ?? columns.length;
      return ca - cb || byValue(a.rank ?? '', b.rank ?? '');
    });
  switch (source.sort) {
    case 'title':
      sortBy(shown, (i) => slotText(i, slots.title), byText);
      break;
    case 'date':
      sortBy(shown, (i) => slotText(i, slots.date), byValue);
      break;
    case 'newest':
      shown.sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));
      break;
    case 'changed':
      shown.sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0));
      break;
  }
  const grouped = GROUPED_SHOWS.includes(source.show ?? 'grid');
  const ticks = source.show === 'checklist';
  const cards: ConnectedCard[] = shown.slice(0, countOf(source.count)).map((item) => {
    const values: Record<string, string | string[]> = {};
    for (const f of fields) {
      const v = cardValue(f, item, ctx);
      if (v !== null) values[f.id] = v;
    }
    return {
      id: item.id,
      status: grouped ? statusOf(item) : '',
      done: ticks && done.has(statusOf(item)),
      values,
    };
  });
  return finished({
    kind: 'cards',
    name,
    slots,
    ...(missing.length ? { missing } : {}),
    fields: fields.map(({ id, label, kind }) => ({ id, label, kind })),
    columns: grouped
      ? columns.map((c) => ({
          status: c.status,
          name: c.name,
          ...(ticks && c.done ? { done: true as const } : {}),
        }))
      : [],
    cards,
    total: shown.length,
    version: '',
  });
}

/** Sorted by a text, those with none last. */
function sortBy(
  list: PlanItem[],
  text: (i: PlanItem) => string,
  compare: (a: string, b: string) => number,
) {
  const at = new Map(list.map((i) => [i.id, text(i)] as const));
  list.sort((a, b) => {
    const x = at.get(a.id)!;
    const y = at.get(b.id)!;
    if (!x || !y) return x ? -1 : y ? 1 : 0;
    return compare(x, y);
  });
}

/** How many a section draws: its count, never past the limit. */
export const countOf = (count: number | undefined): number =>
  count && count > 0 ? Math.min(count, CONNECTED_LIMITS.cards) : CONNECTED_LIMITS.cards;

export const finished = (content: ConnectedCards): ConnectedCards => ({
  ...content,
  version: contentVersion(content),
});

/** The media ids the plan's cards show as pictures: each Image field's and each card's cover attachment. */
export function cardPictureIdsOf(plan: PlanOutline, items: readonly PlanItem[]): string[] {
  const imageFields = cardFieldsOf(plan)
    .filter((f) => f.kind === 'image')
    .map((f) => f.id);
  const ids = new Set<string>();
  for (const item of items) {
    if (item.fields?.archived === true) continue;
    for (const f of imageFields) for (const id of strings(item.fields?.[f])) ids.add(id);
    const cover = coverOf(item.fields?.attachments);
    if (cover) ids.add(cover);
  }
  return [...ids];
}

const planPath = (planId: string) => itemPathOf('liveplanner', planId);

async function readPlan(r: AppReads, planId: string) {
  const grant = await r.grantFor(planId, 'plan');
  const res = await r.appGet('liveplanner', `${planPath(planId)}/plan`, grant, 'plan');
  return { grant, plan: await r.json<PlanOutline>(res) };
}

/** Every card of the plan holding only `fields`, a page at a time. */
async function readItems(r: AppReads, planId: string, grant: string, fields: readonly string[]) {
  const out: PlanItem[] = [];
  let after = '';
  for (let page = 0; page < CONNECTED_LIMITS.cardsPages; page++) {
    const q = new URLSearchParams({
      fields: fields.join(','),
      limit: String(CONNECTED_LIMITS.cardsPage),
      ...(after ? { after } : {}),
    });
    const res = await r.appGet('liveplanner', `${planPath(planId)}/items?${q}`, grant, 'plan');
    const body = await r.json<{ items?: PlanItem[]; next?: string }>(res);
    if (Array.isArray(body.items)) out.push(...body.items);
    if (!body.next || body.next === after) break;
    after = body.next;
  }
  return out;
}

export async function readCards(
  r: AppReads,
  source: CardsRef,
  name: string,
): Promise<ConnectedCards> {
  const { plan, grant } = await readPlan(r, source.itemId);
  const { slots } = resolveSlots(cardFieldsOf(plan), source.slots, source.show);
  const fields = new Set([...WORKING_FIELDS, ...Object.values(slots).filter(Boolean)]);
  return cardsOf(plan, await readItems(r, source.itemId, grant, [...fields]), source, name);
}

export async function readPlanOutline(r: AppReads, planId: string): Promise<PlanOutline> {
  return (await readPlan(r, planId)).plan;
}

export async function readCardPictureIds(r: AppReads, planId: string): Promise<string[]> {
  const { plan, grant } = await readPlan(r, planId);
  const pictures = cardFieldsOf(plan)
    .filter((f) => f.kind === 'image' || f.kind === 'attachments')
    .map((f) => f.id)
    .slice(0, 38);
  if (!pictures.length) return [];
  return cardPictureIdsOf(
    plan,
    await readItems(r, planId, grant, [...WORKING_FIELDS, ...pictures]),
  );
}
