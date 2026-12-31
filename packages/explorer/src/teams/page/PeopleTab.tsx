'use client';

// A space's People tab (liveworkspace/docs/specs/004-index/one-explorer.md "A team's page", "My Work's People"): Invite
// by Email, who is in it and who is asked, and beside them its join link, plan and roles. A team's page draws it
// (TeamView.tsx), and My Work's (../../explorer/space-tabs/MyWorkPeople.tsx), whose owner accepts the warning before the
// first person is added (`beforeAdding`).

import { lazy, Suspense, useMemo, useState } from 'react';
import { teamMemberSelector, useRingArrived } from '../../explorer/space-dash/ring-arrived';
import type { TeamDetails } from '../../data/teams';
import { FindField } from '../../ui/FindField';
import { MUTED, ROW_COLUMNS_FRAME } from '../../ui/classes';
import { useDriveHost } from '../../drive/drive-context';
import { TeamPlan } from '../TeamPlan';
import type { TeamActions } from '../useTeamActions';
import { InviteComposer, type InviteComposerHandle } from './InviteComposer';
import { MemberTable, WaitingList } from './PeopleList';
import {
  PEOPLE_FILTER_LABELS,
  PEOPLE_FILTERS,
  peopleCounts,
  shownPeople,
  type PeopleFilter,
} from './people';
import { SpaceAiKeyNote } from './SpaceAiKeyNote';
import { SpacePlaces } from './SpacePlaces';
import { InviteLinkCard, LeaveTeam, RolesCard } from './TeamSideCards';

// The space's Google Drive card, loaded where the host offers Drive (drive.md "The space's card").
const TeamDriveCard = lazy(() =>
  import('./TeamDriveCard').then((m) => ({ default: m.TeamDriveCard })),
);

export function PeopleTab({
  details,
  actions,
  reload,
  helpHref,
  composer,
  at = null,
  planOf = details.team.id,
  beforeAdding,
}: {
  details: TeamDetails;
  actions: TeamActions;
  reload: () => void;
  helpHref?: string;
  composer?: React.RefObject<InviteComposerHandle | null>;
  /** The member it opens at, or the Google Drive card (DRIVE_TEAM_AT). */
  at?: string | null;
  /** Whose plan the side card shows: the team's, or null for the person's own My Work. */
  planOf?: string | null;
  /** Asked before anyone is invited or the link is turned on; false adds nobody. */
  beforeAdding?: () => Promise<boolean>;
}) {
  useRingArrived(at ? teamMemberSelector(at) : null);

  const [chosen, setFilter] = useState<PeopleFilter>('everyone');
  const [query, setQuery] = useState('');
  const counts = useMemo(() => peopleCounts(details.members), [details.members]);
  // Pending's chip goes with the last invitation, and the list goes back to Everyone with it.
  const filter = chosen === 'pending' && counts.pending === 0 ? 'everyone' : chosen;
  const { joined, waiting } = useMemo(
    () => shownPeople(details.members, filter, query, actions.isSelf),
    // oxlint-disable-next-line react/exhaustive-deps -- isSelf reads the team and the viewer, both in details; it is a new function each render
    [details, filter, query],
  );
  const nothing = joined.length === 0 && waiting.length === 0;
  const drive = useDriveHost();
  return (
    // The pane's whole width (Work Tracker 1997, as the Trash since Work Tracker 1913): the list takes all but the side
    // cards' 18rem, and its rows stand in columns once it is wide (ROW_COLUMNS, in PeopleList).
    <div
      data-team-people=""
      className="grid w-full grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_18rem]"
    >
      <div className="flex min-w-0 flex-col gap-4">
        {actions.admin ? (
          <>
            <SpacePlaces teamId={planOf} members={details.members} />
            <SpaceAiKeyNote spaceId={details.team.id} members={details.members} />
            <InviteComposer
              ref={composer}
              teamId={details.team.id}
              onInvited={reload}
              beforeAdding={beforeAdding}
            />
          </>
        ) : null}
        <section
          aria-label="People"
          className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-3 py-2.5 dark:border-slate-700/60">
            <div
              role="group"
              aria-label="Show"
              className="flex min-w-0 gap-1 overflow-x-auto [scrollbar-width:none]"
            >
              {PEOPLE_FILTERS.map((f) =>
                f === 'pending' && counts.pending === 0 ? null : (
                  <button
                    key={f}
                    type="button"
                    aria-pressed={filter === f}
                    onClick={() => setFilter(f)}
                    className={`relative touch-target-y inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg px-2.5 text-[13px] font-medium transition ${
                      filter === f
                        ? 'bg-slate-100 text-slate-900 dark:bg-slate-700 dark:text-white'
                        : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-700/60 dark:hover:text-white'
                    }`}
                  >
                    {PEOPLE_FILTER_LABELS[f]}
                    <span className="text-xs tabular-nums text-slate-500 dark:text-slate-400">
                      {counts[f]}
                    </span>
                  </button>
                ),
              )}
            </div>
            <FindField
              label="Find a person"
              value={query}
              onChange={setQuery}
              className="flex-[0_1_14rem] max-sm:flex-1"
            />
          </div>
          {nothing ? (
            <p className={`m-0 px-4 py-8 text-center text-sm ${MUTED}`} data-team-no-people="">
              {query ? `No one matches “${query.trim()}”.` : 'No one here yet.'}
            </p>
          ) : (
            // The list's own size container: its rows turn columns by its width, not the pane's.
            <div className={ROW_COLUMNS_FRAME}>
              {joined.length > 0 ? <MemberTable members={joined} actions={actions} /> : null}
              <WaitingList invites={waiting} actions={actions} />
            </div>
          )}
        </section>
      </div>
      <aside className="flex min-w-0 flex-col gap-4" aria-label="About the space">
        {actions.admin ? (
          <InviteLinkCard
            link={details.inviteLink ?? null}
            actions={actions}
            beforeAdding={beforeAdding}
          />
        ) : null}
        {drive?.team ? (
          <Suspense fallback={null}>
            <TeamDriveCard
              teamId={details.team.id}
              teamName={details.team.name}
              admin={actions.admin}
              roster={details.members
                .filter((m) => m.status === 'joined')
                .map((m) => `${m.id}:${m.role}`)
                .join()}
              host={{ ...drive, team: drive.team }}
            />
          </Suspense>
        ) : null}
        <TeamPlan teamId={planOf} look="card" />
        <RolesCard helpHref={helpHref} />
        <LeaveTeam actions={actions} />
      </aside>
    </div>
  );
}
