'use client';

// The head of a space's page without a team's own header (liveworkspace/docs/specs/004-index/one-explorer.md "A
// space's tabs"): the space's disc, name and one line, then its Files, My Work's Dashboard, Assets (where the host
// keeps any) and Trash tabs, and My Work's People and (with Pro on) Usage. From its own chunk (lazy.ts), with the tab bar and its
// Trash target. Inside one of the space's folders the head stays, Files lit, and the disc and name open the space
// (one-explorer.md "A folder keeps its space's head").

import type { ReactNode } from 'react';
import type { TrashSpace } from '../../drag/drag';
import { MUTED } from '../../ui/classes';
import { inFolderView, isMyWork, type FilesCountNote, type SpaceTab } from './space';
import { useExplorer } from '../context';
import { OpenSpaceMark, SpaceTitle } from './SpaceTitle';
import { SpaceTabs } from './SpaceTabs';
import {
  dashboardViewOf,
  useAssetKinds,
  useFilesCount,
  useOpenSpace,
  useSpaceTabNav,
} from './hooks';
import { useOwnUsage } from './own-usage';
import { useTeams } from '../../teams/context';

export const TONES = {
  sky: 'bg-sky-50 text-sky-700 ring-sky-200 dark:bg-sky-400/10 dark:text-sky-300 dark:ring-sky-400/25',
  teal: 'bg-teal-50 text-teal-700 ring-teal-200 dark:bg-teal-400/10 dark:text-teal-300 dark:ring-teal-400/25',
  brand:
    'bg-gradient-to-br from-brand-500 to-brand-700 text-white ring-transparent text-xl font-bold max-sm:text-lg',
} as const;

export function SpaceHead({
  space,
  tab,
  filesCount,
  title,
  titleAfter,
  line,
  icon,
  tone,
}: {
  space: TrashSpace;
  tab: SpaceTab;
  filesCount: FilesCountNote;
  title: string;
  titleAfter?: ReactNode;
  line?: string;
  icon: ReactNode;
  tone: keyof typeof TONES;
}) {
  const kinds = useAssetKinds(space);
  const go = useSpaceTabNav(space);
  const openSpace = useOpenSpace(space);
  // In a folder Files is lit, and pressing it opens the space's Files root.
  const inFolder = inFolderView(useExplorer().view);
  const files = useFilesCount(space, tab, filesCount);
  // My Work's Usage after its Trash, while usage can be shown (own-usage.ts), and while it is the open tab.
  const usage = useOwnUsage();
  const ownUsage = isMyWork(space) && ((usage !== null && usage !== 'loading') || tab === 'usage');
  // My Work's People for its signed-in owner, where the host can share it (accounts.md "Sharing My Work").
  const { host: teams, myTeams } = useTeams();
  const ownPeople = isMyWork(space) && Boolean(teams?.shareMyWork);
  const shared = myTeams?.myWork;
  const disc = (
    <span
      aria-hidden
      className={`inline-flex size-14 shrink-0 items-center justify-center rounded-2xl ring-1 max-sm:size-12 [&_svg]:size-7 ${TONES[tone]}`}
    >
      {icon}
    </span>
  );
  const tabs: SpaceTab[] = [
    // Every space's first tab, the one it opens on (Work Tracker 1895).
    'files',
    // My Work's Dashboard after it (a team's, while accounts can't be asked); Offline has none.
    ...(dashboardViewOf(space) ? (['dashboard'] as const) : []),
    ...(kinds.length > 0 ? (['assets'] as const) : []),
    'archive',
    'trash',
    ...(ownPeople ? (['people'] as const) : []),
    ...(ownUsage ? (['usage'] as const) : []),
  ];
  return (
    // At least the height of the block that stands in for it while its code lands (lazy.ts), so nothing below moves.
    <div className="flex min-h-[124px] flex-col gap-5 max-sm:min-h-[120px]" data-space-head="">
      <header className="flex min-w-0 items-center gap-4">
        {openSpace ? <OpenSpaceMark onOpen={openSpace}>{disc}</OpenSpaceMark> : disc}
        <div className="flex min-w-0 flex-col gap-1">
          <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1">
            <SpaceTitle name={title} onOpen={openSpace} />
            {titleAfter}
          </div>
          {line ? <p className={`m-0 line-clamp-2 text-[13px] ${MUTED}`}>{line}</p> : null}
        </div>
      </header>
      <SpaceTabs
        space={space}
        label={title}
        tabs={tabs}
        current={tab}
        counts={{
          files,
          // Who is in it and who is asked, once it is shared: nobody else can be before that.
          ...(ownPeople && shared ? { people: shared.members + shared.invited } : {}),
        }}
        onTab={(next) => {
          if (next !== tab || inFolder) go(next);
        }}
      />
    </div>
  );
}
