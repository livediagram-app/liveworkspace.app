'use client';

import { lucideSquareKanban } from '@liveworkspace/icons/lucide';
import { editorPanelAsk } from '@liveworkspace/ask/editor-panel-ask';
import type { SearchAskDoor } from '@liveworkspace/ask/search-ask';
import {
  createSearchPanel,
  type PanelSearchInput,
  type SearchPanelProps as PanelProps,
} from '@liveworkspace/workbench/components/panels/SearchPanel';
import type { Tab } from '@liveplanner/project';
import { PlanCardsIcon } from '@liveplanner/ui';
import { ProjectIcon } from '@/components/primitives/explorer-icons';
import { buildSearchResults, type SearchResultItem } from '@/lib/search';
import type { CardSearchSource } from '@/lib/search-plan';
import { track } from '@/lib/telemetry';

const On = ({ name }: { name: string }) => (
  <span className="shrink-0 text-[10px] text-slate-500 dark:text-slate-400">on {name}</span>
);

// The search panel (docs/specs/008-canvas/canvas-and-palette.md "Search panel"), shared by the editors and bound to
// this one's search, words and telemetry.
const Panel = createSearchPanel({
  buildResults: ({
    items,
    teamItems,
    own,
    ...rest
  }: PanelSearchInput<Tab, never, CardSearchSource>) =>
    buildSearchResults({ ...rest, projects: items, teamProjects: teamItems, cards: own }),
  itemKind: 'project',
  ItemIcon: ProjectIcon,
  ownIcons: { board: lucideSquareKanban, card: PlanCardsIcon },
  // A card leads with its number, and says it is archived (items.md "Archive") and which board shows it.
  rowLead: (item) =>
    item.kind === 'card' ? (
      <span className="shrink-0 tabular-nums text-slate-500 dark:text-slate-400">{item.ref}</span>
    ) : null,
  rowTrail: (item) =>
    item.kind === 'board' ? (
      <On name={item.tabName} />
    ) : item.kind === 'card' ? (
      <>
        {item.archived ? (
          <span className="shrink-0 rounded bg-slate-100 px-1.5 py-px text-[10px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
            Archived
          </span>
        ) : null}
        {item.tab ? <On name={item.tab.name} /> : null}
      </>
    ) : null,
  words: {
    askNoun: 'Plan',
    placeholder: {
      inItem: 'Search plans, tabs, boards, cards, help...',
      outside: 'Search plans, folders, teams, help...',
    },
    searched: {
      inItem: 'plans, tabs, boards, cards, help or blog articles',
      outside: 'plans, folders, help or blog articles',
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

type Shared = PanelProps<Tab, never, SearchAskDoor, CardSearchSource>;
type SearchPanelProps = Omit<
  Shared,
  'items' | 'teamItems' | 'onSelectItem' | 'own' | 'onSelectOwn'
> & {
  projects: Shared['items'];
  teamProjects?: Shared['teamItems'];
  onSelectProject: Shared['onSelectItem'];
  // The open plan's cards (search-plan.ts), and a card picked with the tab whose board shows it.
  cards?: CardSearchSource | undefined;
  onSelectCard?: (itemId: string, tabId: string | null) => void;
};

export function SearchPanel({
  projects,
  teamProjects,
  onSelectProject,
  cards,
  onSelectCard,
  ...rest
}: SearchPanelProps) {
  return (
    <Panel
      {...rest}
      items={projects}
      teamItems={teamProjects}
      onSelectItem={onSelectProject}
      own={cards}
      onSelectOwn={(picked) => {
        const item = picked as SearchResultItem;
        if (item.kind === 'board') rest.onSelectTab?.(item.tabId);
        else if (item.kind === 'card') onSelectCard?.(item.id, item.tab?.id ?? null);
      }}
    />
  );
}
