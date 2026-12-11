'use client';

// Step 2, Team (liveworkspace/docs/specs/003-accounts/onboarding.md "The flow", "Invited"): invitations waiting for the
// person first, each joined in one press; else a team named, people invited by address and a join link. Through the
// Explorer's own teams client (the account API), so a team made here is the team Settings and the Explorer show.
import { useEffect, useMemo, useState } from 'react';
import {
  teamErrorMessage,
  type PendingInvitation,
  type TeamsHost,
} from '@liveworkspace/explorer/new-team';
import { useContinue, useStep } from './flow-context';
import { inviteDaysLeft, looksLikeEmail, splitEmails } from './flow-model';
import { MailIcon, UsersIcon } from './icons';
import { CopyField, FAINT, GlassField, INK, MUTED, Pill, Toggle } from './ui';

/** "Maya Chen · Member · invite ends in 26 days". */
export function invitationLine(invitation: PendingInvitation, now: number): string {
  const days = inviteDaysLeft(invitation.createdAt, now);
  const parts = [
    invitation.invitedByName,
    invitation.role === 'admin' ? 'Admin' : 'Member',
    days === null ? null : `invite ends in ${days} ${days === 1 ? 'day' : 'days'}`,
  ];
  return parts.filter(Boolean).join(' · ');
}

function Invitation({
  invitation,
  onJoin,
  now,
}: {
  invitation: PendingInvitation;
  onJoin: (invitation: PendingInvitation) => Promise<string | null>;
  now: number;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <li className="flex flex-col gap-3 rounded-2xl bg-emerald-50/80 p-3.5 ring-1 ring-emerald-200 sm:flex-row sm:items-center dark:bg-emerald-950/40 dark:ring-emerald-800/70">
      <span className="flex min-w-0 flex-1 items-center gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-emerald-700 text-white dark:bg-emerald-600">
          <UsersIcon size={18} />
        </span>
        <span className="flex min-w-0 flex-col">
          <span className={`truncate text-[15px] font-semibold ${INK}`}>
            {invitation.teamName}
            {invitation.organisation ? (
              <span className={`font-medium ${FAINT}`}> · {invitation.organisation}</span>
            ) : null}
          </span>
          <span className={`truncate text-[13px] ${MUTED}`}>{invitationLine(invitation, now)}</span>
        </span>
      </span>
      <Pill
        small
        busy={busy}
        onClick={() => {
          setBusy(true);
          setError(null);
          void onJoin(invitation).then((failed) => {
            setBusy(false);
            setError(failed);
          });
        }}
      >
        {busy ? 'Joining…' : `Join ${invitation.teamName}`}
      </Pill>
      {error ? (
        <p
          role="alert"
          className="text-sm font-medium text-red-700 sm:basis-full dark:text-red-300"
        >
          {error}
        </p>
      ) : null}
    </li>
  );
}

export type TeamProps = {
  teams: TeamsHost;
  invitations: readonly PendingInvitation[];
  memberOf: number;
  /** Joined: leave for the team's space. */
  onJoined: (teamId: string) => void;
  now?: number;
};

type Made = { id: string; name: string; invited: string[]; link: string | null };

export function TeamStep({ teams, invitations, memberOf, onJoined, now: nowProp }: TeamProps) {
  const [openedAt] = useState(() => Date.now());
  const now = nowProp ?? openedAt;
  const { setArt, announce } = useStep();
  const [name, setName] = useState('');
  const [emails, setEmails] = useState('');
  const [link, setLink] = useState(true);
  const [made, setMade] = useState<Made | null>(null);
  const [error, setError] = useState<string | null>(null);
  const addresses = useMemo(() => splitEmails(emails), [emails]);
  const bad = addresses.find((e) => !looksLikeEmail(e)) ?? null;

  useEffect(() => {
    setArt({ teamName: made?.name ?? name.trim(), invitees: made?.invited ?? addresses });
  }, [setArt, name, addresses, made]);

  const join = async (invitation: PendingInvitation): Promise<string | null> => {
    const result = await teams.answer(invitation.id, true);
    if (!result.ok) {
      const words = teamErrorMessage(result.error);
      announce(words);
      return words;
    }
    announce(`Joined ${invitation.teamName}.`);
    onJoined(result.value.teamId);
    return null;
  };

  useContinue(async () => {
    if (made || !name.trim()) return true;
    if (bad) {
      setError(`“${bad}” doesn’t look like an email address.`);
      return false;
    }
    setError(null);
    const created = await teams.create({ name: name.trim() });
    if (!created.ok) {
      const words = teamErrorMessage(created.error);
      setError(words);
      announce(words);
      return false;
    }
    const invited: string[] = [];
    const refused: string[] = [];
    for (const email of addresses) {
      const sent = await teams.invite(created.value.id, { email, role: 'member' });
      (sent.ok ? invited : refused).push(email);
    }
    const joinLink = link ? await teams.resetInviteLink(created.value.id) : null;
    const next: Made = {
      id: created.value.id,
      name: created.value.name,
      invited,
      link: joinLink?.ok ? joinLink.value.url : null,
    };
    setMade(next);
    const said = `${next.name} is ready${invited.length ? `, ${invited.length} invited` : ''}.`;
    announce(said);
    if (refused.length) {
      setError(`Couldn’t invite ${refused.join(', ')}. Invite them from the team later.`);
    }
    // Stay a moment on the made team, so its join link can be copied; Continue then moves on.
    return !next.link && refused.length === 0;
  });

  if (made) {
    return (
      <div className="flex flex-col gap-4">
        <p role="status" className={`flex items-center gap-2 text-[15px] font-semibold ${INK}`}>
          <UsersIcon size={18} className="text-emerald-700 dark:text-emerald-400" />
          {made.name} is ready
          {made.invited.length ? (
            <span className={`font-medium ${MUTED}`}>
              {' '}
              · {made.invited.length} {made.invited.length === 1 ? 'invite' : 'invites'} sent
            </span>
          ) : null}
        </p>
        {made.link ? <CopyField text={made.link} label="Copy the join link" /> : null}
        {error ? (
          <p role="alert" className="text-sm font-medium text-red-700 dark:text-red-300">
            {error}
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      {invitations.length ? (
        <section aria-label="Invitations waiting for you" className="flex flex-col gap-2">
          <h2 className={`text-[13px] font-semibold ${MUTED}`}>Waiting for you</h2>
          <ul className="flex flex-col gap-2">
            {invitations.map((invitation) => (
              <Invitation key={invitation.id} invitation={invitation} onJoin={join} now={now} />
            ))}
          </ul>
        </section>
      ) : null}
      {memberOf > 0 && !invitations.length ? (
        <p className={`text-sm ${MUTED}`}>
          You’re already in {memberOf} {memberOf === 1 ? 'team' : 'teams'}. Make another, or skip.
        </p>
      ) : null}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_auto] lg:items-start">
        <GlassField
          label={invitations.length ? 'Or make your own team' : 'Team name'}
          value={name}
          onChange={setName}
          placeholder="Product Design"
          maxLength={80}
        />
        <GlassField
          label="Invite by email"
          inputMode="email"
          value={emails}
          onChange={setEmails}
          placeholder="maya@example.com, jo@example.com"
          lead={<MailIcon size={16} />}
          invalid={bad !== null && emails.trim().length > 0 && !emails.trim().endsWith(bad)}
          hint="Separate with commas or spaces. Up to 20."
        />
        <div className="flex flex-col gap-[7px]">
          <span className={`text-[13px] font-semibold leading-[18px] ${MUTED}`}>Join link</span>
          <span className="flex h-12 items-center gap-3">
            <Toggle label="Make a join link" on={link} onChange={setLink} />
            <span className={`text-sm ${MUTED}`}>Anyone with it can join</span>
          </span>
        </div>
      </div>
      {error ? (
        <p role="alert" className="text-sm font-medium text-red-700 dark:text-red-300">
          {error}
        </p>
      ) : null}
    </div>
  );
}
