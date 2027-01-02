// A space's Dashboard layout (liveworkspace/docs/specs/004-index/one-explorer.md "One set of widgets", owner
// 2026-12-12): the widgets in its three columns, top to bottom, as the person arranged their own view of My Work or a
// team. The set is one with Home's: the space's own cards, and a folder's or knowledgebase's widget added from Add
// Widget. Pure, so Edit Layout's moves are tested without a page.

import { addedWidgetOf } from '@liveworkspace/index-client';

/** A space Dashboard's own cards. */
export const SPACE_CARDS = [
  'changed',
  'links',
  'images',
  'storage',
  'people',
  'trash',
  'activity',
  // Live Now, as on Home: off by default, from Add Widget (owner, 2026-12-13).
  'live',
  // Added on 2026-12-13, each from Add Widget: what waits on the reader, their cards due this week, the calls on
  // the space's work, their pins and most used here, new form responses and what its rules told them.
  'waiting',
  'due',
  'calls',
  'pinned',
  'forms',
  'automations',
  'used',
  // A Free space's Upgrade to Pro: on by default, removable with its own X (owner, 2027-01-01) or in Edit Layout, and
  // back from Add Widget (owner, 2026-12-12).
  'pro',
] as const;
export type SpaceCardId = (typeof SPACE_CARDS)[number];
export const isSpaceCard = (id: string): id is SpaceCardId =>
  (SPACE_CARDS as readonly string[]).includes(id);

export type SpaceColumns = [string[], string[], string[]];

/** The most of each added kind a space's layout holds, as on Home. */
const ADDED_MAX = { folder: 4, knowledge: 4 } as const;

/** What each space shows before the person arranges it: the Dashboard as it always was. A team's Activity sits under
 *  Image Storage, or under its Trash when the space keeps no images, so no gap opens. A team's opens its right column
 *  with Live Now (owner, 2026-12-13). */
export function defaultSpaceColumns(team: boolean, images: boolean): SpaceColumns {
  if (!team)
    return [
      ['changed', 'links'],
      ['images', 'storage'],
      ['pro', 'trash', 'activity'],
    ];
  return images
    ? [
        ['changed', 'links'],
        ['images', 'storage', 'activity'],
        ['live', 'pro', 'people', 'trash'],
      ]
    : [
        ['changed', 'links'],
        ['images', 'storage'],
        ['live', 'pro', 'people', 'trash', 'activity'],
      ];
}

/** Whether `id` is a widget a space's Dashboard can hold: one of its cards, or a folder's or knowledgebase's. */
export function isSpaceWidget(id: string): boolean {
  if (isSpaceCard(id)) return true;
  const added = addedWidgetOf(id);
  return added?.kind === 'folder' || added?.kind === 'knowledge';
}

/** A stored layout made whole for this space: unknown ids, repeats and added widgets past their limit dropped. Cards
 *  the person removed stay removed; nothing is put back. */
export function normaliseSpaceColumns(columns: readonly (readonly string[])[]): SpaceColumns {
  const seen = new Set<string>();
  const counts = { folder: 0, knowledge: 0 };
  const out: SpaceColumns = [[], [], []];
  for (let c = 0; c < 3; c++)
    for (const id of columns[c] ?? []) {
      if (seen.has(id) || !isSpaceWidget(id)) continue;
      const added = addedWidgetOf(id);
      if (added && (added.kind === 'folder' || added.kind === 'knowledge')) {
        if (counts[added.kind] >= ADDED_MAX[added.kind]) continue;
        counts[added.kind] += 1;
      }
      seen.add(id);
      out[c]!.push(id);
    }
  return out;
}

export const sameColumns = (a: SpaceColumns, b: SpaceColumns) =>
  a.every((col, i) => col.join('\n') === b[i]!.join('\n'));

/** The default, or the default with only Upgrade to Pro gone: no other widget was moved, so a phone keeps its stack. */
export const isDefaultButPro = (columns: SpaceColumns, fallback: SpaceColumns) =>
  sameColumns(columns, fallback) || sameColumns(columns, removeIn(fallback, 'pro'));

export type SpacePlace = { column: number; index: number; size: number };

export function placeIn(columns: SpaceColumns, id: string): SpacePlace | null {
  for (let c = 0; c < 3; c++) {
    const index = columns[c]!.indexOf(id);
    if (index >= 0) return { column: c, index, size: columns[c]!.length };
  }
  return null;
}

const copy = (columns: SpaceColumns): SpaceColumns => [
  [...columns[0]],
  [...columns[1]],
  [...columns[2]],
];

/** One place up or down its column. */
export function stepIn(columns: SpaceColumns, id: string, by: -1 | 1): SpaceColumns {
  const at = placeIn(columns, id);
  if (!at) return columns;
  const to = at.index + by;
  if (to < 0 || to >= at.size) return columns;
  const next = copy(columns);
  const col = next[at.column]!;
  [col[at.index], col[to]] = [col[to]!, col[at.index]!];
  return next;
}

/** To the top of the column `by` to its left or right (wrapping), so three columns are reached with one button. */
export function crossIn(columns: SpaceColumns, id: string, by: -1 | 1): SpaceColumns {
  const at = placeIn(columns, id);
  if (!at) return columns;
  const next = copy(columns);
  next[at.column]!.splice(at.index, 1);
  const to = (at.column + by + 3) % 3;
  next[to]!.unshift(id);
  return next;
}

/** Moved to `index` in `column` (a drag's drop place), counting the column without it. */
export function moveIn(
  columns: SpaceColumns,
  id: string,
  column: number,
  index: number,
): SpaceColumns {
  const at = placeIn(columns, id);
  if (!at || column < 0 || column > 2) return columns;
  const next = copy(columns);
  next[at.column]!.splice(at.index, 1);
  const col = next[column]!;
  col.splice(Math.max(0, Math.min(index, col.length)), 0, id);
  return sameColumns(next, columns) ? columns : next;
}

export function removeIn(columns: SpaceColumns, id: string): SpaceColumns {
  return columns.map((col) => col.filter((w) => w !== id)) as SpaceColumns;
}

/** Added to the top of the last column (where Add Widget says it lands), or put in `replace`'s place. */
export function addIn(
  columns: SpaceColumns,
  id: string,
  replace: string | null = null,
): SpaceColumns {
  if (placeIn(columns, id)) return columns;
  const next = copy(columns);
  const at = replace ? placeIn(next, replace) : null;
  if (at) next[at.column]![at.index] = id;
  else next[2].unshift(id);
  return next;
}

/** Each column's name, as Edit Layout's bar says where a widget sits. */
export const COLUMN_NAMES = ['Left column', 'Middle column', 'Right column'] as const;
