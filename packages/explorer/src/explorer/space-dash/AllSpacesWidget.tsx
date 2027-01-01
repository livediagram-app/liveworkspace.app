'use client';

// A space Dashboard's widget on Home (liveworkspace/docs/specs/004-index/one-explorer.md "One set of widgets", owner
// 2026-12-12): Recently Changed, Shared by Link, Trash or Activity across every space the person is in, from the one
// bounded read of them all (`GET /space-dash?all=1`, useSpaceDash's `all`). The same card a space's Dashboard draws;
// its heading leads to Recent (Recently Changed) and My Work's Trash (Trash), the nearest whole views. Its own chunk,
// loaded only when one is on Home.

import { useMemo } from 'react';
import { TRASH_DAYS_MAX } from '@liveworkspace/api-schema/trash';
import type { HomeSpaceWidgetId } from '@liveworkspace/index-client';
import { useNamedEditors } from '../../data/names';
import { useTrashCount } from '../../data/trash-count';
import { useClock } from '../../time';
import { useExplorer } from '../context';
import { ActivityCard, type ActivityFace } from './ActivityCard';
import { ChangedCard } from './ChangedCard';
import { createAt } from '../NewChoices';
import { editorName } from './dash-model';
import { LinksCard } from './LinksCard';
import { AutomationsCard, CallsCard, DueSoonCard, FormsCard, WaitingCard } from './MoreCards';
import { TrashCard } from './TrashCard';
import { useSpaceDash } from './useSpaceDash';

const NONE: never[] = [];
const NO_NAMES = new Map<string, string>();
const ALL_SPACES = '*';
const EVERY_SPACE = { all: true } as const;
const HOME_PLACE = { folderId: null, teamId: null };

export default function AllSpacesWidget({
  id,
  editBar,
  className = '',
}: {
  id: HomeSpaceWidgetId;
  editBar?: React.ReactNode;
  className?: string;
}) {
  const { viewerId, client, onCreate } = useExplorer();
  const { dash, error } = useSpaceDash(null, true);
  const now = useClock();
  const loading = dash === null && !error;
  const failed = dash === null && Boolean(error);
  const recentNamed = useNamedEditors(dash?.recent ?? NONE);
  const activityNamed = useNamedEditors(dash?.activity ?? NONE);
  const recent = useMemo(
    () => recentNamed.map((r) => ({ ...r, who: editorName(r.editor, viewerId, NO_NAMES) })),
    [recentNamed, viewerId],
  );
  const activity = useMemo(
    () =>
      activityNamed.map((a) => {
        const face: ActivityFace | null =
          a.editor && !a.editor.agent && a.editor.name
            ? { name: a.editor.name, email: null, color: null, picture: null }
            : null;
        return { ...a, who: editorName(a.editor, viewerId, NO_NAMES), face };
      }),
    [activityNamed, viewerId],
  );
  const trashCount = useTrashCount(client, ALL_SPACES);
  let card: React.ReactNode;
  if (id === 'changed')
    card = (
      <ChangedCard
        rows={recent}
        loading={loading}
        failed={failed}
        files={{ kind: 'recent' }}
        // New from Home lands where Home's own New makes it, their default space (Work Tracker 1784).
        onCreate={onCreate ? createAt(onCreate, HOME_PLACE) : undefined}
        uploadTo={HOME_PLACE}
      />
    );
  else if (id === 'links')
    card = (
      <LinksCard
        links={dash?.links ?? null}
        loading={loading}
        failed={failed}
        alone={false}
        now={now || null}
      />
    );
  else if (id === 'trash')
    card = (
      <TrashCard
        trash={dash?.trash ?? null}
        count={trashCount}
        loading={loading}
        failed={failed}
        now={now || null}
        days={TRASH_DAYS_MAX}
        to={{ kind: 'trash' }}
      />
    );
  else if (id === 'waiting') card = <WaitingCard space={EVERY_SPACE} />;
  else if (id === 'due') card = <DueSoonCard space={EVERY_SPACE} />;
  else if (id === 'forms') card = <FormsCard space={EVERY_SPACE} />;
  else if (id === 'automations') card = <AutomationsCard space={EVERY_SPACE} />;
  else if (id === 'calls')
    card = (
      <CallsCard space={EVERY_SPACE} live={dash?.calls ?? NONE} loading={loading} failed={failed} />
    );
  else
    card = (
      <ActivityCard
        rows={activity}
        loading={loading}
        failed={failed}
        now={now || null}
        audit={null}
      />
    );
  return (
    <div data-all-spaces-widget={id} className={`flex min-w-0 flex-col rounded-2xl ${className}`}>
      {editBar}
      {card}
    </div>
  );
}
