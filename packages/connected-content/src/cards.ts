// A liveplanner plan's cards for a site (livesites/docs/specs/050-connected-content/connected-content.md "Cards";
// blueprint model-and-render.md "The content"): the plan's outline (`GET /api/projects/:id/plan`) and its cards
// (`GET /api/projects/:id/items`), read with the person's grant, narrowed by the link's board, column, type and done,
// in board order, each value written for the site. Only fields a site may show are read out: never a person, an
// email, a phone, comments, votes, links to other cards or worked-out fields. Pure shaping, apart from the reads.
import { type CardFieldKind } from './cards-slots';
import { itemPathOf, type AppReads } from './pictures';
import {
  CONNECTED_LIMITS,
  ReadFailure,
  type ConnectedCard,
  type ConnectedCardField,
  type ConnectedCards,
  type SourceRef,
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
};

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

export function cardsOutlineOf(plan: PlanOutline): CardsOutline {
  return {
    boards: boardsOf(plan),
    types: (plan.types ?? []).map((t) => ({ id: t.id, label: (t.label ?? '').trim() || t.id })),
    fields: cardFieldsOf(plan).map(({ id, label, kind }) => ({ id, label, kind })),
  };
}

const BODY_MAX = 400;
const cut = (text: string) =>
  text.length > BODY_MAX ? `${text.slice(0, BODY_MAX - 1).trimEnd()}…` : text;
const isoDay = (ms: number) => new Date(ms).toISOString().slice(0, 10);

function money(n: number, currency: string): string {
  try {
    return new Intl.NumberFormat('en-GB', { style: 'currency', currency }).format(n);
  } catch {
    return new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP' }).format(n);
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

/** The plan's cards as a Cards section reads them. */
export function cardsOf(
  plan: PlanOutline,
  items: readonly PlanItem[],
  source: Extract<SourceRef, { kind: 'cards' }>,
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
      if (ca !== cb) return ca - cb;
      const ra = a.rank ?? '';
      const rb = b.rank ?? '';
      return ra < rb ? -1 : ra > rb ? 1 : 0;
    })
    .slice(0, CONNECTED_LIMITS.cards);
  const fields = cardFieldsOf(plan);
  const ctx = {
    planId: source.itemId,
    statusName: (s: string) => names.get(s) ?? s,
  };
  const cards: ConnectedCard[] = shown.map((item) => {
    const values: Record<string, string | string[]> = {};
    for (const f of fields) {
      const v = cardValue(f, item, ctx);
      if (v !== null) values[f.id] = v;
    }
    return { id: item.id, status: statusOf(item), done: done.has(statusOf(item)), values };
  });
  const content: ConnectedCards = {
    kind: 'cards',
    name,
    fields: fields.map(({ id, label, kind }) => ({ id, label, kind })),
    columns,
    cards,
    version: '',
  };
  content.version = contentVersion(content);
  return content;
}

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

async function planAndItems(r: AppReads, planId: string) {
  const grant = await r.grantFor(planId, 'plan');
  const base = itemPathOf('liveplanner', planId);
  const [plan, items] = await Promise.all([
    r.appGet('liveplanner', `${base}/plan`, grant, 'plan').then((res) => r.json<PlanOutline>(res)),
    r
      .appGet('liveplanner', `${base}/items`, grant, 'plan')
      .then((res) => r.json<{ items?: PlanItem[] }>(res)),
  ]);
  return { plan, items: Array.isArray(items.items) ? items.items : [] };
}

export async function readCardsOutline(r: AppReads, planId: string): Promise<CardsOutline> {
  const grant = await r.grantFor(planId, 'plan');
  const res = await r.appGet(
    'liveplanner',
    `${itemPathOf('liveplanner', planId)}/plan`,
    grant,
    'plan',
  );
  return cardsOutlineOf(await r.json<PlanOutline>(res));
}

export async function readCards(
  r: AppReads,
  source: Extract<SourceRef, { kind: 'cards' }>,
  name: string,
): Promise<ConnectedCards> {
  const { plan, items } = await planAndItems(r, source.itemId);
  return cardsOf(plan, items, source, name);
}

export async function readCardPictureIds(r: AppReads, planId: string): Promise<string[]> {
  const { plan, items } = await planAndItems(r, planId);
  return cardPictureIdsOf(plan, items);
}
