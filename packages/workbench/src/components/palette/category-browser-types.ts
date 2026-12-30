import type { ReactNode } from 'react';
import type { ToolsCategory } from './palette-tools-nav';

// The drill-in browse every catalogue tab of the palette uses (docs/specs/010-palette/palette-category-browse.md),
// as the shared tabs see it. Each editor keeps its own `PaletteCategoryBrowser` (it sends the editor's telemetry
// and lays out its own rail) and hands it to the tabs it binds, so these are the props the tabs pass it.

/** One group of the browse: a category tile and the items it opens to. */
export type BrowserCategory<T> = ToolsCategory & { items: T[] };

export type CategoryBrowserProps<T> = {
  root: string;
  categories: BrowserCategory<T>[];
  search: (query: string) => T[];
  // `sizing`: drawn unseen to size a gallery's pane (PaletteCategoryRail).
  renderItems: (items: T[], sizing?: boolean) => ReactNode;
  query: string;
  onQueryChange: (query: string) => void;
  searchInput: {
    placeholder: string;
    ariaLabel: string;
    clearAriaLabel: string;
    clearDescription: string;
  };
  telemetry: { openedType: string; searchedType: string };
  things: string;
  loading?: boolean;
  loadingMessage?: string;
  // A control on its own row above the search box, the full width: the Icons category's side picker (IconsCategoryTab).
  searchAccessory?: ReactNode;
  // A row at the bottom of the items side (the rail's right pane, or under the drill-in browse's items): the Icons
  // category's Drop as Shape switch (IconsCategoryTab). The gallery above it is unchanged.
  itemsFooter?: ReactNode;
  // The labelled groups a search's hits come in (the Icons category's four sides), which the rail lists while a search
  // is typed, each a jump to its group (PaletteCategoryRail `matchGroups`).
  matchGroups?: (matches: T[]) => { id: string; label: string; count: number }[];
  // The open group, for a host that keeps it itself (the Diagrams gallery remembers it on this device); absent, the
  // browse keeps its own. `onOpen` hears every change of group.
  openId?: string | null;
  onOpen?: (id: string) => void;
  // A preview gallery's pane (PaletteCategoryRail `gallery`), for entries bigger than a glyph: the Diagrams gallery's
  // cards. It hugs its tallest group, up to the room its flyout has.
  gallery?: boolean;
  // A search with no hits here that has some somewhere the host knows (livesites's other galleries): its line and its
  // way there, in place of the bare no-match state. Absent, or null for these words, the no-match state is as ever.
  elsewhere?: NoMatchesElsewhere | undefined;
};

/** Where a search with no hits here does find some: the no-match state's line and its one way forward. */
export type NoMatchesElsewhere = (
  query: string,
) => { hint: string; go: { label: string; onClick: () => void } } | null;

/** The editor's browse component, generic over what its groups hold. */
export type CategoryBrowser = <T>(props: CategoryBrowserProps<T>) => ReactNode;

/** The props the shared tabs pass the editor's palette `IconButton`. */
export type PaletteIconButtonProps = {
  label: string;
  description: string;
  onClick: () => void;
  children: ReactNode;
  hint?: 'tooltip' | 'hover-card';
  hideCaption?: boolean;
  caption?: string;
  noTint?: boolean;
  draggable?: boolean;
  onDragStart?: (e: React.DragEvent) => void;
};
