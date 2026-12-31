'use client';

import { editorPanelAsk } from '@liveworkspace/ask/editor-panel-ask';
import type { SearchAskDoor } from '@liveworkspace/ask/search-ask';
import {
  createSearchPanel,
  type PanelSearchInput,
  type SearchPanelProps as PanelProps,
} from '@liveworkspace/workbench/components/panels/SearchPanel';
import type { Tab } from '@liveknowledge/document';
import { DocumentIcon } from '@/components/primitives/explorer-icons';
import { buildSearchResults, type PaletteAdd } from '@/lib/search';
import { track } from '@/lib/telemetry';

// The search panel (docs/specs/008-canvas/canvas-and-palette.md "Search panel"), shared by the editors and bound to
// this one's search, words and telemetry.
const Panel = createSearchPanel({
  buildResults: ({ items, teamItems, ...rest }: PanelSearchInput<Tab, PaletteAdd, never>) =>
    buildSearchResults({ ...rest, documents: items, teamDocuments: teamItems }),
  itemKind: 'document',
  ItemIcon: DocumentIcon,
  words: {
    askNoun: 'Knowledgebase',
    placeholder: {
      inItem: 'Search this knowledgebase, then everything else...',
      outside: 'Search knowledgebases, folders, teams, help...',
    },
    searched: {
      inItem: 'knowledgebases, pages, elements, help or blog articles',
      outside: 'knowledgebases, folders, help or blog articles',
    },
  },
  events: {
    opened: () => track('Search', 'Opened'),
    searched: () => track('Search', 'Searched'),
    helpOpened: (leaf) => track('UI', 'Opened', leaf),
    selected: (type) => track('Search', 'Selected', type),
    leadSelected: () => track('Search', 'Selected', 'KnowledgePage'),
  },
  ask: editorPanelAsk,
  overPage: true,
  heldInList: true,
});

type Shared = PanelProps<Tab, PaletteAdd, SearchAskDoor, never>;
type SearchPanelProps = Omit<
  Shared,
  'items' | 'teamItems' | 'onSelectItem' | 'own' | 'onSelectOwn'
> & {
  documents: Shared['items'];
  teamDocuments?: Shared['teamItems'];
  onSelectDocument: Shared['onSelectItem'];
};

export function SearchPanel({
  documents,
  teamDocuments,
  onSelectDocument,
  ...rest
}: SearchPanelProps) {
  return (
    <Panel {...rest} items={documents} teamItems={teamDocuments} onSelectItem={onSelectDocument} />
  );
}
