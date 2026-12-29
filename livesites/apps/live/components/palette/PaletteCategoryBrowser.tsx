'use client';

import { createContext, type ReactNode, useContext, useMemo, useRef, useState } from 'react';
import { NoMatches } from '@livesites/ui';
import { SearchInput } from '@liveworkspace/workbench/components/primitives/SearchInput';
import {
  ToolsBreadcrumb,
  ToolsCategoryGrid,
  type BrowserCategory,
} from '@liveworkspace/workbench/components/palette/palette-tools-nav';
import { track } from '@/lib/telemetry';
import { PaletteCategoryRail } from '@liveworkspace/workbench/components/palette/PaletteCategoryRail';
import type { NoMatchesElsewhere } from '@liveworkspace/workbench/components/palette/category-browser-types';

// The palette's drill-in browse pattern, once (docs/specs/008-canvas/canvas-and-palette.md "Sub-categories",
// docs/specs/010-palette/palette-category-browse.md).
//
// The tabs that hold a catalogue too big for one screen, Icons (183 glyphs)
// and its Stickers side, answer the same question the same way: a grid of
// category tiles, click one to see its contents, breadcrumb back, and a search
// box that cuts across every category at once. Tools grew that navigation
// first; Icons was still
// on a flat scrolling grid behind a filter dropdown, which hid the catalogue's
// shape behind a control you had to open to read.
//
// So the navigation lives here rather than once per tab. The tabs supply
// their catalogue and their tile rendering; nothing about a glyph, a tool
// tile or a brand mark leaks in.

// The group a browse opens on, when its host opened it from one: the Toolbar strip's group tiles for Icons and
// Stickers (docs/specs/007-editor/toolbar-layout.md "More"). Null opens the group grid. Read as the browse mounts,
// so a host shows another group by remounting it. `bare` shows the group's entries alone, without the search or the
// breadcrumb: the strip's group popover, where the strip itself is the way between groups.
export const BrowseStartGroup = createContext<{ id: string; bare: boolean } | null>(null);

// The group each browse last had open, by its root ("Icons", "Stickers"), for a host that unmounts the browse between
// visits (the Toolbar strip's popovers): going back to Icons reopens the group you left it on, rather than the grid.
// The host keeps it for the page load; no host means every visit starts on the grid. A query is not kept.
type BrowseMemory = {
  get: (root: string) => string | null;
  set: (root: string, group: string | null) => void;
};
export const BrowseMemoryContext = createContext<BrowseMemory | null>(null);

/** A browse memory for the page load. Stable across renders, so it never re-renders its consumers. */
export function useBrowseMemory(): BrowseMemory {
  const groups = useRef(new Map<string, string | null>());
  return useMemo(
    () => ({
      get: (root) => groups.current.get(root) ?? null,
      set: (root, group) => void groups.current.set(root, group),
    }),
    [],
  );
}

// How a browse lays itself out: the drill-in grid (a category tile per group, a breadcrumb back), or the two-pane
// rail (PaletteCategoryRail) the category bar's flyouts use, with every group in view down the side.
export const BrowseLayoutContext = createContext<'grid' | 'rail'>('grid');

type Props<T> = {
  // Breadcrumb root: the tab's own name, so "Icons › People" reads true.
  root: string;
  categories: BrowserCategory<T>[];
  // Cross-category search. Owned by the caller because a tool matches on its
  // caption and an icon on its keywords, and neither belongs here.
  search: (query: string) => T[];
  renderItems: (items: T[]) => ReactNode;
  query: string;
  onQueryChange: (query: string) => void;
  searchInput: {
    placeholder: string;
    ariaLabel: string;
    clearAriaLabel: string;
    clearDescription: string;
  };
  // Telemetry `type` tokens for the two interactions worth counting: which
  // categories people open, and whether they search instead (docs/specs/017-telemetry/telemetry.md).
  telemetry: { openedType: string; searchedType: string };
  // What the catalogue holds, plural and lowercase ("icons"), for its no-match empty state.
  things: string;
  // True while an async catalogue chunk is still in flight. Without it an
  // empty grid reads as "nothing matches" when it means "not here yet".
  loading?: boolean;
  loadingMessage?: string;
  // Content shown ABOVE the category grid, on the root screen only. For a
  // catalogue with a tile or two that belong to no group and are reached for
  // often enough that burying them in a category would cost more than the
  // tidiness is worth (the Collaborate tab's comment panel). Hidden while
  // drilled in or searching, where it would be answering a question nobody
  // asked.
  rootLeadIn?: ReactNode;
  // A control on its own row above the search box: the Icons category's side picker (IconsCategoryTab).
  searchAccessory?: ReactNode;
  // The labelled groups a search's hits come in, listed down the rail while a search is typed (the Icons category's
  // four sides; PaletteCategoryRail `matchGroups`).
  matchGroups?: (matches: T[]) => { id: string; label: string; count: number }[];
  // The open group on the rail, kept by the host (the Shapes gallery remembers its side on this device), and told of
  // each change. Absent, the browse keeps its own.
  openId?: string | null;
  onOpen?: (id: string) => void;
  // A gallery's pane, as tall as its tallest group (PaletteCategoryRail `gallery`): the Shapes gallery's.
  gallery?: boolean;
  // Where a search with no hits here finds some (the category bar's other galleries).
  elsewhere?: NoMatchesElsewhere | undefined;
};

export function PaletteCategoryBrowser<T>({
  root,
  categories,
  search,
  renderItems,
  query,
  onQueryChange,
  searchInput,
  telemetry,
  things,
  loading = false,
  loadingMessage = 'Loading…',
  rootLeadIn,
  searchAccessory,
  matchGroups,
  openId: hostOpenId,
  onOpen,
  gallery,
  elsewhere,
}: Props<T>) {
  // null = the category grid. Opening the tab starts there, so you see every
  // category at once rather than one arbitrary group's contents; a strip's group tile opens on its group.
  // A host's remembered group comes next (BrowseMemory).
  const startGroup = useContext(BrowseStartGroup);
  const memory = useContext(BrowseMemoryContext);
  const [ownOpenId, setOpenIdState] = useState<string | null>(
    startGroup?.id ?? memory?.get(root) ?? hostOpenId ?? null,
  );
  const setOpenId = (id: string | null) => {
    setOpenIdState(id);
    if (id !== null) onOpen?.(id);
    // A bare group popover is the strip's own way between groups, not a visit to remember.
    if (!startGroup?.bare) memory?.set(root, id);
  };
  const layout = useContext(BrowseLayoutContext);
  // The rail shows the host's group; the drill-in grid starts there and keeps its own, so its breadcrumb can go back
  // to the groups.
  const openId = layout === 'rail' && hostOpenId !== undefined ? hostOpenId : ownOpenId;
  // One 'Searched' event per mount, on the first keystroke: the same
  // engagement-signal pattern as the editor's Search panel.
  const searchedRef = useRef(false);
  const q = query.trim();
  const matches = q ? search(q) : null;
  // A browse of one group (a Shapes side) has nothing to pick between: it shows that group's entries straight away,
  // with no group grid and no breadcrumb back to one.
  const sole = categories.length === 1 ? categories[0]! : null;
  const openCategory = categories.find((c) => c.id === openId) ?? sole;
  if (startGroup?.bare && openCategory) return <>{renderItems(openCategory.items)}</>;
  const onSearch = (next: string) => {
    onQueryChange(next);
    if (!searchedRef.current && next.trim()) {
      searchedRef.current = true;
      track('UI', 'Searched', telemetry.searchedType);
    }
  };
  if (layout === 'rail')
    return (
      <PaletteCategoryRail
        categories={categories}
        openId={openId}
        onOpen={(id) => {
          if (id !== openId) track('UI', 'Opened', telemetry.openedType);
          setOpenId(id);
        }}
        renderItems={renderItems}
        query={query}
        onQueryChange={onSearch}
        matches={matches}
        search={searchInput}
        things={things}
        loading={loading}
        loadingMessage={loadingMessage}
        searchAccessory={searchAccessory}
        matchGroups={matchGroups}
        gallery={gallery}
        elsewhere={elsewhere}
      />
    );
  return (
    <div className="flex flex-col">
      <div className="mb-2 flex flex-col gap-2">
        {/* The switch on a row of its own across the top, the search the full width under it (Work Tracker 1980). */}
        {searchAccessory}
        <SearchInput
          value={query}
          onChange={onSearch}
          placeholder={searchInput.placeholder}
          ariaLabel={searchInput.ariaLabel}
          clearAriaLabel={searchInput.clearAriaLabel}
          clearDescription={searchInput.clearDescription}
        />
      </div>
      {loading ? (
        <p className="px-1 py-2 text-center text-[11px] text-slate-500 dark:text-slate-400">
          {loadingMessage}
        </p>
      ) : matches ? (
        // Searching cuts across categories, so it replaces the whole
        // navigation with one flat grid of hits: a breadcrumb would be lying
        // about where the results came from.
        matches.length > 0 ? (
          renderItems(matches)
        ) : (
          <NoMatches things={things} query={query} onClear={() => onQueryChange('')} />
        )
      ) : openCategory ? (
        <>
          {sole ? null : (
            <ToolsBreadcrumb
              root={root}
              label={openCategory.label}
              onBack={() => setOpenId(null)}
            />
          )}
          {renderItems(openCategory.items)}
        </>
      ) : (
        <>
          {rootLeadIn}
          <ToolsCategoryGrid
            categories={categories}
            onOpen={(id) => {
              track('UI', 'Opened', telemetry.openedType);
              setOpenId(id);
            }}
          />
        </>
      )}
    </div>
  );
}
