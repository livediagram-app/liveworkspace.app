'use client';

// An organisation's Join Requests tab: each open request, to join a team or to bring one in, with Approve and Decline;
// the person who asked sees theirs as Waiting.

import { useMemo } from 'react';
import type { OrganisationPage as Page, OrganisationRequest } from '../data/teams';
import { useExplorer } from '../explorer/context';
import { LIST_CARD, MUTED } from '../ui/classes';
import { PILL, PRIMARY_BUTTON, SECONDARY_BUTTON } from './styles';
import { EmptyState } from '@liveworkspace/ui';
import { InboxIcon, OrganisationIcon, TeamIcon, UserIcon } from '../ui/icons';

export function JoinRequestsTab({
  page,
  onAnswer,
}: {
  page: Page;
  onAnswer: (request: OrganisationRequest, accept: boolean) => Promise<void>;
}) {
  const { viewerId } = useExplorer();
  const words = useMemo(
    () => (request: OrganisationRequest) =>
      request.kind === 'add_team'
        ? `${request.name ?? 'Someone'} asks to add ${request.teamName} to the organisation`
        : `${request.name ?? request.email ?? 'Someone'} asks to join ${request.teamName}`,
    [],
  );
  if (page.requests.length === 0) return <NoRequests />;
  return (
    <ul className={`${LIST_CARD} divide-y divide-slate-100 dark:divide-slate-700/60`}>
      {page.requests.map((request) => {
        const mine = request.userId === viewerId;
        return (
          <li
            key={request.id}
            data-organisation-request={request.id}
            className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm"
          >
            <span className="min-w-0 flex-1 text-slate-800 dark:text-slate-200">
              <bdi>{words(request)}</bdi>
            </span>
            {mine ? (
              <span className={PILL}>
                <span className="text-optical-line">Waiting</span>
              </span>
            ) : (
              <span className="flex gap-2">
                <button
                  type="button"
                  className={SECONDARY_BUTTON}
                  // Named by its request, so several rows never read "Decline, Decline".
                  aria-label={`Decline: ${words(request)}`}
                  onClick={() => void onAnswer(request, false)}
                >
                  Decline
                </button>
                <button
                  type="button"
                  className={PRIMARY_BUTTON}
                  aria-label={`Approve: ${words(request)}`}
                  onClick={() => void onAnswer(request, true)}
                >
                  Approve
                </button>
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

const REQUEST_KINDS = [
  {
    icon: UserIcon,
    title: 'Someone asks to join a team',
    body: 'People in the organisation find a team in its directory and ask to be let in.',
  },
  {
    icon: TeamIcon,
    title: 'A team asks to come in',
    body: 'A team’s admins ask for their team to move into this organisation.',
  },
] as const;

/** No request waiting: what this tab is for, and the two kinds of request that arrive here. */
function NoRequests() {
  return (
    <EmptyState
      icon={<InboxIcon size={22} />}
      title="No Requests Waiting"
      description="When someone asks to join one of your teams, or a team asks to join the organisation, it waits here for an admin to approve or decline."
    >
      <ul className="m-0 grid w-[36rem] max-w-full list-none gap-3 p-0 text-left sm:grid-cols-2">
        {REQUEST_KINDS.map(({ icon: Icon, title, body }) => (
          <li
            key={title}
            className="flex gap-3 rounded-xl bg-white p-3.5 ring-1 ring-slate-200 dark:bg-slate-800/60 dark:ring-slate-700"
          >
            <span
              aria-hidden
              className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700 ring-1 ring-brand-200 dark:bg-brand-500/10 dark:text-brand-300 dark:ring-brand-500/25"
            >
              <Icon size={16} />
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-semibold text-slate-900 dark:text-slate-100">
                {title}
              </span>
              <span className={`mt-0.5 block text-xs leading-[17px] ${MUTED}`}>{body}</span>
            </span>
          </li>
        ))}
      </ul>
      <p className={`m-0 mt-4 inline-flex items-center gap-1.5 text-xs ${MUTED}`}>
        <OrganisationIcon size={13} />
        Its admins see each request in their Inbox too.
      </p>
    </EmptyState>
  );
}
