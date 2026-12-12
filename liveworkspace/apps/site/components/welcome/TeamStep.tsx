'use client';

// Step 5, Team (liveworkspace/docs/specs/003-accounts/onboarding.md "The flow", "Invited"): invitations waiting for the
// person first, each joined in one press; else one question, Do you want to create a team?, as two large tiles: No
// moves on as Skip does, Yes slides into the team's fields (a name, its organisation as New Team names it, people
// invited by address and a join link). Through the Explorer's own teams client (the account API) and New Team's own
// create call, so a team made here is the team Settings and the Explorer show, in the organisation the dialog would put
// it in. The new organisation's name is checked as it is typed, as New Team's is (organisations.md "Organisation names
// are unique"): a taken one makes the team on its own and asks that organisation's admins to add it.
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from 'react';
import {
  newTeamInput,
  ORGANISATION_HINT,
  ORGANISATION_MAX,
  ORGANISATION_TAKEN_HINT,
  organisationRunsHint,
  teamErrorMessage,
  TEAM_NAME_MAX,
  useOrganisationNameCheck,
  type OrganisationRef,
  type PendingInvitation,
  type TeamsHost,
} from '@liveworkspace/explorer/new-team';
import { useContinue, useStep } from './flow-context';
import { inviteDaysLeft, looksLikeEmail, splitEmails } from './flow-model';
import { ArrowIcon, MailIcon, UsersIcon } from './icons';
import { appGlow, Disc, Prism, tint } from './stage-parts';
import { CopyField, FAINT, FieldLabel, GlassField, INK, MUTED, Pill, Toggle } from './ui';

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
  /** The organisations the person is in; the ones they run are offered to make the team in. */
  organisations?: readonly OrganisationRef[];
  /** A team already made on this step (kept by the flow), shown again on coming back. */
  made?: MadeTeam | null;
  onMade?: (made: MadeTeam) => void;
  /** No to the question: on to the next step, as Skip. */
  onNo?: () => void;
  now?: number;
};

export type MadeTeam = {
  id: string;
  name: string;
  invited: string[];
  link: string | null;
  /** The organisation asked to add it (a taken name), whose admins haven't answered. */
  asked?: string | null;
};

/** The organisation choice's value for a new organisation (else an organisation's id). */
const NEW_ORGANISATION = 'new';

/** The question's two answers, each a large tile with its own small picture. */
function TeamChoice({
  yes,
  onPick,
  choiceRef,
  onKeyDown,
}: {
  yes: boolean;
  onPick: () => void;
  choiceRef?: React.Ref<HTMLButtonElement>;
  onKeyDown: (e: KeyboardEvent<HTMLButtonElement>) => void;
}) {
  const glow = appGlow('livehuddle');
  return (
    <button
      ref={choiceRef}
      type="button"
      onClick={onPick}
      onKeyDown={onKeyDown}
      data-team-choice={yes ? 'yes' : 'no'}
      style={
        {
          '--wl-tile': yes ? tint(glow.light, 0.12) : 'rgba(100, 116, 139, 0.08)',
          '--wl-tile-dark': yes ? tint(glow.dark, 0.16) : 'rgba(148, 163, 184, 0.08)',
        } as CSSProperties
      }
      className="group relative flex min-h-[112px] w-full items-center gap-4 overflow-hidden rounded-[22px] bg-white/80 p-4 text-left ring-1 ring-slate-900/10 transition-[transform,box-shadow,background-color] duration-micro ease-out hover:-translate-y-0.5 hover:bg-[color:var(--wl-tile)] hover:shadow-[0_18px_40px_-24px_rgba(15,23,42,0.45)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 active:translate-y-0 active:scale-[0.985] sm:min-h-[184px] sm:flex-col sm:items-start sm:gap-3 sm:p-5 dark:bg-white/[0.04] dark:ring-white/10 dark:hover:bg-[color:var(--wl-tile-dark)] dark:focus-visible:outline-sky-300"
    >
      <span
        aria-hidden
        className="flex h-[72px] w-[104px] shrink-0 items-center justify-center rounded-2xl bg-[color:var(--wl-tile)] dark:bg-[color:var(--wl-tile-dark)]"
      >
        {yes ? (
          <span className="relative block h-[60px] w-[92px]">
            <span className="absolute left-[32px] top-[12px]">
              <Prism app="livehuddle" size={30} />
            </span>
            <span className="absolute left-[2px] top-[4px] transition-transform duration-micro group-hover:-translate-x-0.5">
              <Disc size={26} fill="#10b981">
                <span className="size-1.5 rounded-full bg-white/85" />
              </Disc>
            </span>
            <span className="absolute right-[2px] top-[2px] transition-transform duration-micro group-hover:translate-x-0.5">
              <Disc size={24} fill="#f59e0b">
                <span className="size-1.5 rounded-full bg-white/85" />
              </Disc>
            </span>
            <span className="absolute bottom-0 left-[33px] transition-transform duration-micro group-hover:translate-y-0.5">
              <Disc size={26} fill="#0ea5e9">
                <span className="size-1.5 rounded-full bg-white/85" />
              </Disc>
            </span>
          </span>
        ) : (
          <span className="relative block h-[60px] w-[92px]">
            <span className="absolute left-[33px] top-[10px]">
              <Disc size={28} fill="#64748b">
                <span className="size-1.5 rounded-full bg-white/85" />
              </Disc>
            </span>
            <span className="absolute left-[18px] top-[42px] h-[10px] w-[56px] rounded-full bg-slate-900/10 dark:bg-white/10" />
          </span>
        )}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className={`text-[17px] font-semibold leading-tight sm:text-lg ${INK}`}>
          {yes ? 'Yes, make a team' : 'No, just me'}
        </span>
        <span className={`text-[13px] leading-[18px] sm:text-sm ${MUTED}`}>
          {yes ? 'Work together on shared files' : 'Just me for now'}
        </span>
      </span>
      <span
        aria-hidden
        className={`flex size-9 shrink-0 items-center justify-center rounded-full bg-slate-900/[0.06] transition-transform duration-micro group-hover:translate-x-0.5 sm:absolute sm:bottom-5 sm:right-5 dark:bg-white/10 ${INK}`}
      >
        <ArrowIcon size={16} strokeWidth={2.2} />
      </span>
    </button>
  );
}

export function TeamStep({
  teams,
  invitations,
  memberOf,
  onJoined,
  organisations = [],
  made: madeBefore = null,
  onMade,
  onNo,
  now: nowProp,
}: TeamProps) {
  const [openedAt] = useState(() => Date.now());
  const now = nowProp ?? openedAt;
  const { setArt, announce } = useStep();
  const askId = useId();
  const [name, setName] = useState('');
  const [emails, setEmails] = useState('');
  const [link, setLink] = useState(true);
  const [made, setMade] = useState<MadeTeam | null>(madeBefore);
  const [error, setError] = useState<string | null>(null);
  const runs = useMemo(() => organisations.filter((o) => o.role === 'admin'), [organisations]);
  const [orgChoice, setOrgChoice] = useState<string>(NEW_ORGANISATION);
  const [orgName, setOrgName] = useState('');
  const [match, takenBy] = useOrganisationNameCheck(
    orgChoice === NEW_ORGANISATION ? teams.searchOrganisations : undefined,
    orgName,
    runs,
  );
  // With an invitation waiting the step is the invitations and the fields, as it was; else it asks first.
  const [view, setView] = useState<'ask' | 'fields'>(invitations.length ? 'fields' : 'ask');
  const yesRef = useRef<HTMLButtonElement>(null);
  const noRef = useRef<HTMLButtonElement>(null);
  const fields = useRef<HTMLDivElement>(null);
  // Set once the person moves between the question and the fields: only then do the views slide in.
  const [moved, setMoved] = useState(false);
  useEffect(() => {
    if (!moved) return;
    if (view === 'fields') fields.current?.querySelector('input')?.focus({ preventScroll: true });
    else yesRef.current?.focus({ preventScroll: true });
  }, [view, moved]);
  const go = (next: 'ask' | 'fields') => {
    setMoved(true);
    setView(next);
  };
  const arrows = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
    e.preventDefault();
    (e.currentTarget === yesRef.current ? noRef.current : yesRef.current)?.focus();
  };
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
    const typedOrg = orgChoice === NEW_ORGANISATION ? orgName.trim() || null : null;
    const created = await teams.create(
      newTeamInput(
        { name: name.trim(), organisation: typedOrg },
        orgChoice === NEW_ORGANISATION ? null : { id: orgChoice },
        match,
      ),
    );
    if (!created.ok) {
      // Taken since it was checked: the field says so, and Continue now asks to join it.
      if (created.organisation) {
        takenBy(created.organisation);
        announce(ORGANISATION_TAKEN_HINT);
        return false;
      }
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
    const next: MadeTeam = {
      id: created.value.id,
      name: created.value.name,
      invited,
      link: joinLink?.ok ? joinLink.value.url : null,
      asked: typedOrg && match.state === 'taken' ? match.organisation.name : null,
    };
    setMade(next);
    onMade?.(next);
    const said = `${next.name} is ready${invited.length ? `, ${invited.length} invited` : ''}${
      next.asked ? `, waiting for ${next.asked} to approve` : ''
    }.`;
    announce(said);
    if (refused.length) {
      setError(`Couldn’t invite ${refused.join(', ')}. Invite them from the team later.`);
    }
    // Stay a moment on the made team, so its join link can be copied; Continue then moves on.
    return !next.link && refused.length === 0;
  });

  if (made) {
    return (
      <div className="flex animate-fade-in flex-col gap-4">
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
        {made.asked ? (
          <p data-team-asked="" className={`-mt-2 text-sm ${MUTED}`}>
            Waiting for {made.asked} to approve. It works on its own until then.
          </p>
        ) : null}
        {made.link ? <CopyField text={made.link} label="Copy the join link" /> : null}
        {error ? (
          <p role="alert" className="text-sm font-medium text-red-700 dark:text-red-300">
            {error}
          </p>
        ) : null}
      </div>
    );
  }

  if (view === 'ask') {
    return (
      <div
        key="ask"
        role="group"
        aria-labelledby={askId}
        className={`${moved ? 'wl-step-in' : ''} flex flex-col gap-4 sm:gap-5`}
        style={{ '--wl-dir': moved ? -1 : 1 } as CSSProperties}
      >
        <h2
          id={askId}
          className={`text-center text-xl font-semibold tracking-[-0.01em] sm:text-2xl ${INK}`}
        >
          Do you want to create a team?
        </h2>
        <div className="mx-auto grid w-full max-w-[720px] gap-3 sm:grid-cols-2 sm:gap-4">
          <TeamChoice yes choiceRef={yesRef} onPick={() => go('fields')} onKeyDown={arrows} />
          <TeamChoice yes={false} choiceRef={noRef} onPick={() => onNo?.()} onKeyDown={arrows} />
        </div>
        {memberOf > 0 ? (
          <p className={`text-center text-sm ${MUTED}`}>
            You’re already in {memberOf} {memberOf === 1 ? 'team' : 'teams'}. Make another, or go
            on.
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <div
      key="fields"
      ref={fields}
      className={`${moved ? 'wl-step-in' : ''} flex flex-col gap-5`}
      style={{ '--wl-dir': 1 } as CSSProperties}
    >
      {!invitations.length ? (
        <div className="flex items-center justify-between gap-3">
          <h2 className={`text-[15px] font-semibold ${INK}`}>Your new team</h2>
          <button
            type="button"
            onClick={() => go('ask')}
            className={`relative h-11 shrink-0 rounded-lg px-2 text-sm font-semibold underline decoration-slate-400 underline-offset-4 hover:decoration-current sm:h-8 ${INK}`}
          >
            <span className="text-optical-centre">Not now</span>
          </button>
        </div>
      ) : null}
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
      <div className="grid gap-5 lg:grid-cols-6 lg:items-start">
        <div className="lg:col-span-3">
          <GlassField
            label={invitations.length ? 'Or make your own team' : 'Team name'}
            value={name}
            onChange={setName}
            placeholder="Product Design"
            maxLength={TEAM_NAME_MAX}
          />
        </div>
        <div className="flex min-w-0 flex-col gap-3 lg:col-span-3">
          {runs.length ? (
            <div className="flex min-w-0 flex-col gap-[7px]">
              <FieldLabel htmlFor={`${askId}-org`}>Organisation</FieldLabel>
              <select
                id={`${askId}-org`}
                value={orgChoice}
                onChange={(e) => setOrgChoice(e.target.value)}
                className={`h-12 w-full rounded-[14px] bg-white px-3 text-base font-medium ring-1 ring-slate-300 sm:text-[15px] dark:bg-[#151a24] dark:ring-white/15 ${INK}`}
              >
                <option value={NEW_ORGANISATION}>A new organisation</option>
                {runs.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name}
                  </option>
                ))}
              </select>
            </div>
          ) : null}
          {orgChoice === NEW_ORGANISATION ? (
            <GlassField
              label={runs.length ? 'New organisation’s name (optional)' : 'Organisation (optional)'}
              value={orgName}
              onChange={setOrgName}
              placeholder={name.trim() || 'Northwind Ltd'}
              maxLength={ORGANISATION_MAX}
              hint={
                <span
                  data-organisation-match={match.state}
                  aria-live="polite"
                  className={
                    match.state === 'taken'
                      ? 'font-medium text-amber-800 dark:text-amber-300'
                      : undefined
                  }
                >
                  {match.state === 'taken'
                    ? `${ORGANISATION_TAKEN_HINT} Continue asks to join it.`
                    : match.state === 'runs'
                      ? organisationRunsHint(match.organisation.name)
                      : ORGANISATION_HINT}
                </span>
              }
            />
          ) : null}
        </div>
        <div className="lg:col-span-4">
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
        </div>
        <div className="flex flex-col gap-[7px] lg:col-span-2">
          <span className={`text-[13px] font-semibold leading-[18px] ${MUTED}`}>Join link</span>
          <span className="flex h-12 items-center gap-3">
            <Toggle label="Make a join link" on={link} onChange={setLink} />
            <span className={`text-sm ${MUTED}`}>Anyone with it can join</span>
          </span>
        </div>
      </div>
      {error ? (
        <p
          role="alert"
          className="animate-fade-in text-sm font-medium text-red-700 dark:text-red-300"
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}
