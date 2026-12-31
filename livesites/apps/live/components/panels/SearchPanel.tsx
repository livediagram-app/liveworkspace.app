'use client';

import { editorPanelAsk } from '@liveworkspace/ask/editor-panel-ask';
import type { SearchAskDoor } from '@liveworkspace/ask/search-ask';
import {
  createSearchPanel,
  type PanelSearchInput,
  type SearchPanelProps as PanelProps,
} from '@liveworkspace/workbench/components/panels/SearchPanel';
import type { Tab } from '@livesites/design';
import { DesignIcon } from '@/components/primitives/explorer-icons';
import { buildSearchResults } from '@/lib/search';
import { track } from '@/lib/telemetry';

// The search panel (docs/specs/008-canvas/canvas-and-palette.md "Search panel"), shared by the editors and bound to
// this one's search, words and telemetry.
const Panel = createSearchPanel({
  buildResults: ({ items, teamItems, ...rest }: PanelSearchInput<Tab, never, never>) =>
    buildSearchResults({ ...rest, sites: items, teamSites: teamItems }),
  itemKind: 'site',
  ItemIcon: DesignIcon,
  words: {
    askNoun: 'Site',
    placeholder: {
      inItem: 'Search sites, folders, teams, tabs, elements, help…',
      outside: 'Search sites, folders, teams, help…',
    },
    searched: {
      inItem: 'sites, tabs, elements, help or blog articles',
      outside: 'sites, folders, help or blog articles',
    },
  },
  events: {
    opened: () => track('Search', 'Opened'),
    searched: () => track('Search', 'Searched'),
    helpOpened: (leaf) => track('UI', 'Opened', leaf),
    selected: (type) => track('Search', 'Selected', type),
  },
  ask: editorPanelAsk,
  overPage: false,
  heldInList: false,
});

type Shared = PanelProps<Tab, never, SearchAskDoor, never>;
type SearchPanelProps = Omit<
  Shared,
  'items' | 'teamItems' | 'onSelectItem' | 'own' | 'onSelectOwn'
> & {
  sites: Shared['items'];
  teamSites?: Shared['teamItems'];
  onSelectSite: Shared['onSelectItem'];
};

export function SearchPanel({ sites, teamSites, onSelectSite, ...rest }: SearchPanelProps) {
  return <Panel {...rest} items={sites} teamItems={teamSites} onSelectItem={onSelectSite} />;
}
