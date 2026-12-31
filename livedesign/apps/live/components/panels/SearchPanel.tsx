'use client';

import { editorPanelAsk } from '@liveworkspace/ask/editor-panel-ask';
import type { SearchAskDoor } from '@liveworkspace/ask/search-ask';
import {
  createSearchPanel,
  type PanelSearchInput,
  type SearchPanelProps as PanelProps,
} from '@liveworkspace/workbench/components/panels/SearchPanel';
import type { Tab } from '@livedesign/design';
import { DesignIcon } from '@/components/primitives/explorer-icons';
import { buildSearchResults, type PaletteAdd } from '@/lib/search';
import { track } from '@/lib/telemetry';

// The search panel (docs/specs/008-canvas/canvas-and-palette.md "Search panel"), shared by the editors and bound to
// this one's search, words and telemetry.
const Panel = createSearchPanel({
  buildResults: ({ items, teamItems, ...rest }: PanelSearchInput<Tab, PaletteAdd, never>) =>
    buildSearchResults({ ...rest, designs: items, teamDesigns: teamItems }),
  itemKind: 'design',
  ItemIcon: DesignIcon,
  words: {
    askNoun: 'Design',
    placeholder: {
      inItem: 'Search designs, folders, teams, tabs, elements, help...',
      outside: 'Search designs, folders, teams, help...',
    },
    searched: {
      inItem: 'designs, tabs, elements, help or blog articles',
      outside: 'designs, folders, help or blog articles',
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

type Shared = PanelProps<Tab, PaletteAdd, SearchAskDoor, never>;
type SearchPanelProps = Omit<
  Shared,
  'items' | 'teamItems' | 'onSelectItem' | 'own' | 'onSelectOwn'
> & {
  designs: Shared['items'];
  teamDesigns?: Shared['teamItems'];
  onSelectDesign: Shared['onSelectItem'];
};

export function SearchPanel({ designs, teamDesigns, onSelectDesign, ...rest }: SearchPanelProps) {
  return <Panel {...rest} items={designs} teamItems={teamDesigns} onSelectItem={onSelectDesign} />;
}
