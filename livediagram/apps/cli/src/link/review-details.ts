// What changed on a tab that its before and after pictures don't show, in words
// (docs/specs/027-repositories/blueprints/link-review.md "Details"): a note, a link, a lock, a setting of the tab, the
// stacking order, a shape on a hidden layer. Whether something shows is asked of the renderer that draws the pictures,
// by drawing it both ways. Pure.

import {
  canonicalJson,
  contentBounds,
  DEFAULT_LAYER_ID,
  elementKindLabel,
  visibleLayerElements,
  type Element,
  type Tab,
} from '@livediagram/document';
import { commentText } from '@livediagram/repository-link';
import { REVIEW_NAME_CHARS, REVIEW_ORDER_MAX } from './constants';
import type { TabReview } from './review-diff';
import {
  ELEMENT_FIELD_WORDS,
  TAB_FIELD_WORDS,
  TAB_SYNC_FIELDS,
  type FieldWords,
  type NameLookup,
} from './review-field-names';
import { drawnSvg } from './review-picture';
import { changeText, shortWords } from './review-words';

type Fields = Readonly<Record<string, unknown>>;
type Names = readonly [NameLookup, NameLookup];
type Change = { name: string | null; keys: string[] };

const OTHER = 'other details';

const keyOf = (fields: Fields, key: string) =>
  Object.hasOwn(fields, key) ? canonicalJson(fields[key]) : undefined;

const wordsOf = (table: object, key: string): FieldWords | null =>
  Object.hasOwn(table, key) ? (table as Record<string, FieldWords | null>)[key]! : null;

// The fields that differ, those with one plain name together; one without a name is tried on its own.
function changedFields(was: Fields, now: Fields, table: object, left: ReadonlySet<string>) {
  const changes = new Map<string, Change>();
  for (const key of new Set([...Object.keys(was), ...Object.keys(now)])) {
    if (left.has(key) || keyOf(was, key) === keyOf(now, key)) continue;
    const name = wordsOf(table, key)?.name ?? null;
    const id = name ?? `\0${key}`;
    const change = changes.get(id) ?? { name, keys: [] };
    change.keys.push(key);
    changes.set(id, change);
  }
  return [...changes.values()];
}

// `fields` with `keys` as `other` has them.
function withFields<T extends Fields>(fields: T, other: Fields, keys: readonly string[]): T {
  const next: Record<string, unknown> = { ...fields };
  for (const key of keys) {
    if (Object.hasOwn(other, key)) next[key] = other[key];
    else delete next[key];
  }
  return next as T;
}

// Whether the picture tells two sides of a change apart, each side drawn with the other's `keys`: both ways round, since
// either side's other fields may hide it.
function showsBetween<T extends Fields>(was: T, now: T, draw: (fields: T) => string) {
  const drawn = new Map<T, string>();
  const once = (fields: T) => {
    const svg = drawn.get(fields) ?? draw(fields);
    drawn.set(fields, svg);
    return svg;
  };
  return ({ keys }: Change): boolean =>
    once(now) !== draw(withFields(now, was, keys)) ||
    once(was) !== draw(withFields(was, now, keys));
}

const absent = (value: unknown) => value === undefined || value === null || value === '';
const oneSided = (was: unknown, now: unknown) =>
  absent(was) === absent(now) ? null : absent(was) ? 'added' : 'removed';

// A switch's words, or null for a field that is none. One left out may be on or off by default, so `false` taken away is
// only a change.
function switchWords(was: unknown, now: unknown): string | null {
  if (typeof now === 'boolean') return `turned ${now ? 'on' : 'off'}`;
  if (typeof was === 'boolean') return was ? 'turned off' : 'changed';
  return null;
}

function changeWords(
  { name, keys }: Change,
  was: Fields,
  now: Fields,
  table: object,
  [oldNames, newNames]: Names,
): string {
  if (name === null) return `${OTHER} changed`;
  // Of fields that are one change, the one with words to quote speaks (a note before its formatting).
  const sides = keys.map((key) => {
    const words = wordsOf(table, key)?.words;
    return {
      key,
      before: quoted(was[key], words, oldNames),
      after: quoted(now[key], words, newNames),
    };
  });
  const { key, before, after } = sides.find((s) => s.before !== s.after) ?? sides[0]!;
  const flipped = switchWords(was[key], now[key]);
  return flipped
    ? `${name} ${flipped}`
    : changeText(name, before, after, oneSided(was[key], now[key]));
}

// Each change's words, "other details" said once.
const wordsOfAll = (
  changes: readonly Change[],
  was: Fields,
  now: Fields,
  table: object,
  names: Names,
) => [...new Set(changes.map((change) => changeWords(change, was, now, table, names)))];

function quoted(value: unknown, words: FieldWords['words'], names: NameLookup): string | null {
  if (words) return words(value, names);
  if (typeof value === 'string' || typeof value === 'number') return String(value);
  if (Array.isArray(value) && value.every((v) => typeof v === 'string')) return value.join(', ');
  return null;
}

const labelOf = (el: Element): string => {
  const label: unknown = Reflect.get(el, 'label');
  return typeof label === 'string' ? shortWords(label, REVIEW_NAME_CHARS) : '';
};

// An element by its words, else its kind; an arrow with no words also by what it joins.
function nameOf(el: Element, byId: ById): string {
  const label = labelOf(el);
  if (label) return label;
  const kind = elementKindLabel(el);
  if (el.type !== 'arrow') return kind;
  const [from, to] = [el.from, el.to].map((end) => {
    const at = end.kind === 'pinned' ? byId.get(end.elementId) : undefined;
    return at && (labelOf(at) || elementKindLabel(at));
  });
  return from && to ? `${kind} from ${from} to ${to}` : kind;
}

type ById = ReadonlyMap<string, Element>;
const idsOf = (tab: Tab): ById => new Map(tab.elements.map((el) => [el.id, el]));

function lookupOf(tab: Tab, tabNames: ReadonlyMap<string, string>): NameLookup {
  const byId = idsOf(tab);
  return {
    element: (id) => {
      const el = byId.get(id);
      return el ? nameOf(el, byId) : null;
    },
    tab: (id) => tabNames.get(id) ?? null,
    layer: (id) => tab.layers?.find((layer) => layer.id === id)?.name ?? null,
  };
}

// The elements an arrow's ends reach, and the ends of those that are arrows; none of `els` themselves.
function endsOf(els: readonly Element[], byId: ById): Element[] {
  const reached = new Map(els.map((el) => [el.id, el]));
  const queue = [...els];
  for (const el of queue) {
    if (el.type !== 'arrow') continue;
    for (const end of [el.from, el.to]) {
      const id = end.kind === 'pinned' ? end.elementId : end.kind === 'on-arrow' ? end.arrowId : '';
      const at = byId.get(id);
      if (!at || reached.has(id)) continue;
      reached.set(id, at);
      queue.push(at);
    }
  }
  return queue.slice(els.length);
}

// The elements at both commits from the first that changed places to the last, as head has them, in each commit's order;
// null when none did.
function movedOrder(was: ById, now: ById): { was: Element[]; now: Element[] } | null {
  const before = [...was.keys()].flatMap((id) => now.get(id) ?? []);
  const after = [...now.values()].filter((el) => was.has(el.id));
  const start = after.findIndex((el, i) => el !== before[i]);
  if (start < 0) return null;
  const end = after.findLastIndex((el, i) => el !== before[i]) + 1;
  return { was: before.slice(start, end), now: after.slice(start, end) };
}

// Whether two elements of one layer that swapped places overlap, so the picture shows which is in front.
function orderShows(moved: { was: Element[]; now: Element[] }, tab: Tab): boolean {
  if (moved.now.length > REVIEW_ORDER_MAX) return false;
  const place = new Map(moved.was.map((el, i) => [el, i]));
  const drawn = new Set(visibleLayerElements(tab.elements, tab.layers));
  const boxes = moved.now
    .filter((el) => drawn.has(el))
    .map((el) => ({
      place: place.get(el)!,
      layer: el.layerId ?? DEFAULT_LAYER_ID,
      ...contentBounds([el], undefined, tab.elements),
    }));
  return boxes.some((b, i) =>
    boxes.slice(0, i).some((a) => {
      const across = a.x < b.x + b.w && b.x < a.x + a.w;
      const down = a.y < b.y + b.h && b.y < a.y + a.h;
      return a.place > b.place && a.layer === b.layer && across && down;
    }),
  );
}

export type DetailsInput = {
  // Whether the two pictures look the same: then every change is one they don't show.
  same: boolean;
  // The image ids with bytes to draw.
  images: ReadonlySet<string>;
  // Each commit's tab names by id, for a link to one.
  tabNames: { before: ReadonlyMap<string, string>; after: ReadonlyMap<string, string> };
};

const NOT_SETTINGS: ReadonlySet<string> = new Set([...TAB_SYNC_FIELDS, 'id', 'elements']);

// One Markdown line a change, the tab's own first; none for a tab only one commit has.
export function undrawnChanges(review: TabReview, input: DetailsInput): string[] {
  const { before, after } = review;
  if (!before || !after) return [];
  const { same } = input;
  const names: Names = [
    lookupOf(before, input.tabNames.before),
    lookupOf(after, input.tabNames.after),
  ];
  // An image's bytes never change, so its id stands for them.
  const hrefs = new Map([...input.images].map((id) => [id, `image:${id}`]));
  // A layer with nothing on it leaves only an empty line in the drawing.
  const drawn = (tab: Tab) => drawnSvg(tab, hrefs).replace(/\n+/g, '\n');
  const unseen = <T extends Fields>(
    was: T,
    now: T,
    changes: Change[],
    draw: (fields: T) => string,
  ) => {
    const shows = showsBetween(was, now, draw);
    return same ? changes : changes.filter((change) => !shows(change));
  };

  const settings = unseen<Tab>(
    { ...before, elements: after.elements },
    after,
    changedFields(before, after, TAB_FIELD_WORDS, NOT_SETTINGS),
    drawn,
  );
  const lines = wordsOfAll(settings, before, after, TAB_FIELD_WORDS, names).map((t) => `Tab ${t}`);

  const [was, now] = [idsOf(before), idsOf(after)];
  const moved = movedOrder(was, now);
  if (moved && (same || !orderShows(moved, after))) lines.push('Stacking order changed');

  // An added or removed element has its outline in the picture, unless it is on a hidden layer.
  const whole = (tab: Tab, byId: ById, word: string) => {
    const shown = new Set(visibleLayerElements(tab.elements, tab.layers).map((el) => el.id));
    return (el: Element) => {
      const hidden = !shown.has(el.id);
      if (!same && !hidden) return;
      lines.push(
        `**${commentText(nameOf(el, byId))}** ${word}${hidden ? ' on a hidden layer' : ''}`,
      );
    };
  };
  const added = whole(after, now, 'added');
  const removed = whole(before, was, 'removed');
  for (const el of now.values()) {
    const old = was.get(el.id);
    if (!old) {
      added(el);
      continue;
    }
    // Fields of two kinds of element don't mix in one drawing, so a new kind is tried whole.
    const fields =
      old.type === el.type
        ? changedFields(old, el, ELEMENT_FIELD_WORDS, new Set())
        : [{ name: 'kind', keys: [...new Set(['type', ...Object.keys(old), ...Object.keys(el)])] }];
    if (fields.length === 0) continue;
    const ends = endsOf([old, el], now);
    const draw = (one: Element) => drawn({ ...after, elements: [...ends, one] });
    for (const text of wordsOfAll(
      unseen<Element>(old, el, fields, draw),
      old,
      el,
      ELEMENT_FIELD_WORDS,
      names,
    ))
      lines.push(`**${commentText(nameOf(el, now))}**, ${text}`);
  }
  for (const [id, el] of was) if (!now.has(id)) removed(el);
  return same && lines.length === 0 ? ['Other details changed'] : lines;
}
