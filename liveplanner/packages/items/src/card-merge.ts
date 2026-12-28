// Merging one card into another (docs/specs/026-plan/items.md "Merging cards", blueprint item-store.md "Merging
// cards"): the properties the merge view offers, side by side, what each pick writes, and the links that move from
// the merged-away card to the kept one. No AI and no guessing: the kept card ends with values a person saw and left
// picked. Pure, shared by the editor (which sends the write) and the api (which moves any link the editor missed).
import { cutText } from '@liveworkspace/model-core/text-cut';
import type { Item, ItemFieldValue, ItemFields } from './item';
import { DONE_FROM_FIELD, itemTitle } from './item';
import { TRASHED_FROM_FIELD, TRASH_STATUS, isTrashed } from './board-model';
import { builtInFieldName, typeFieldLabel } from './built-in-field-labels';
import { linkTypesOf, type CustomFieldDef, type ItemTypeDef } from './item-types';
import {
  CUSTOM_CHOICE_OPTIONS_MAX,
  customFieldOf,
  typeAllowsStatus,
  typeIn,
} from './type-catalogue';
import { richFieldOf } from './rich-text-field';
import { REPEAT_FIELD } from './repeat';
import { holdsSeveral, storedCardIds } from './several-values';
import { holdsSeveralImages } from './image-values';
import {
  FIELD_VALUES_MAX,
  ITEM_ATTACHMENTS_MAX,
  ITEM_CHECKLIST_MAX,
  ITEM_LABELS_MAX,
} from './limits';
import type { ItemPatchOf } from './store';

// Which side a row takes: the kept card's value, the merged-away card's, or (a list) both.
export type MergePick = 'keep' | 'from' | 'both';

// How a row's value is drawn and joined.
export type MergeValueKind =
  | 'text'
  | 'longtext'
  | 'status'
  | 'priority'
  | 'person'
  | 'people'
  | 'labels'
  | 'checklist'
  | 'attachments'
  | 'images'
  | 'cards'
  | 'value';

export type MergeRow = {
  field: string;
  label: string;
  kind: MergeValueKind;
  // Each side's stored value (undefined: empty).
  keep: ItemFieldValue | undefined;
  from: ItemFieldValue | undefined;
  // A list row: Keep Both is offered. `bothOff`: why it is turned off (past the field's limit).
  list: boolean;
  bothOff?: string;
  // Why the merged-away side cannot be taken (a status the kept card's type leaves out).
  fromOff?: string;
  // The pick it starts with.
  initial: MergePick;
};

// A field both cards hold the same value in (collapsed under "{n} fields match").
export type MergeMatch = {
  field: string;
  label: string;
  kind: MergeValueKind;
  value: ItemFieldValue;
};

// A card linking to the merged-away card through one of its Card fields, and whether the link can move to the kept
// card (the field's types take the kept card's type).
export type MergeLink = { card: Item; field: string; label: string; movable: boolean };

export type MergePlan = {
  rows: MergeRow[];
  matching: MergeMatch[];
  // The labels of the fields only the merged-away card's type has, that it fills: not carried over.
  notCarried: string[];
  links: MergeLink[];
};

// Fields the merge view never offers (kept as the kept card holds them): the card's own marks and stamps, values
// written only by their own writes (votes, comments, time), the kept card's Repeat, and the merged-away card's Trash
// place.
const NOT_OFFERED = new Set([
  'comments',
  'votes',
  'archived',
  'flagged',
  'example',
  'statusSince',
  REPEAT_FIELD,
  TRASHED_FROM_FIELD,
  DONE_FROM_FIELD,
]);

const isEmpty = (v: ItemFieldValue | undefined): boolean =>
  v === undefined ||
  v === null ||
  v === '' ||
  (Array.isArray(v) && v.length === 0) ||
  (typeof v === 'object' && !Array.isArray(v) && v !== null && Object.keys(v).length === 0);

const same = (a: ItemFieldValue | undefined, b: ItemFieldValue | undefined): boolean =>
  (isEmpty(a) && isEmpty(b)) || JSON.stringify(a) === JSON.stringify(b);

// What a field is, for the merge: how it is drawn, and whether it is a list (Keep Both). Null: not offered.
function kindOf(
  field: string,
  def: CustomFieldDef | undefined,
): { kind: MergeValueKind; list: boolean } | null {
  if (NOT_OFFERED.has(field)) return null;
  if (!def) {
    switch (field) {
      case 'title':
        return { kind: 'text', list: false };
      case 'description':
        return { kind: 'longtext', list: false };
      case 'status':
        return { kind: 'status', list: false };
      case 'priority':
        return { kind: 'priority', list: false };
      case 'assignee':
        return { kind: 'person', list: false };
      case 'labels':
        return { kind: 'labels', list: true };
      case 'checklist':
        return { kind: 'checklist', list: true };
      case 'attachments':
        return { kind: 'attachments', list: true };
      default:
        return { kind: 'value', list: false };
    }
  }
  switch (def.kind) {
    case 'calculated':
    case 'comments':
    case 'votes':
      return null;
    case 'duration':
      return def.timeSpent ? null : { kind: 'value', list: false };
    case 'longtext':
      return { kind: 'longtext', list: false };
    case 'text':
      return { kind: 'text', list: false };
    case 'labels':
      return { kind: 'labels', list: true };
    case 'multichoice':
      return { kind: 'labels', list: true };
    case 'checklist':
      return { kind: 'checklist', list: true };
    case 'person':
      return holdsSeveral(def) ? { kind: 'people', list: true } : { kind: 'person', list: false };
    case 'card':
      return { kind: 'cards', list: holdsSeveral(def) };
    case 'image':
      return { kind: 'images', list: holdsSeveralImages(def) };
    case 'risk':
      return { kind: 'priority', list: false };
    default:
      return { kind: 'value', list: false };
  }
}

function labelOf(type: ItemTypeDef, field: string): string {
  const def = customFieldOf(type, field);
  if (def) return def.label;
  return typeFieldLabel(type, field, builtInFieldName(field) ?? field);
}

// The list's entries as an array (a single value reads as a list of one).
const asList = (v: ItemFieldValue | undefined): ItemFieldValue[] =>
  v === undefined || v === null ? [] : Array.isArray(v) ? v : [v];

// The key one entry of a list is matched by, so Keep Both never holds it twice.
function entryKey(kind: MergeValueKind, entry: ItemFieldValue): string {
  if (kind === 'labels' && typeof entry === 'string') return entry.trim().toLowerCase();
  if (kind === 'checklist' && entry && typeof entry === 'object' && !Array.isArray(entry)) {
    const text = (entry as Record<string, unknown>)['text'];
    return typeof text === 'string' ? text.trim().toLowerCase() : JSON.stringify(entry);
  }
  if (entry && typeof entry === 'object' && !Array.isArray(entry)) {
    const id = (entry as Record<string, unknown>)['id'];
    if (typeof id === 'string') return id;
  }
  return JSON.stringify(entry);
}

// The most entries a list field holds.
function listMax(kind: MergeValueKind): number {
  if (kind === 'labels') return ITEM_LABELS_MAX;
  if (kind === 'checklist') return ITEM_CHECKLIST_MAX;
  if (kind === 'attachments') return ITEM_ATTACHMENTS_MAX;
  return FIELD_VALUES_MAX;
}

const NOUN: Partial<Record<MergeValueKind, string>> = {
  labels: 'values',
  checklist: 'rows',
  attachments: 'pictures',
  images: 'pictures',
  people: 'people',
  cards: 'cards',
};

/** Keep Both's list: the kept card's entries, then the merged-away card's not already there. Attachments keep one
 *  cover at most (the kept card's). `selfId` is dropped from a Card list (the kept card never links to itself). */
export function bothValues(
  kind: MergeValueKind,
  keep: ItemFieldValue | undefined,
  from: ItemFieldValue | undefined,
  selfId?: string,
): ItemFieldValue[] {
  const out: ItemFieldValue[] = [];
  const seen = new Set<string>();
  const keptCover = asList(keep).some(
    (a) => !!a && typeof a === 'object' && !Array.isArray(a) && a['cover'] === true,
  );
  for (const [side, list] of [
    ['keep', asList(keep)],
    ['from', asList(from)],
  ] as const) {
    for (let entry of list) {
      if (kind === 'cards' && entry === selfId) continue;
      const key = entryKey(kind, entry);
      // Two rows of one checklist may say the same: each card's own all stay, only a row on both is held once.
      if (seen.has(key) && !(kind === 'checklist' && side === 'keep')) continue;
      if (kind !== 'checklist' || side === 'keep') seen.add(key);
      if (
        side === 'from' &&
        kind === 'attachments' &&
        keptCover &&
        entry &&
        typeof entry === 'object' &&
        !Array.isArray(entry) &&
        entry['cover'] === true
      ) {
        const { cover: _c, ...rest } = entry;
        entry = rest;
      }
      out.push(entry);
    }
  }
  return out;
}

/** The merge view's properties for `from` merged into `keep`: a row for each field both cards' types offer whose
 *  values differ, the fields that match, the merged-away type's own filled fields not carried over, and the cards
 *  linking to `from`. */
export function mergePlanOf(
  keep: Item,
  from: Item,
  types: readonly ItemTypeDef[],
  items: Iterable<Item>,
): MergePlan {
  const keepType = typeIn(types, keep.type);
  const fromType = typeIn(types, from.type);
  const rows: MergeRow[] = [];
  const matching: MergeMatch[] = [];
  for (const field of keepType.fields) {
    if (!fromType.fields.includes(field)) continue;
    const keepDef = customFieldOf(keepType, field);
    const fromDef = customFieldOf(fromType, field);
    // A custom field shared by id must be the same kind on both.
    if (!!keepDef !== !!fromDef || (keepDef && fromDef && keepDef.kind !== fromDef.kind)) continue;
    const what = kindOf(field, keepDef);
    if (!what) continue;
    const label = labelOf(keepType, field);
    let kv = keep.fields[field];
    let fv = from.fields[field];
    if (what.kind === 'cards') {
      // A link to the other card of the pair would point the kept card at itself (or at the card going away).
      kv = trimLinks(kv, [from.id]);
      fv = trimLinks(fv, [keep.id, from.id]);
    }
    const richSame =
      what.kind !== 'longtext' ||
      same(keep.fields[richFieldOf(field)], from.fields[richFieldOf(field)]);
    if (same(kv, fv) && richSame) {
      if (!isEmpty(kv)) matching.push({ field, label, kind: what.kind, value: kv! });
      continue;
    }
    const row: MergeRow = {
      field,
      label,
      kind: what.kind,
      keep: isEmpty(kv) ? undefined : kv,
      from: isEmpty(fv) ? undefined : fv,
      list: what.list,
      initial: 'keep',
    };
    if (keepDef?.required && row.from === undefined)
      row.fromOff = `${keepType.label} cards need ${label}`;
    if (field === 'status' && typeof fv === 'string' && !typeAllowsStatus(keepType, fv))
      row.fromOff = `${keepType.label} cards can't be in that state`;
    if (what.list) {
      const n = bothValues(what.kind, kv, fv, keep.id).length;
      // A Multichoice holds as many as it has options, more than a card's labels.
      const max = keepDef?.kind === 'multichoice' ? CUSTOM_CHOICE_OPTIONS_MAX : listMax(what.kind);
      if (n > max)
        row.bothOff = `Together they hold ${n} ${NOUN[what.kind] ?? 'values'}; a card holds ${max}`;
    }
    row.initial =
      row.keep === undefined && row.from !== undefined && !row.fromOff
        ? 'from'
        : row.list && row.keep !== undefined && row.from !== undefined && !row.bothOff
          ? 'both'
          : 'keep';
    rows.push(row);
  }
  const notCarried: string[] = [];
  for (const field of fromType.fields) {
    if (keepType.fields.includes(field) && sameKind(keepType, fromType, field)) continue;
    const def = customFieldOf(fromType, field);
    if (!kindOf(field, def) || isEmpty(from.fields[field])) continue;
    notCarried.push(labelOf(fromType, field));
  }
  return { rows, matching, notCarried, links: linksTo(from, keep, types, items) };
}

function sameKind(a: ItemTypeDef, b: ItemTypeDef, field: string): boolean {
  const da = customFieldOf(a, field);
  const db = customFieldOf(b, field);
  return !da === !db && (!da || da.kind === db!.kind);
}

// A Card value with the given ids taken out (undefined when nothing is left).
function trimLinks(
  v: ItemFieldValue | undefined,
  drop: readonly string[],
): ItemFieldValue | undefined {
  if (v === undefined || v === null) return undefined;
  if (Array.isArray(v)) {
    const kept = v.filter((x) => !(typeof x === 'string' && drop.includes(x)));
    return kept.length ? kept : undefined;
  }
  return typeof v === 'string' && drop.includes(v) ? undefined : v;
}

// Every card (but the pair, and any in the Trash) linking to `from` through a Card field of its type, and whether
// the link can move to the kept card. A card in the Trash is not listed, though mergeLinkPatches moves its link too,
// so a card restored later points at the kept card.
function linksTo(
  from: Item,
  keep: Item,
  types: readonly ItemTypeDef[],
  items: Iterable<Item>,
): MergeLink[] {
  const out: MergeLink[] = [];
  for (const card of items) {
    if (card.id === from.id || isTrashed(card)) continue;
    const type = typeIn(types, card.type);
    for (const def of type.custom ?? []) {
      if (def.kind !== 'card' || !type.fields.includes(def.id)) continue;
      if (!storedCardIds(card.fields[def.id]).includes(from.id)) continue;
      // The kept card's own link to the card going away is dropped, never moved (it would point at itself).
      if (card.id === keep.id) continue;
      out.push({
        card,
        field: def.id,
        label: def.label,
        movable: linkTypesOf(def).includes(keep.type),
      });
    }
  }
  return out.sort((a, b) => a.card.key - b.card.key);
}

/** The writes that move every movable link to `fromId` onto `keepId` (each field once, a duplicate dropped), and
 *  drop the kept card's own link to `fromId`. One patch per card touched, for cards not in `skip`. */
export function mergeLinkPatches(
  items: Iterable<Item>,
  types: readonly ItemTypeDef[],
  fromId: string,
  keep: Pick<Item, 'id' | 'type'>,
  skip: ReadonlySet<string> = new Set(),
): ItemPatchOf[] {
  const out: ItemPatchOf[] = [];
  for (const card of items) {
    if (card.id === fromId || skip.has(card.id)) continue;
    const type = typeIn(types, card.type);
    const set: ItemFields = {};
    const clear: string[] = [];
    for (const def of type.custom ?? []) {
      if (def.kind !== 'card') continue;
      const value = card.fields[def.id];
      const ids = storedCardIds(value);
      if (!ids.includes(fromId)) continue;
      const self = card.id === keep.id;
      if (!self && !linkTypesOf(def).includes(keep.type)) continue;
      const next: string[] = [];
      for (const id of ids) {
        const to = id === fromId ? (self ? null : keep.id) : id;
        if (to && to !== card.id && !next.includes(to)) next.push(to);
      }
      if (next.length === 0) clear.push(def.id);
      else set[def.id] = Array.isArray(value) ? next : next[0]!;
    }
    if (Object.keys(set).length || clear.length)
      out.push({
        id: card.id,
        patch: { ...(Object.keys(set).length ? { set } : {}), ...(clear.length ? { clear } : {}) },
      });
  }
  return out;
}

/** The side a row takes: the person's pick, or where the row starts while they have touched nothing or a teammate's
 *  edit has since turned that side off. */
export function mergePickOf(row: MergeRow, picks: Readonly<Record<string, MergePick>>): MergePick {
  const pick = picks[row.field];
  if (pick === undefined) return row.initial;
  if (pick === 'from' && row.fromOff) return row.initial;
  if (pick === 'both' && (!row.list || row.bothOff)) return row.initial;
  return pick;
}

/** What the kept card takes from the picks: each row's value, a long text with its formatting. Rows left on `keep`
 *  write nothing. */
export function mergeKeepPatch(
  keep: Item,
  from: Item,
  rows: readonly MergeRow[],
  picks: Readonly<Record<string, MergePick>>,
): { set: ItemFields; clear: string[] } {
  const set: ItemFields = {};
  const clear: string[] = [];
  for (const row of rows) {
    const pick = mergePickOf(row, picks);
    if (pick === 'keep') continue;
    const value =
      pick === 'both'
        ? bothValues(row.kind, row.keep, row.from, keep.id)
        : row.kind === 'cards'
          ? trimLinks(from.fields[row.field], [keep.id, from.id])
          : from.fields[row.field];
    if (isEmpty(value)) clear.push(row.field);
    else set[row.field] = value!;
    if (row.kind === 'longtext' && pick === 'from') {
      const rich = richFieldOf(row.field);
      const runs = from.fields[rich];
      if (runs === undefined) clear.push(rich);
      else set[rich] = runs;
    }
  }
  return { set, clear };
}

/** The whole merge as one many-card write: the kept card's picked values, the merged-away card to the Trash (its
 *  status kept to restore), then every link moved. */
export function mergePatches(
  keep: Item,
  from: Item,
  plan: Pick<MergePlan, 'rows'>,
  picks: Readonly<Record<string, MergePick>>,
  types: readonly ItemTypeDef[],
  items: Iterable<Item>,
): ItemPatchOf[] {
  const own = mergeKeepPatch(keep, from, plan.rows, picks);
  const links = mergeLinkPatches(items, types, from.id, keep);
  const out: ItemPatchOf[] = [];
  // The kept card's own link to `from` comes off in the same patch as its picks.
  const selfLinks = links.find((l) => l.id === keep.id)?.patch;
  const set = { ...selfLinks?.set, ...own.set };
  const clear = [
    ...new Set([...(selfLinks?.clear ?? []), ...own.clear].filter((f) => !(f in own.set))),
  ];
  if (Object.keys(set).length || clear.length)
    out.push({
      id: keep.id,
      patch: { ...(Object.keys(set).length ? { set } : {}), ...(clear.length ? { clear } : {}) },
    });
  // The merged-away card goes second, so a write sent in parts carries it (and the merge) in its first.
  const status = from.fields['status'];
  out.push({
    id: from.id,
    patch: {
      set: {
        status: TRASH_STATUS,
        ...(typeof status === 'string' && status !== TRASH_STATUS
          ? { [TRASHED_FROM_FIELD]: status }
          : {}),
      },
    },
  });
  for (const l of links) if (l.id !== keep.id) out.push(l);
  return out;
}

// A card as a merge's history names it: its number and title as they were.
export type MergeCardName = { ref: string; title: string };
export const mergeCardName = (ref: string, item: Pick<Item, 'fields'>): MergeCardName => ({
  ref,
  title: cutText(itemTitle(item), 80),
});

// The merge a many-card write carries (`POST /items/patches` `merge`): which card stays and which goes.
export type ItemMerge = { keep: string; from: string };

/** A body's `merge`, or null when absent; 'invalid' when it does not read as two different card ids. */
export function readItemMerge(raw: unknown): ItemMerge | null | 'invalid' {
  if (raw === undefined) return null;
  if (!raw || typeof raw !== 'object') return 'invalid';
  const { keep, from } = raw as Record<string, unknown>;
  if (typeof keep !== 'string' || typeof from !== 'string' || !keep || !from || keep === from)
    return 'invalid';
  return { keep, from };
}
