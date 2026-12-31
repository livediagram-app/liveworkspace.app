'use client';

// Step 5, Team (liveworkspace/docs/specs/003-accounts/onboarding.md "The flow", "Invited"): invitations waiting for the
// person first, each joined in one press; else one question, Do you want to create a team?, as two large tiles: No
// moves on as Skip does, Yes slides into the team's fields (a name, its organisation as New Team names it, people
// invited by address and a join link). Through the Explorer's own teams client (the account API) and New Team's own
// create call, so a team made here is the team Settings and the Explorer show, in the organisation the dialog would put
// it in. The new organisation's name is checked as it is typed, as New Team's is (organisations.md "Organisation names
// are unique"): a taken one makes the team on its own and asks that organisation's admins to add it.
import { ONBOARDING_TELEMETRY } from '@/lib/explorer/telemetry';
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import {
  newTeamInput,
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
import { inviteDaysLeft } from './flow-model';
import { InviteEmailsField, takeEmails, takeProblem } from './InviteEmailsField';
import {
  ArrowIcon,
  BuildingIcon,
  CheckIcon,
  ChevronDownIcon,
  ClockIcon,
  LinkIcon,
  MailIcon,
  ShareIcon,
  UserPlusIcon,
  UsersIcon,
} from './icons';
import { appGlow, Disc, Prism, tint } from './stage-parts';
import { CopyField, FAINT, FieldLabel, GlassField, INK, MUTED, Pill, TILE, Toggle } from './ui';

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
  /** Joined: the welcome carries on to its next step. */
  onJoined: (joined: { invitationId: string; teamName: string }) => void;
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

/** The new organisation field's hint here: left empty, the team stands on its own (organisations.md). */
export const ON_ITS_OWN_HINT =
  'Leave it empty to keep the team on its own, beside your own space. Give it an organisation any time.';

/** The organisation choice's value for a new organisation (else an organisation's id). */
const NEW_ORGANISATION = 'new';

/** A tile's heading: an emerald icon chip, its title and a line under it. */
function TileHead({ icon, title, line }: { icon: ReactNode; title: string; line: string }) {
  return (
    <div className="flex items-center gap-3">
      <span
        aria-hidden
        className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-600/10 text-emerald-700 ring-1 ring-emerald-600/20 dark:bg-emerald-400/10 dark:text-emerald-300 dark:ring-emerald-400/20"
      >
        {icon}
      </span>
      <span className="flex min-w-0 flex-col">
        <span className={`text-[15px] font-semibold leading-tight ${INK}`}>{title}</span>
        <span className={`text-[13px] leading-[18px] ${MUTED}`}>{line}</span>
      </span>
    </div>
  );
}

/** The made team's first tile: a check that pops in, its name, and what was sent or asked. */
function MadeHeader({ made }: { made: MadeTeam }) {
  const sent = made.invited.length;
  return (
    <div className={`flex items-center gap-4 ${TILE}`}>
      <span
        aria-hidden
        className="wl-pop flex size-12 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white shadow-[0_10px_28px_-10px_rgba(5,150,105,0.8)] dark:bg-emerald-500"
      >
        <CheckIcon size={24} strokeWidth={2.6} />
      </span>
      <div className="flex min-w-0 flex-col gap-0.5">
        <p role="status" className={`truncate text-lg font-semibold leading-tight ${INK}`}>
          {made.name} is ready
          {sent ? (
            <span className={`text-[15px] font-medium ${MUTED}`}>
              {' '}
              · {sent} {sent === 1 ? 'invite' : 'invites'} sent
            </span>
          ) : null}
        </p>
        {made.asked ? (
          <p data-team-asked="" className="text-sm font-medium text-amber-800 dark:text-amber-300">
            Waiting for {made.asked} to approve. It works on its own until then.
          </p>
        ) : (
          <p className={`text-sm ${MUTED}`}>You’re its admin. Bring people in below.</p>
        )}
      </div>
    </div>
  );
}

/** The join link to copy, with a share (where the device has one) and an email to send it in. */
function JoinLinkTile({ team, url }: { team: string; url: string }) {
  // Whether the device has a share sheet: read from the browser, false while prerendered.
  const canShare = useSyncExternalStore(
    NO_SUBSCRIBE,
    () => 'share' in navigator,
    () => false,
  );
  const subject = `Join ${team} on liveworkspace`;
  const mail = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(
    `Join ${team} on liveworkspace: ${url}`,
  )}`;
  const action = `flex h-11 items-center gap-2 rounded-xl px-3 text-sm font-semibold ring-1 ring-slate-900/10 transition-colors duration-micro hover:bg-slate-900/[0.04] sm:h-9 dark:ring-white/15 dark:hover:bg-white/[0.06] ${INK}`;
  return (
    <section aria-label="Join Link" className={`flex min-w-0 flex-col gap-3.5 ${TILE}`}>
      <TileHead
        icon={<LinkIcon size={18} />}
        title="Join Link"
        line="Anyone signed in who opens it joins as a member"
      />
      <CopyField text={url} label="Copy the Join Link" />
      <div className="flex flex-wrap items-center gap-2">
        {canShare ? (
          <button
            type="button"
            className={action}
            onClick={() => void navigator.share({ title: subject, url }).catch(() => {})}
          >
            <ShareIcon size={16} />
            Share
          </button>
        ) : null}
        <a href={mail} className={action}>
          <MailIcon size={16} />
          Send by Email
        </a>
        <span className={`ml-auto inline-flex items-center gap-1.5 text-[13px] ${FAINT}`}>
          <ClockIcon size={14} />
          Works for 7 days
        </span>
      </div>
    </section>
  );
}

/** Who was invited by email, each with their initial. */
function InvitedTile({ emails }: { emails: readonly string[] }) {
  return (
    <section aria-label="Invites Sent" className={`flex min-w-0 flex-col gap-3 ${TILE}`}>
      <TileHead
        icon={<MailIcon size={18} />}
        title="Invites Sent"
        line="Each gets an email to join, good for 28 days"
      />
      <ul className="flex flex-wrap gap-2">
        {emails.map((email) => (
          <li
            key={email}
            className={`flex min-w-0 max-w-full items-center gap-2 rounded-full bg-slate-900/[0.04] py-1 pl-1 pr-3 text-[13px] font-medium ring-1 ring-slate-900/10 dark:bg-white/[0.05] dark:ring-white/10 ${INK}`}
          >
            <span
              aria-hidden
              className="flex size-6 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-[11px] font-bold uppercase text-white"
            >
              <span className="text-optical-centre">{email[0]}</span>
            </span>
            <span className="truncate">{email}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The help beside the made team: what to do with the link, what happens for the people it reaches, and where it lives later. */
function NextSteps({ made }: { made: MadeTeam }) {
  const steps: { title: string; body: string }[] = [
    made.link
      ? {
          title: 'Share the link',
          body: 'Copy it into a chat, a message or an email to anyone you want in the team.',
        }
      : {
          title: 'Bring people in',
          body: 'Invite people by email or turn on a join link from the team’s People tab.',
        },
    {
      title: 'They join in one click',
      body: 'Someone signed out signs in or makes a free account first, then comes straight back to join.',
    },
    {
      title: 'Work together live',
      body: 'Everything made in the team is shared with everyone in it, as they work.',
    },
    {
      title: 'Change it any time',
      body: 'Turn the link off, make a new one or invite more people from the team’s People tab.',
    },
  ];
  return (
    <aside
      aria-label="What happens next"
      className="relative flex min-w-0 flex-col gap-4 overflow-hidden rounded-2xl bg-gradient-to-br from-emerald-50 to-white p-4 ring-1 ring-emerald-600/15 lg:p-5 dark:from-emerald-500/[0.08] dark:to-white/[0.02] dark:ring-emerald-400/15"
    >
      <h3 className={`text-[15px] font-semibold ${INK}`}>What Happens Next</h3>
      <ol className="relative flex flex-col gap-4">
        <span
          aria-hidden
          className="absolute bottom-3 left-[13px] top-3 w-px bg-emerald-600/20 dark:bg-emerald-400/20"
        />
        {steps.map((step, i) => (
          <li key={step.title} className="relative flex gap-3">
            <span
              aria-hidden
              className="flex size-7 shrink-0 items-center justify-center rounded-full bg-white text-[13px] font-bold text-emerald-700 ring-1 ring-emerald-600/30 dark:bg-[#10161f] dark:text-emerald-300 dark:ring-emerald-400/30"
            >
              <span className="text-optical-centre">{i + 1}</span>
            </span>
            <span className="flex min-w-0 flex-col gap-0.5 pt-0.5">
              <span className={`text-sm font-semibold leading-tight ${INK}`}>{step.title}</span>
              <span className={`text-[13px] leading-[18px] ${MUTED}`}>{step.body}</span>
            </span>
          </li>
        ))}
      </ol>
    </aside>
  );
}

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
  const [addresses, setAddresses] = useState<string[]>([]);
  const [draft, setDraft] = useState('');
  const [inviteProblem, setInviteProblem] = useState<string | null>(null);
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
    onJoined({ invitationId: invitation.id, teamName: invitation.teamName });
    return null;
  };

  useContinue(async () => {
    if (made || !name.trim()) return true;
    // An address still in the field is added first; one that doesn't look right stops here.
    let invitees = addresses;
    if (draft.trim()) {
      const taken = takeEmails(draft, addresses);
      const problem = takeProblem(taken);
      setAddresses(taken.emails);
      setDraft(taken.rest);
      setInviteProblem(problem);
      if (problem) {
        announce(problem);
        return false;
      }
      invitees = taken.emails;
    }
    setError(null);
    const typedOrg = orgChoice === NEW_ORGANISATION ? orgName.trim() || null : null;
    // A new organisation's field left empty: the team stands on its own, with no organisation (organisations.md).
    const onItsOwn = orgChoice === NEW_ORGANISATION && !typedOrg;
    const created = await teams.create(
      onItsOwn
        ? { name: name.trim(), onItsOwn: true }
        : newTeamInput(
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
    ONBOARDING_TELEMETRY.pick('Team.Created');
    const invited: string[] = [];
    const refused: string[] = [];
    for (const email of invitees) {
      const sent = await teams.invite(created.value.id, { email, role: 'member' });
      (sent.ok ? invited : refused).push(email);
    }
    if (invited.length > 0) ONBOARDING_TELEMETRY.pick('Team.Invited');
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
      <div className="flex flex-col gap-3">
        <div className="grid gap-3 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:gap-4">
          <div className="flex min-w-0 flex-col gap-3">
            <MadeHeader made={made} />
            {made.link ? <JoinLinkTile team={made.name} url={made.link} /> : null}
            {made.invited.length ? <InvitedTile emails={made.invited} /> : null}
          </div>
          <NextSteps made={made} />
        </div>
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
            You are already in {memberOf} {memberOf === 1 ? 'team' : 'teams'}, would you like to
            make another?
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
          <h2 className={`text-[15px] font-semibold ${INK}`}>Your New Team</h2>
          <button
            type="button"
            onClick={() => go('ask')}
            className={`relative h-11 shrink-0 rounded-lg px-2 text-sm font-semibold underline decoration-slate-400 underline-offset-4 hover:decoration-current sm:h-8 ${INK}`}
          >
            <span className="text-optical-centre">Not Now</span>
          </button>
        </div>
      ) : null}
      {invitations.length ? (
        <section aria-label="Invitations waiting for you" className="flex flex-col gap-2">
          <h2 className={`text-[13px] font-semibold ${MUTED}`}>Waiting for You</h2>
          <ul className="flex flex-col gap-2">
            {invitations.map((invitation) => (
              <Invitation key={invitation.id} invitation={invitation} onJoin={join} now={now} />
            ))}
          </ul>
        </section>
      ) : null}
      <div className="grid gap-3 lg:grid-cols-2 lg:items-stretch lg:gap-4">
        <section aria-label="Team" className={`flex min-w-0 flex-col gap-4 ${TILE}`}>
          <TileHead
            icon={<UsersIcon size={18} />}
            title={invitations.length ? 'Or Make Your Own Team' : 'Team'}
            line="What it’s called and the organisation it’s in"
          />
          <GlassField
            label="Team Name"
            value={name}
            onChange={setName}
            placeholder="Product Design"
            maxLength={TEAM_NAME_MAX}
          />
          {runs.length ? (
            <div className="flex min-w-0 flex-col gap-[7px]">
              <FieldLabel htmlFor={`${askId}-org`}>Organisation</FieldLabel>
              <div className="relative">
                <BuildingIcon
                  size={16}
                  className={`pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 ${FAINT}`}
                />
                <select
                  id={`${askId}-org`}
                  value={orgChoice}
                  onChange={(e) => setOrgChoice(e.target.value)}
                  className={`h-12 w-full cursor-pointer appearance-none truncate rounded-[14px] bg-white pl-10 pr-10 text-base font-medium outline-none ring-1 ring-slate-300 transition-shadow hover:ring-slate-400 focus-visible:ring-2 focus-visible:ring-sky-600 sm:text-[15px] dark:bg-white/[0.06] dark:[color-scheme:dark] dark:ring-white/15 dark:hover:ring-white/25 dark:focus-visible:ring-sky-300 ${INK}`}
                >
                  <option value={NEW_ORGANISATION}>A New Organisation</option>
                  {runs.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.name}
                    </option>
                  ))}
                </select>
                <ChevronDownIcon
                  size={16}
                  className={`pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 ${FAINT}`}
                />
              </div>
            </div>
          ) : null}
          {orgChoice === NEW_ORGANISATION ? (
            <GlassField
              label={runs.length ? 'New Organisation’s Name (Optional)' : 'Organisation (Optional)'}
              value={orgName}
              onChange={setOrgName}
              placeholder="Northwind Ltd"
              maxLength={ORGANISATION_MAX}
              lead={runs.length ? undefined : <BuildingIcon size={16} />}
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
                      : ON_ITS_OWN_HINT}
                </span>
              }
            />
          ) : null}
        </section>
        <section aria-label="People" className={`flex min-w-0 flex-col gap-4 ${TILE}`}>
          <TileHead
            icon={<UserPlusIcon size={18} />}
            title="People"
            line="Who works in it with you"
          />
          <InviteEmailsField
            emails={addresses}
            onEmails={setAddresses}
            draft={draft}
            onDraft={setDraft}
            problem={inviteProblem}
            onProblem={setInviteProblem}
          />
          <div className="mt-auto flex items-center gap-3 border-t border-slate-900/10 pt-4 dark:border-white/10">
            <span
              aria-hidden
              className={`flex size-9 shrink-0 items-center justify-center rounded-xl bg-slate-900/[0.05] dark:bg-white/[0.06] ${MUTED}`}
            >
              <LinkIcon size={17} />
            </span>
            <span className="flex min-w-0 flex-1 flex-col">
              <span className={`text-[15px] font-semibold leading-tight ${INK}`}>Join Link</span>
              <span className={`text-[13px] leading-[18px] ${MUTED}`}>
                Anyone with the unique invitation link can join
              </span>
            </span>
            <Toggle label="Make a Join Link" on={link} onChange={setLink} />
          </div>
        </section>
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

const NO_SUBSCRIBE = () => () => {};
