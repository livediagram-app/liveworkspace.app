'use client';

// The Inbox's Space Invitations (owner, 2026-12-12: the Invitations page folded into the Inbox, beside what organisations
// ask): each invitation waiting for the person, answered in place. Join opens the team, Decline takes the row away, each
// said in a toast. Read with the person's teams (useTeams().myTeams): no request of its own.

import { useState } from 'react';
import { Button } from '@liveworkspace/ui';
import { teamErrorMessage, type PendingInvitation } from '../data/teams';
import { useTeams } from '../teams/context';
import { initialsOf } from '../teams/team-details';
import { MailIcon } from '../ui/library-icons';
import { useToast } from '../ui/Toasts';
import { relativeSince, useNow } from '../time';
import { teamFilesView } from '../views';
import { useExplorer } from './context';

const members = (n: number) => `${n} ${n === 1 ? 'member' : 'members'}`;

export function TeamInvitationsInbox() {
  const { navigate, onWorkspace } = useExplorer();
  const { myTeams, answer } = useTeams();
  const toast = useToast();
  const now = useNow();
  const [busy, setBusy] = useState<ReadonlySet<string>>(new Set());
  const invites = myTeams?.invitations ?? [];
  if (invites.length === 0) return null;

  async function reply(invite: PendingInvitation, accept: boolean) {
    setBusy((was) => new Set(was).add(invite.id));
    const result = await answer(invite, accept);
    setBusy((was) => {
      const next = new Set(was);
      next.delete(invite.id);
      return next;
    });
    if (!result.ok) {
      toast.error(`${invite.teamName}: ${teamErrorMessage(result.error)}`);
      return;
    }
    onWorkspace?.(result.value.status === 'joined' ? 'Invitation.Joined' : 'Invitation.Declined');
    if (result.value.status === 'joined') {
      toast.show(`You joined ${result.value.teamName}.`, { tone: 'success' });
      navigate(teamFilesView(result.value.teamId));
    } else {
      toast.show(`You declined the invitation to ${invite.teamName}.`);
    }
  }

  return (
    <section
      aria-label="Space Invitations"
      data-team-invitations-inbox=""
      className="mb-4 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800"
    >
      <h2 className="m-0 flex items-center gap-2 border-b border-slate-100 px-4 py-2.5 text-xs font-semibold text-slate-600 dark:border-slate-700/60 dark:text-slate-300">
        <MailIcon size={14} />
        Space Invitations
      </h2>
      <ul className="m-0 list-none divide-y divide-slate-100 p-0 dark:divide-slate-700/60">
        {invites.map((invite) => {
          const when = invite.createdAt && now ? ` ${relativeSince(invite.createdAt, now)}` : '';
          const role = invite.role === 'admin' ? ', as an admin' : '';
          return (
            <li
              key={invite.id}
              data-invite={invite.id}
              className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 text-sm"
            >
              <span
                aria-hidden
                className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand-700 text-xs font-semibold text-white dark:bg-brand-600"
              >
                {initialsOf(invite.teamName)}
              </span>
              <span className="min-w-0 flex-[1_1_14rem]">
                <span className="block truncate text-slate-800 dark:text-slate-200">
                  {invite.invitedByName ? (
                    <b className="font-semibold">
                      <bdi>{invite.invitedByName}</bdi>
                    </b>
                  ) : (
                    'Someone'
                  )}{' '}
                  invited you to{' '}
                  <b className="font-semibold">
                    <bdi>{invite.teamName}</bdi>
                  </b>
                  {role}
                </span>
                {/* The organisation is someone's typing: isolated, so its direction never turns the words around it. */}
                <span className="block truncate text-xs text-slate-500 dark:text-slate-400">
                  {invite.organisation ? (
                    <>
                      <bdi>{invite.organisation}</bdi> ·{' '}
                    </>
                  ) : null}
                  {members(invite.memberCount)}
                  {when ? ` ·${when}` : ''}
                </span>
              </span>
              <span className="flex shrink-0 items-center gap-2">
                <Button
                  variant="secondary"
                  size="xs"
                  busy={busy.has(invite.id)}
                  aria-label={`Decline the invitation to ${invite.teamName}`}
                  onClick={() => void reply(invite, false)}
                >
                  Decline
                </Button>
                <Button
                  size="xs"
                  busy={busy.has(invite.id)}
                  aria-label={`Join ${invite.teamName}`}
                  className="shadow-sm"
                  onClick={() => void reply(invite, true)}
                >
                  Join
                </Button>
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
