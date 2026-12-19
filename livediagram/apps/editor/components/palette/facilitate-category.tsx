'use client';

import { useState, type ReactNode } from 'react';
import type { PendingDraw } from '@/lib/draw-mode';
import { BehaviourTabIcon } from '@livediagram/ui';
import { PaletteCategoryBrowser } from './PaletteCategoryBrowser';
import { tileHandler, visibleTiles, type PaletteTileActions } from './PaletteTileGrid';
import { rankTiles } from './palette-tile-search';
import { CardList } from '@liveworkspace/workbench/components/palette/category-flyout-items';
import { flyoutKit } from './category-flyout-kit';
import { flyoutTagline } from './category-flyout-groups';
import type { PaletteTileDef } from './palette-tile-defs';
import type { BarCategory } from './CategoryBar';

// Facilitate, on the category bar (docs/specs/007-editor/toolbar-layout.md "The category bar", Work Tracker 1987):
// Workshop's six Collaborate categories as one bar category, everything a facilitator reaches for while running the
// room, browsed the way Icons is: the groups down a rail, and a search across all of them. Polls & Votes comes first:
// putting a question to the room is the main act. Six buttons for one job crowded the bar; the groups stay what they
// were, one level down. Facilitate reopens on the group it was left on (BrowseMemory, keyed "Facilitate"; kept for the
// page load only, so no saved state carries the old name, Session).

export const FACILITATE_CATEGORY_ID = 'facilitate';

// What Facilitate holds, for its no-match line and its rail's name ("facilitation tools groups").
export const FACILITATE_THINGS = 'facilitation tools';

// The categories Facilitate gathers, in its rail's order.
export const FACILITATE_GROUP_IDS: readonly string[] = [
  'collab-ask',
  'collab-tools',
  'collab-record',
  'collab-react',
  'collab-mode',
  'collab-navigate',
];

/** The bar's categories with the Collaborate ones gathered into Facilitate, where the first of them stood, in
 *  Facilitate's order. A mode without them is returned as it is. */
export function withFacilitateCategory(
  categories: readonly BarCategory[],
  body: (groups: readonly BarCategory[]) => ReactNode,
): BarCategory[] {
  const groups = FACILITATE_GROUP_IDS.flatMap((id) => categories.filter((c) => c.id === id));
  if (groups.length === 0) return [...categories];
  const first = categories.find((c) => FACILITATE_GROUP_IDS.includes(c.id));
  const out: BarCategory[] = [];
  for (const c of categories) {
    if (!FACILITATE_GROUP_IDS.includes(c.id)) out.push(c);
    else if (c === first)
      out.push({
        id: FACILITATE_CATEGORY_ID,
        label: 'Facilitate',
        description:
          'Run the room: polls and votes, timers, records, reactions, selection modes and moving around.',
        icon: <BehaviourTabIcon />,
        group: c.group,
        tiles: null,
        content: body(groups),
      });
  }
  return out;
}

/** Facilitate's flyout body: the groups to browse, and a search across every one of their tiles. */
export function FacilitateBrowse({
  groups,
  actions,
  pendingDraw,
}: {
  groups: readonly BarCategory[];
  actions: PaletteTileActions;
  pendingDraw: PendingDraw | null;
}) {
  const [query, setQuery] = useState('');
  const browse = groups.map((g) => ({
    id: g.id,
    label: g.label,
    icon: g.icon,
    description: flyoutTagline(g.id, g.description),
    items: visibleTiles([...(g.tiles ?? [])], actions.hasImage),
  }));
  const all = browse.flatMap((g) => g.items);
  const renderItems = (items: PaletteTileDef[]) => (
    <CardList
      tiles={items}
      columns={1}
      kit={flyoutKit('workshop')}
      actions={actions}
      pendingDraw={pendingDraw}
      onPress={(def) => tileHandler(def, actions, pendingDraw)()}
      onHover={() => {}}
    />
  );
  return (
    <PaletteCategoryBrowser
      root="Facilitate"
      categories={browse}
      search={(q) => rankTiles(q, all)}
      renderItems={renderItems}
      query={query}
      onQueryChange={setQuery}
      searchInput={{
        placeholder: 'Search Facilitate',
        ariaLabel: 'Search Facilitate',
        clearAriaLabel: 'Clear search',
        clearDescription: 'Show the groups again.',
      }}
      // The same tokens as before the rename (Session, then Facilitate), so the dashboards read on.
      telemetry={{ openedType: 'BehaviourGroup', searchedType: 'BehaviourSearch' }}
      things={FACILITATE_THINGS}
    />
  );
}
