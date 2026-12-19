'use client';

// The Inbox's Organisations (liveworkspace/docs/specs/003-accounts/organisations.md "Telling people"): the requests
// waiting on organisations the person runs, approved or declined in place, and what organisations told them (a request
// declined, with Change Organisation; approved; a team moved out; a name changed because it was taken), each
// dismissed. Read with the person's teams (useTeams().myTeams): no request of its own. Above the Inbox's list.

import { useState } from 'react';
import { Tooltip } from '@liveworkspace/ui';
import {
  joinRequestErrorMessage,
  type OrganisationInboxRequest,
  type OrganisationNotice,
} from '../data/teams';
import { useExplorer } from '../explorer/context';
import { useTeams } from '../teams/context';
import { askChangeOrganisation } from '../teams/change-organisation-ask';
import { DismissIcon, OrganisationIcon } from '../ui/icons';
import { LazyOrganisationPicture } from '../teams/lazy-team-logo';
import { useToast } from '../ui/Toasts';
import { relativeSince, useNow } from '../time';
import { PRIMARY_BUTTON, SECONDARY_BUTTON } from './styles';

/** A request, in words. */
export function requestWords(request: OrganisationInboxRequest) {
  const who = request.name ?? 'Someone';
  return request.kind === 'add_team'
    ? { who, what: 'asks to add', team: request.teamName, to: request.organisationName }
    : { who, what: 'asks to join', team: request.teamName, to: request.organisationName };
}

/** A notice, in words. */
export function noticeWords(notice: OrganisationNotice): string {
  const team = notice.teamName ?? 'A team';
  switch (notice.kind) {
    case 'request_declined':
      // “declined the request to add Riders”, never “Riders’s request”.
      return `${notice.organisationName} declined the request to add ${notice.teamName ?? 'your team'}. You can ask another organisation, or make a new one.`;
    case 'request_approved':
      return `${team} is in ${notice.organisationName} now: its admins approved your request.`;
    case 'team_moved_out':
      return `${team} moved out of ${notice.organisationName}.`;
    case 'renamed_duplicate':
      return `${notice.previousName ?? 'Your organisation'} is now ${notice.organisationName}: another organisation already had that name.`;
  }
}

export function OrganisationInbox() {
  const { myTeams, host, teamsChanged } = useTeams();
  const { navigate } = useExplorer();
  const toast = useToast();
  const now = useNow();
  // Rows answered or dismissed here, gone at once while the list is read again.
  const [gone, setGone] = useState<ReadonlySet<string>>(new Set());
  const [busy, setBusy] = useState<string | null>(null);
  const inbox = myTeams?.organisationInbox;
  if (!inbox) return null;
  const requests = inbox.requests.filter((r) => !gone.has(r.id));
  const notices = inbox.notices.filter((n) => !gone.has(n.id));
  if (requests.length === 0 && notices.length === 0) return null;
  const hide = (id: string) => setGone((was) => new Set(was).add(id));

  const answer = async (request: OrganisationInboxRequest, accept: boolean) => {
    if (!host?.answerOrganisationRequest || busy) return;
    setBusy(request.id);
    const result = await host.answerOrganisationRequest(request.organisationId, request.id, accept);
    setBusy(null);
    if (!result.ok && result.error !== 'not_found') {
      toast.error(`${request.teamName}: ${joinRequestErrorMessage(result.error, request.name)}`);
      return;
    }
    hide(request.id);
    if (result.ok) {
      toast.show(
        accept
          ? request.kind === 'add_team'
            ? `${request.teamName} is in ${request.organisationName} now.`
            : `${request.name ?? 'They'} joined ${request.teamName}.`
          : `Declined. ${request.name ?? 'They'} will be told.`,
        { tone: 'success' },
      );
    }
    teamsChanged();
  };

  const dismiss = async (notice: OrganisationNotice) => {
    hide(notice.id);
    await host?.dismissOrganisationNotice?.(notice.id);
  };

  return (
    <section
      aria-label="Organisations"
      data-organisation-inbox=""
      className="mb-4 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800"
    >
      <h2 className="m-0 flex items-center gap-2 border-b border-slate-100 px-4 py-2.5 text-xs font-semibold text-slate-600 dark:border-slate-700/60 dark:text-slate-300">
        <OrganisationIcon />
        Organisations
      </h2>
      <ul className="m-0 list-none divide-y divide-slate-100 p-0 dark:divide-slate-700/60">
        {requests.map((request) => {
          const words = requestWords(request);
          // Each button names its request, so a list of several never reads "Approve, Approve" (the invitations'
          // Join and Decline do the same).
          const said = `${words.who} ${words.what} ${words.team} ${request.kind === 'add_team' ? 'to' : 'in'} ${words.to}`;
          return (
            <li
              key={request.id}
              data-organisation-inbox-request={request.id}
              className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3 text-sm"
            >
              <span className="flex min-w-0 flex-[1_1_16rem] items-center gap-2.5">
                {/* The organisation's logo, when it has one (organisations.md "The organisation's logo"). */}
                <LazyOrganisationPicture
                  organisationId={request.organisationId}
                  size={24}
                  fallback={null}
                />
                <span className="min-w-0 text-slate-800 dark:text-slate-200">
                  <b className="font-semibold">
                    <bdi>{words.who}</bdi>
                  </b>{' '}
                  {words.what}{' '}
                  <b className="font-semibold">
                    <bdi>{words.team}</bdi>
                  </b>{' '}
                  {request.kind === 'add_team' ? 'to' : 'in'}{' '}
                  <button
                    type="button"
                    className="cursor-pointer font-semibold text-brand-700 underline decoration-brand-300 underline-offset-2 hover:decoration-current dark:text-brand-300"
                    onClick={() =>
                      navigate({
                        kind: 'organisation',
                        id: request.organisationId,
                        tab: 'requests',
                      })
                    }
                  >
                    <bdi>{words.to}</bdi>
                  </button>{' '}
                  <span className="ml-1 whitespace-nowrap text-xs text-slate-500 dark:text-slate-400">
                    {relativeSince(request.createdAt, now)}
                  </span>
                </span>
              </span>
              <span className="flex shrink-0 gap-2">
                <button
                  type="button"
                  className={SECONDARY_BUTTON}
                  disabled={busy === request.id}
                  aria-label={`Decline: ${said}`}
                  onClick={() => void answer(request, false)}
                >
                  Decline
                </button>
                <button
                  type="button"
                  className={PRIMARY_BUTTON}
                  disabled={busy === request.id}
                  aria-label={`Approve: ${said}`}
                  onClick={() => void answer(request, true)}
                >
                  Approve
                </button>
              </span>
            </li>
          );
        })}
        {notices.map((notice) => (
          <li
            key={notice.id}
            data-organisation-notice={notice.kind}
            className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3 text-sm"
          >
            <span className="min-w-0 flex-[1_1_16rem] text-slate-800 dark:text-slate-200">
              <bdi>{noticeWords(notice)}</bdi>{' '}
              <span className="ml-1 whitespace-nowrap text-xs text-slate-500 dark:text-slate-400">
                {relativeSince(notice.createdAt, now)}
              </span>
            </span>
            <span className="flex shrink-0 items-center gap-1">
              {notice.kind === 'request_declined' && notice.teamId ? (
                <button
                  type="button"
                  className={SECONDARY_BUTTON}
                  onClick={() => {
                    askChangeOrganisation(notice.teamId!);
                    void dismiss(notice);
                    navigate({ kind: 'team', id: notice.teamId! });
                  }}
                >
                  Change Organisation
                </button>
              ) : null}
              <Tooltip label="Dismiss">
                <button
                  type="button"
                  aria-label="Dismiss"
                  className="relative touch-target inline-flex size-8 cursor-pointer items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 focus-visible:outline-2 focus-visible:outline-brand-500 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-slate-100"
                  onClick={() => void dismiss(notice)}
                >
                  <DismissIcon />
                </button>
              </Tooltip>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
