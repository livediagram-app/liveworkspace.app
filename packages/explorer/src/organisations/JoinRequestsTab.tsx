'use client';

// An organisation's Join Requests tab: each open request, to join a team or to bring one in, with Approve and Decline;
// the person who asked sees theirs as Waiting.

import { useMemo } from 'react';
import type { OrganisationPage as Page, OrganisationRequest } from '../data/teams';
import { useExplorer } from '../explorer/context';
import { LIST_CARD, MUTED } from '../ui/classes';
import { PILL, PRIMARY_BUTTON, SECONDARY_BUTTON } from './styles';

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
  if (page.requests.length === 0)
    return <p className={`m-0 text-sm ${MUTED}`}>No requests waiting.</p>;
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
                  onClick={() => void onAnswer(request, false)}
                >
                  Decline
                </button>
                <button
                  type="button"
                  className={PRIMARY_BUTTON}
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
