'use client';

// The shared search, over this person's own records and every file the account can open. It never offers to ask AI.
import type { PersonDTO } from '@livepeople/api-schema';
import { explorerPath, teamFilesView } from '@liveworkspace/explorer';
import {
  lucideMessageSquare,
  lucideMessagesSquare,
  lucideTrendingUp,
  lucideUser,
  lucideUsers,
} from '@liveworkspace/icons/lucide';
import { APP_KINDS } from '@liveworkspace/index-client';
import { lucideGlyph } from '@liveworkspace/ui';
import {
  createSearchPanel,
  type PanelAskState,
  type PanelSearchInput,
} from '@liveworkspace/workbench/components/panels/SearchPanel';
import { assignAppLocation } from '@liveworkspace/workbench/lib/app-location';
import { buildEditorSearchResults } from '@liveworkspace/workbench/lib/editor-search/build-search-results';
import { indexClient } from '@liveworkspace/workbench/lib/index-client';
import type { EditorSearchItem } from '@liveworkspace/workbench/lib/editor-search/types';
import { itemHref, useTokenTeams } from '@/lib/explorer-host';
import { HELP_SEARCH_ITEMS } from '@/lib/help-search';
import { findRecords, type FoundRecord } from '@/lib/person/find';
import { track } from '@/lib/telemetry';
import { usePersonPage, type Over } from '../person/context';

const LIBRARY = { kind: 'person', key: 'people', label: 'People', untitled: 'Untitled' } as const;

type Found = FoundRecord | EditorSearchItem<'person', never, never>;
type Group = { key: string; label: string; items: readonly Found[] };

// What is written about someone is never given to an AI, so the panel's Ask is not there at all.
const NO_ASK: PanelAskState = {
  on: false,
  mode: 'search',
  rowLit: false,
  announcement: '',
  keyDown: () => false,
  field: ({ label, placeholder, controls, expanded, activeDescendant }) => ({
    role: 'combobox',
    'aria-label': label,
    placeholder,
    'aria-controls': controls,
    'aria-expanded': expanded,
    'aria-activedescendant': activeDescendant,
    'aria-autocomplete': 'list',
  }),
};

const Panel = createSearchPanel({
  buildResults: ({
    items,
    teamItems,
    own,
    ...rest
  }: PanelSearchInput<never, never, PersonDTO>): readonly Group[] => {
    const records = own ? findRecords(own, rest.query) : [];
    return [
      ...(records.length ? [{ key: 'records', label: 'This Person', items: records }] : []),
      ...buildEditorSearchResults(
        { ...rest, library: items, teamLibrary: teamItems },
        { library: LIBRARY, tableCells: false },
      ),
    ];
  },
  itemKind: 'person',
  ItemIcon: lucideGlyph(lucideUser, 14),
  ownIcons: {
    catchup: lucideMessagesSquare,
    performance: lucideTrendingUp,
    meeting: lucideUsers,
    comment: lucideMessageSquare,
  },
  rowTrail: (item) =>
    'when' in item ? (
      <span className="shrink-0 text-xs text-slate-500 dark:text-slate-400">{item.when}</span>
    ) : null,
  words: {
    askNoun: 'Person',
    placeholder: {
      inItem: 'Search records, people, files, help…',
      outside: 'Search people, files, help…',
    },
    searched: { inItem: 'records, people or help', outside: 'people or help' },
  },
  events: {
    opened: () => track('Search', 'Opened'),
    searched: () => track('Search', 'Searched'),
    helpOpened: (leaf) => track('UI', 'Opened', leaf),
    selected: (type) => track('Search', 'Selected', type),
  },
  ask: {
    useAsk: () => NO_ASK,
    Lead: ({ icon }) => icon,
    Row: () => null,
    Toggle: () => null,
    Body: () => null,
  },
  overPage: false,
  heldInList: false,
});

const go = (href: string) => assignAppLocation(href);
const inExplorer = (view: Parameters<typeof explorerPath>[0]) =>
  go(`${window.location.origin}${explorerPath(view)}`);

export type Command = { id: string; name: string; keywords: string; run: () => void };

export function SearchPanel({
  commands,
  onClose,
}: {
  commands: readonly Command[];
  onClose: () => void;
}) {
  const { person, as, open } = usePersonPage();
  const teams = useTokenTeams(as.who.id !== '');
  return (
    <Panel
      items={[]}
      folders={[]}
      teams={teams}
      own={person}
      onSelectItem={(id) => go(`/person/${id}`)}
      onSelectTeam={(id) => inExplorer(teamFilesView(id))}
      onSelectOwn={(picked) => {
        const { kind, id } = picked as FoundRecord;
        open((kind === 'catchup' ? { kind, id } : { kind: 'record', record: kind, id }) as Over);
      }}
      workspace={{ client: indexClient }}
      onSelectWorkspaceItem={(item) => go(itemHref({ ...item, kind: APP_KINDS[item.app] }))}
      commandItems={commands.map(({ run: _, ...command }) => command)}
      onRunCommand={(id) => commands.find((c) => c.id === id)?.run()}
      helpItems={HELP_SEARCH_ITEMS}
      searchBlog
      onClose={onClose}
    />
  );
}
