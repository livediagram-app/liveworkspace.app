'use client';

// The People tab's own boxes (liveworkspace/docs/specs/004-index/one-explorer.md "A team's page", The People tab's
// cards): the join link for admins, what each role can do, and Leave Team. Google Drive's is TeamDriveCard.tsx and the
// plan's ../TeamPlan.tsx.

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Button, CopyLinkField, Spinner } from '@liveworkspace/ui';
import { DAY_MONTH_YEAR } from '@liveworkspace/ui/date-format';
import { teamErrorMessage, type InviteLink } from '../../data/teams';
import {
  CloudIcon,
  LogOutIcon,
  PencilIcon,
  RestoreIcon,
  ShareIcon,
  ShieldIcon,
  UserIcon,
  UserPlusIcon,
} from '../../ui/icons';
import {
  CARD_BUTTON,
  CARD_EDGE,
  CARD_TEXT,
  CARD_TITLE,
  PAPER,
  PictureCard,
} from '../../ui/picture-ground';
import { useToast } from '../../ui/Toasts';
import type { TeamActions } from '../useTeamActions';
import { LINK_DAYS } from './people';
import { TicketArt } from './people-art';

const TEXT_ACTION =
  'relative touch-target-y cursor-pointer rounded text-[13px] font-medium underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 aria-disabled:cursor-not-allowed aria-disabled:opacity-50';
// The day it ends on one line, never "Ends 7" over "Jan 2027".
const endsOn = (at: number) => DAY_MONTH_YEAR.format(at).replace(/ /g, '\u00a0');
// Green while the copy button under it says Copied.
const COPIED_GROUND =
  'group-has-[[data-copied]]/card:from-emerald-100 dark:group-has-[[data-copied]]/card:from-emerald-400/20';

export function InviteLinkCard({
  link,
  space,
  actions,
}: {
  link: InviteLink | null;
  space: { name: string; logo?: string | null };
  actions: TeamActions;
}) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const copyRef = useRef<HTMLButtonElement>(null);
  const turnOnRef = useRef<HTMLButtonElement>(null);
  // A press here that turns the link on or off takes its own button away: the keyboard goes to the one in its place. A
  // change from elsewhere (another admin, the header's dialog) never moves it.
  const pressed = useRef(false);
  const on = link !== null;
  useEffect(() => {
    if (!pressed.current) return;
    pressed.current = false;
    (on ? copyRef : turnOnRef).current?.focus();
  }, [on]);
  const change = async (next: boolean) => {
    // The text actions stay focusable while one is out (a disabled button would drop the keyboard), so a second press
    // is refused here.
    if (busy) return;
    pressed.current = next !== on;
    setBusy(true);
    const result = await actions.setLink(next);
    setBusy(false);
    if (!result.ok) {
      pressed.current = false;
      toast.error(teamErrorMessage(result.error));
    }
  };
  return (
    <PictureCard
      id="team-link"
      title="Invite Link"
      tone={link ? 'calm' : 'quiet'}
      artClass={`h-[118px] ${COPIED_GROUND}`}
      art={
        <TicketArt
          key={link?.url}
          name={space.name}
          logo={space.logo ?? null}
          expiresAt={link?.expiresAt ?? null}
        />
      }
      data-team-link={link ? 'on' : 'off'}
      status={
        <span
          className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
            link ? 'text-emerald-700 dark:text-emerald-300' : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <span
            aria-hidden
            className={`size-[7px] rounded-full ${link ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-500'}`}
          />
          {link ? 'On' : 'Off'}
        </span>
      }
    >
      {link ? (
        <>
          <p className={CARD_TEXT}>
            Anyone signed in who opens it joins as a Member. Ends {endsOn(link.expiresAt)}.
          </p>
          {/* Keyed by the link: a new one never shows the old one's Copied. */}
          <CopyLinkField
            key={link.url}
            ref={copyRef}
            value={link.url}
            linkLabel="Join link"
            stacked
          />
          <div className="flex flex-wrap gap-x-4 gap-y-2">
            <button
              type="button"
              aria-disabled={busy || undefined}
              onClick={() => void change(true)}
              className={`${TEXT_ACTION} text-slate-700 dark:text-slate-200`}
            >
              Make a New Link
            </button>
            <button
              type="button"
              aria-disabled={busy || undefined}
              onClick={() => void change(false)}
              className={`${TEXT_ACTION} text-rose-700 dark:text-rose-300`}
            >
              Turn Off
            </button>
          </div>
        </>
      ) : (
        <>
          <p className={CARD_TEXT}>
            Turn it on to let anyone signed in join as a Member for {LINK_DAYS}&nbsp;days.
          </p>
          <Button
            ref={turnOnRef}
            variant="secondary"
            busy={busy}
            onClick={() => void change(true)}
            className={`${CARD_BUTTON} ${CARD_EDGE}`}
          >
            {busy ? <Spinner /> : null}
            Turn On Link
          </Button>
        </>
      )}
    </PictureCard>
  );
}

// ---------- What each role can do ----------

type Right = { icon: ReactNode; words: string };

// Each is what the server itself checks: accounts refuses a member's invite, removal and role change (403 admin_only,
// liveworkspace/apps/accounts/src/teams/members.ts), the Drive service a member's connect (403 not_team_admin,
// liveworkspace/apps/drive/src/team-routes.ts), and the index lets every member edit, share, restore and delete a
// space's items (loadItem's `manage`, liveworkspace/apps/index/src/access.ts, and its DELETE /trash).
const ADMIN_RIGHTS: Right[] = [
  { icon: <UserPlusIcon size={14} />, words: 'Invite and remove people' },
  { icon: <ShieldIcon size={14} />, words: 'Change roles' },
  { icon: <CloudIcon size={14} />, words: 'Connect Google Drive' },
];
const MEMBER_RIGHTS: Right[] = [
  { icon: <PencilIcon size={14} />, words: 'See and edit its files' },
  { icon: <ShareIcon size={14} />, words: 'Share a file with a link' },
  { icon: <RestoreIcon size={14} />, words: 'Restore or empty the Trash' },
];

const ROLE_LOOK = {
  admin: {
    line: 'text-indigo-700 dark:text-indigo-200',
    glyph:
      'bg-indigo-50 text-indigo-700 ring-indigo-200/70 dark:bg-indigo-400/20 dark:text-indigo-100 dark:ring-indigo-400/30',
  },
  member: {
    line: 'text-slate-500 dark:text-slate-400',
    glyph:
      'bg-slate-100 text-slate-600 ring-slate-200 dark:bg-slate-700 dark:text-slate-200 dark:ring-slate-600',
  },
} as const;

function Role({
  role,
  name,
  line,
  icon,
  rights,
}: {
  role: keyof typeof ROLE_LOOK;
  name: string;
  line: string;
  icon: ReactNode;
  rights: Right[];
}) {
  const look = ROLE_LOOK[role];
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-x-3">
        <h3 className="m-0 inline-flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-50">
          <span aria-hidden className="flex">
            {icon}
          </span>
          {name}
        </h3>
        <span className={`text-xs ${look.line}`}>{line}</span>
      </div>
      <ul aria-label={name} className="m-0 mt-2 flex list-none flex-col gap-1.5 p-0">
        {rights.map(({ icon: glyph, words }) => (
          <li
            key={words}
            className="flex items-center gap-2.5 max-[22.5rem]:gap-2 text-[13px] font-medium leading-[18px] text-slate-800 dark:text-slate-100"
          >
            <span
              aria-hidden
              className={`inline-flex size-7 shrink-0 items-center justify-center rounded-lg ring-1 ${look.glyph}`}
            >
              {glyph}
            </span>
            {words}
          </li>
        ))}
      </ul>
    </>
  );
}

/** Member's box inside Admin's: an admin can do all a member can, and what stands outside Member's box a member can't. */
export function RolesCard({ helpHref }: { helpHref?: string }) {
  return (
    <section
      aria-labelledby="team-roles"
      data-team-roles=""
      className={`flex flex-col gap-3 p-4 ${PAPER}`}
    >
      <h2 id="team-roles" className={CARD_TITLE}>
        What Each Role Can Do
      </h2>
      <div className="rounded-xl bg-indigo-50 p-3 max-[22.5rem]:p-2 ring-1 ring-indigo-200 dark:bg-indigo-400/10 dark:ring-indigo-400/30">
        <Role
          role="admin"
          name="Admin"
          line="Runs the space"
          icon={<ShieldIcon size={16} />}
          rights={ADMIN_RIGHTS}
        />
        <p className="m-0 mb-2.5 mt-3 text-xs font-semibold text-indigo-900 dark:text-indigo-100">
          And everything a Member can:
        </p>
        <div className="rounded-lg bg-white p-3 max-[22.5rem]:p-2 shadow-sm ring-1 ring-slate-200 dark:bg-slate-800 dark:shadow-none dark:ring-slate-600">
          <Role
            role="member"
            name="Member"
            line="Does the work"
            icon={<UserIcon size={16} />}
            rights={MEMBER_RIGHTS}
          />
        </div>
      </div>
      {helpHref ? (
        <a
          href={helpHref}
          target="_blank"
          rel="noreferrer noopener"
          className="relative touch-target-y w-fit text-[13px] font-medium text-slate-700 underline underline-offset-2 dark:text-slate-200"
        >
          Learn about team roles
        </a>
      ) : null}
    </section>
  );
}

export function LeaveTeam({ actions }: { actions: TeamActions }) {
  // An organisation's admin who entered the team is not in it, and nobody leaves a My Work of their own: nothing to leave.
  if (!actions.me || actions.myWork === 'own') return null;
  const { canLeave, alone } = actions.rule;
  return (
    <div className="flex flex-col gap-1">
      <QuietAction onClick={actions.askLeave} disabled={!canLeave} icon={<LogOutIcon />}>
        {`Leave ${actions.word}`}
      </QuietAction>
      {actions.lastSpace ? (
        <p className="m-0 text-xs text-slate-500 dark:text-slate-400" data-last-space="">
          {actions.lastSpace}
        </p>
      ) : actions.admin && !canLeave ? (
        <p className="m-0 text-xs text-slate-500 dark:text-slate-400">
          {alone
            ? 'You’re the only one in it. Delete it instead, from its menu.'
            : `You’re its only admin. Make someone else an admin first${actions.canDelete ? ', or delete it' : ''}.`}
        </p>
      ) : null}
    </div>
  );
}

function QuietAction({
  children,
  icon,
  onClick,
  disabled,
}: {
  children: ReactNode;
  icon: ReactNode;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="relative touch-target-y inline-flex h-9 w-fit cursor-pointer items-center gap-2 rounded-lg px-1 text-[13px] font-medium text-slate-500 transition hover:text-slate-800 disabled:cursor-not-allowed disabled:opacity-50 dark:text-slate-400 dark:hover:text-slate-100"
    >
      {icon}
      {children}
    </button>
  );
}
