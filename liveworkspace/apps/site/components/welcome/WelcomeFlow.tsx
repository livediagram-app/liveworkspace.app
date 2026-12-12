'use client';

// The first-run setup at /welcome (liveworkspace/docs/specs/003-accounts/onboarding.md; blueprints/onboarding.md "The
// page"): the session and the `onboarding` setting read first (signed out goes to sign in, a failed read or a finished
// setup goes on to `next`), then the stage, its heading and the dock, one screen at a time. Every move writes the
// setting and sends its event; nothing here stands between the person and their work. A move travels in its direction
// (StepSwap, the dock's AnimatedHeightBox), has its own address (`?step=`) and is remembered for 10 minutes
// (welcome-memory.ts).
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from 'react';
import type { BrandApp } from '@liveworkspace/brand';
import { AnimatedHeightBox } from '@liveworkspace/workbench/components/primitives/AnimatedHeightBox';
import { APP_ITEMS } from '@liveworkspace/sites';
import { ONBOARDING_STEPS, type OnboardingState } from '@liveworkspace/settings/onboarding';
import { requestProfileHost, type Profile, type ProfileHost } from '@liveworkspace/settings-ui';
import type { SettingsRequest } from '@liveworkspace/settings-ui/request';
import { appImportHref } from '@liveworkspace/explorer/imports';
import {
  createTeamsHost,
  teamErrorMessage,
  type OrganisationRef,
  type PendingInvitation,
  type TeamsHost,
} from '@liveworkspace/explorer/new-team';
import { accountApi } from '@/lib/account-api';
import { accountSecurity } from '@/lib/account-security';
import { cloudSyncHost } from '@/lib/drive/client';
import { appOrigin } from '@/lib/explorer/page-app';
import { ONBOARDING_TELEMETRY, setExplorerConsent } from '@/lib/explorer/telemetry';
import {
  readOnboardingSetting,
  STEP_LABELS,
  STEP_TITLES,
  welcomeAgain,
  welcomeHref,
  welcomeNext,
  writeOnboarding,
} from '@/lib/onboarding';
import { setSessionColour, useSession } from '@/lib/session';
import { teamPath } from '@/lib/teams';
import { settingsErrorMessage } from '@/components/settings/settings-ui';
import { Wordmark } from '@/components/Wordmark';
import { START_KINDS, StageArt, type ArtItems, type ArtState } from './art';
import { ReduceMotionCtx } from './art/orbit';
import { AiStep } from './AiStep';
import { AWAY_KEY, ConnectStep } from './ConnectStep';
import { StepCtx, type StepContext } from './flow-context';
import {
  arrive,
  complete,
  firstNameOf,
  initialsOf,
  isResume,
  joinTeam,
  leave,
  nextScreen,
  openingScreen,
  previousScreen,
  primaryLabel,
  skip,
  skippedLine,
  startOver,
  stepIndex,
  type Move,
  type Screen,
} from './flow-model';
import { safeDestination } from './destinations';
import { CheckIcon } from './icons';
import {
  ARROW,
  backdrop,
  FINISH_OPENS_MS,
  LEDES,
  Loading,
  PHONE_BAR_PX,
  useKeyboardInset,
  useReducedMotionQuery,
  useStageScale,
} from './flow-chrome';
import { StartStep, startQuery } from './StartStep';
import { StepSwap } from './step-swap';
import { invitationLine, TeamStep, type MadeTeam } from './TeamStep';
import { ToolsStep } from './ToolsStep';
import { FAINT, GLASS, INK, MUTED, Pill } from './ui';
import { wornColour, YouStep } from './YouStep';
import {
  forgetWelcome,
  moveDirection,
  recallWelcome,
  rememberWelcome,
  stepFromSearch,
  stepHref,
} from './welcome-memory';

const request: SettingsRequest = accountApi;

type Boot =
  | { kind: 'loading' }
  | {
      kind: 'ready';
      /** Where the flow goes on: the safe `next` from the address. */
      next: string;
      state: OnboardingState;
      /** Opened again over a finished setup: moves are not written, so finishing again changes nothing. */
      quiet: boolean;
      resumed: boolean;
      opening: Screen;
      invitations: PendingInvitation[];
      memberOf: number;
      organisations: OrganisationRef[];
      profile: Profile | null;
      reduceMotion: boolean;
      /** Whose flow it is, for the 10-minute memory. */
      account: string;
      /** The Start pick remembered, if any. */
      startApp: BrandApp | null;
    };

export function WelcomeFlow() {
  const session = useSession();
  const [boot, setBoot] = useState<Boot>({ kind: 'loading' });
  const next = useRef('/explorer');
  const again = useRef(false);

  const teams = useMemo<TeamsHost>(() => createTeamsHost(), []);
  const accountName =
    session.state === 'in' ? (session.fullName ?? session.name) || session.name : '';
  const profileHost = useMemo<ProfileHost>(
    () =>
      requestProfileHost(accountApi, {
        accountName,
        onColour: setSessionColour,
        errorMessage: settingsErrorMessage,
      }),
    [accountName],
  );

  const email = session.state === 'in' ? (session.email ?? '') : '';
  // Signed out: to sign in, back here after. Signed in: the setting, the invitations and the profile, together.
  const started = useRef(false);
  useEffect(() => {
    if (session.state === 'checking' || started.current) return;
    const search = window.location.search;
    next.current = welcomeNext(search);
    again.current = welcomeAgain(search);
    if (session.state === 'out') {
      window.location.replace(
        `/sign-in?return=${encodeURIComponent(welcomeHref(next.current, again.current))}`,
      );
      return;
    }
    started.current = true;
    void (async () => {
      const [read, mine, profile] = await Promise.all([
        readOnboardingSetting(),
        teams.myTeams().catch(() => null),
        profileHost.load().catch(() => null),
      ]);
      if (!read.ok) return window.location.replace(safeDestination(next.current));
      setExplorerConsent(read.all.telemetryEnabled !== false);
      const state = read.state;
      if (state?.status === 'done' && !again.current)
        return window.location.replace(safeDestination(next.current));
      let away = false;
      try {
        away = sessionStorage.getItem(AWAY_KEY) === '1';
        sessionStorage.removeItem(AWAY_KEY);
      } catch {
        // Storage off: a trip out to Google shows "Welcome back" on return.
      }
      const account = (profile?.ok ? profile.data?.id : null) || email;
      const quiet = again.current && (state === null || state.status === 'done');
      // Back within 10 minutes: the screen it was left on, with no "Welcome back" (a continuation, not a return).
      const memory = recallWelcome(account);
      const fallback = state ?? { status: 'due', skipped: [], done: [] };
      setBoot({
        kind: 'ready',
        next: next.current,
        state: memory && quiet ? memory.state : fallback,
        quiet,
        resumed: !memory && isResume(state, again.current) && !away,
        opening: memory?.screen ?? openingScreen(state, again.current),
        invitations: mine?.invitations ?? [],
        memberOf: mine?.teams.length ?? 0,
        organisations: mine?.organisations ?? [],
        profile: profile?.ok ? profile.data : null,
        reduceMotion: read.all.reduceMotion === true,
        account,
        startApp: memory?.startApp ?? null,
      });
    })();
  }, [session.state, email, teams, profileHost]);

  if (boot.kind === 'loading' || session.state !== 'in') {
    return (
      <div className="wl-flow wl-stage flex min-h-dvh flex-col" style={backdrop('welcome')}>
        <Loading />
      </div>
    );
  }
  return (
    <Flow
      boot={boot}
      next={boot.next}
      teams={teams}
      profileHost={profileHost}
      accountName={accountName}
      firstName={session.name ? firstNameOf(session.name) : firstNameOf(accountName)}
      picture={session.picture}
      sessionColour={session.colour}
    />
  );
}

type FlowProps = {
  boot: Extract<Boot, { kind: 'ready' }>;
  next: string;
  teams: TeamsHost;
  profileHost: ProfileHost;
  accountName: string;
  firstName: string;
  picture: string | null;
  sessionColour: string | null;
};

export function Flow({
  boot,
  next,
  teams,
  profileHost,
  accountName,
  firstName,
  picture,
  sessionColour,
}: FlowProps) {
  const [screen, setScreen] = useState<Screen>(boot.opening);
  const [progress, setProgress] = useState<OnboardingState>(boot.state);
  const state = useRef(boot.state);
  const [resumed, setResumed] = useState(boot.resumed);
  const [busy, setBusy] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [toolsLive, setToolsLive] = useState(false);
  const [startApp, setStartApp] = useState<BrandApp>(boot.startApp ?? 'livediagram');
  const [finishOpens, setFinishOpens] = useState(false);
  const [message, setMessage] = useState('');
  const [joinError, setJoinError] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);
  // Which way the last move went: 1 forward, -1 back. The step change slides that way.
  const [dir, setDir] = useState<1 | -1>(1);
  const [artItems, setArtItems] = useState<ArtItems | null>(null);
  // A team made on the Team step, shown again on coming back to it.
  const [madeTeam, setMadeTeam] = useState<MadeTeam | null>(null);
  // When the flow opened: the invitation's days left are counted from here.
  const [openedAt] = useState(() => Date.now());
  // The Connect step's hosts, made once: its effects read on each new one, and the flow re-renders as a step's
  // picture changes.
  const [driveHost] = useState(() => cloudSyncHost());
  const phoneHost = useMemo(() => ({ request, app: 'liveworkspace' as const }), []);
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  const continueRun = useRef<(() => Promise<boolean>) | null>(null);
  const rest = useRef<HTMLDivElement>(null);
  const scale = useStageScale(rest);
  const keyboard = useKeyboardInset();
  const reduceQuery = useReducedMotionQuery();
  const invitation = boot.invitations[0] ?? null;
  const invited = invitation !== null;
  const reduceMotion = boot.reduceMotion || reduceQuery;

  const profileName = boot.profile?.name ?? accountName;
  const colour = wornColour(boot.profile?.color ?? sessionColour, profileName);
  const [art, setArtState] = useState<ArtState>(() => ({
    initials: initialsOf(profileName),
    displayName: profileName,
    colour: { value: colour.value, deep: colour.deep, name: colour.name },
    timeLabel: null,
    teamName: '',
    invitees: [],
    invitation: invitation
      ? {
          teamName: invitation.teamName,
          inviter: invitation.invitedByName ?? 'Someone',
          memberCount: invitation.memberCount,
          joined: false,
        }
      : null,
    connect: { drive: false, google: false, push: false },
    ai: { own: false, saved: false },
    tools: { mcp: false, cli: false },
    start: { app: startApp, label: START_KINDS[startApp].label },
  }));

  const ctx = useMemo<StepContext>(
    () => ({
      setContinue: (run) => {
        continueRun.current = run;
      },
      setArt: (patch) => setArtState((a) => ({ ...a, ...patch })),
      announce: (text) => setMessage(text),
      setArtItems,
    }),
    [],
  );

  // A move: the state through each step of it, written once, its events sent.
  const apply = useCallback(
    (moves: ((s: OnboardingState) => Move)[]) => {
      let s = state.current;
      for (const move of moves) {
        const made = move(s);
        s = made.state;
        for (const [action, step] of made.events) ONBOARDING_TELEMETRY.step(action, step);
      }
      state.current = s;
      setProgress(s);
      if (!boot.quiet) void writeOnboarding(s);
    },
    [boot.quiet],
  );

  // Where the flow is now, for the browser's Back and Forward and the 10-minute memory.
  const here = useRef(screen);
  const go = useCallback(
    (to: Screen, before: ((s: OnboardingState) => Move)[] = [], push = true) => {
      apply([...before, (s) => arrive(s, to)]);
      moved.current = true;
      setResumed(false);
      continueRun.current = null;
      setDir(moveDirection(here.current, to));
      if (push && to !== here.current) {
        window.history.pushState({ welcome: to }, '', stepHref(window.location.href, to));
      }
      here.current = to;
      setScreen(to);
    },
    [apply],
  );

  // The opening screen's own address, and the browser's Back and Forward moving between the steps.
  useEffect(() => {
    window.history.replaceState(
      { welcome: boot.opening },
      '',
      stepHref(window.location.href, boot.opening),
    );
  }, [boot.opening]);
  useEffect(() => {
    const popped = () => {
      const to = stepFromSearch(window.location.search) ?? 'welcome';
      if (to !== here.current) go(to, [], false);
    };
    window.addEventListener('popstate', popped);
    return () => window.removeEventListener('popstate', popped);
  }, [go]);

  // Each move is remembered for 10 minutes, for this account; the finish forgets it.
  useEffect(() => {
    if (!boot.account || leaving) return;
    if (screen === 'finish') return forgetWelcome();
    rememberWelcome({ account: boot.account, screen, startApp, state: progress });
  }, [boot.account, screen, startApp, progress, leaving]);

  // The opening screen counts as reached (the welcome, or the step it picks up at), once. A layout effect, so it is
  // sent as the screen is committed: a passive effect can wait past a first press (Begin, Skip to my work), whose
  // own events would then be sent before the screen it was pressed on was counted reached.
  const opened = useRef(false);
  useLayoutEffect(() => {
    if (opened.current) return;
    opened.current = true;
    const s = state.current;
    const made = arrive(s, boot.opening);
    for (const [action, step] of made.events) ONBOARDING_TELEMETRY.step(action, step);
    // Arriving on the welcome writes nothing: a setup due stays due until Begin.
    if (boot.opening !== 'welcome') {
      state.current = made.state;
      setProgress(made.state);
      if (!boot.quiet) void writeOnboarding(made.state);
    }
  }, [boot.opening, boot.quiet]);

  // Each heading takes focus as its screen opens (never on the first, which the page's own load reads).
  useEffect(() => {
    if (!moved.current) return;
    window.scrollTo({ top: 0 });
    heading.current?.focus({ preventScroll: true });
  }, [screen]);

  // The finish opens the chosen start by itself, a moment later.
  const startHrefFor = useCallback(
    (app: BrandApp) => `${appOrigin(app)}${APP_ITEMS[app].newPath}?${startQuery(app)}`,
    [],
  );
  useEffect(() => {
    if (screen !== 'finish' || !finishOpens) return;
    const timer = setTimeout(
      () => window.location.assign(safeDestination(startHrefFor(startApp))),
      FINISH_OPENS_MS,
    );
    return () => clearTimeout(timer);
  }, [screen, finishOpens, startApp, startHrefFor]);

  // Leaving the flow for good (Finish later, Skip to my work, a team joined): nothing to come back to.
  const leaveFor = (href: string) => {
    setLeaving(true);
    forgetWelcome();
    window.location.assign(safeDestination(href));
  };

  const onContinue = async () => {
    if (busy) return;
    setBusy(true);
    const ok = continueRun.current ? await continueRun.current().catch(() => false) : true;
    setBusy(false);
    if (!ok) return;
    if (screen === 'start') {
      setFinishOpens(true);
      go('finish', [(s) => complete(s, 'start')]);
      return;
    }
    go(nextScreen(screen, invited), [(s) => complete(s, screen)]);
  };
  const onSkip = () => {
    if (screen === 'start') setFinishOpens(false);
    go(nextScreen(screen, invited), [(s) => skip(s, screen)]);
  };
  const onBack = () => {
    const prev = previousScreen(screen);
    if (prev) go(prev);
  };
  const onLater = () => {
    apply([(s) => leave(s, screen)]);
    leaveFor(next);
  };
  const onStartOver = () => {
    state.current = startOver();
    go('welcome');
  };
  const onJoin = async (teamId?: string) => {
    if (!invitation) return;
    if (teamId) {
      apply([joinTeam]);
      leaveFor(teamPath(teamId));
      return;
    }
    setJoining(true);
    setJoinError(null);
    const result = await teams.answer(invitation.id, true);
    if (!result.ok) {
      setJoining(false);
      const words = teamErrorMessage(result.error);
      setJoinError(words);
      setMessage(words);
      return;
    }
    setArtState((a) =>
      a.invitation ? { ...a, invitation: { ...a.invitation, joined: true } } : a,
    );
    setMessage(`Joined ${invitation.teamName}.`);
    apply([joinTeam]);
    leaveFor(teamPath(result.value.teamId));
  };

  const importHref = useCallback(
    (source: { id: string; app: BrandApp }) =>
      source.app === 'livediagram'
        ? appImportHref('livediagram', source.id, 'items', null, appOrigin('livediagram'))
        : `${appOrigin(source.app)}${APP_ITEMS[source.app].newPath}?category=team`,
    [],
  );

  const stepNo = stepIndex(screen);
  const isStep = stepNo >= 0;
  const skipped = skippedLine(progress.skipped);

  const headingFor = (s: Screen): string => {
    if (s === 'welcome') return `Welcome in, ${firstName}.`;
    if (s === 'invited') return invitation ? `${invitation.teamName} is waiting for you.` : '';
    if (s === 'finish') return `You are all set, ${firstName}.`;
    return stepIndex(s) >= 0 ? `${STEP_TITLES[s]}.` : '';
  };
  const ledeFor = (s: Screen): string => {
    if (s === 'welcome')
      return 'Six live apps, one account, and everyone already in the work. Take two minutes to make it yours.';
    if (s === 'invited')
      return invitation
        ? `${invitation.invitedByName ?? 'Someone'} invited you to their team${
            invitation.organisation ? ` at ${invitation.organisation}` : ''
          }. Join and go straight to their work.`
        : '';
    if (s === 'finish')
      return finishOpens
        ? `Every app is lit and ready. ${START_KINDS[startApp].label} is opening in ${startApp}.`
        : 'Every app is lit and ready. Your Home is next.';
    return stepIndex(s) >= 0 ? LEDES[s] : '';
  };

  const primary = isStep
    ? primaryLabel(screen, { toolsConnected: toolsLive, startLabel: START_KINDS[startApp].label })
    : '';

  const stepBody = (() => {
    switch (screen) {
      case 'you':
        return (
          <YouStep
            host={profileHost}
            profile={boot.profile}
            accountName={accountName}
            picture={picture}
          />
        );
      case 'team':
        return (
          <TeamStep
            teams={teams}
            invitations={boot.invitations}
            memberOf={boot.memberOf}
            organisations={boot.organisations}
            made={madeTeam}
            onMade={setMadeTeam}
            onNo={onSkip}
            onJoined={(teamId) => void onJoin(teamId)}
          />
        );
      case 'connect':
        return (
          <ConnectStep
            drive={driveHost}
            signInMethods={accountSecurity.signInMethods}
            connectGoogle={accountSecurity.connectGoogle}
            phone={phoneHost}
          />
        );
      case 'ai':
        return <AiStep request={request} />;
      case 'tools':
        return <ToolsStep request={request} onLive={setToolsLive} />;
      case 'start':
        return <StartStep app={startApp} onPick={setStartApp} importHref={importHref} />;
      default:
        return null;
    }
  })();

  // The picture: the desktop's stage, and the phone's own drawing. A leaving copy offers no buttons.
  const pictureFor = (s: Screen, gone: boolean) => {
    const items = gone || s !== screen ? undefined : (artItems ?? undefined);
    return (
      <div className="flex w-full justify-center">
        <div
          className="wl-height hidden lg:block"
          style={{ width: 1000 * scale, height: 440 * scale }}
        >
          <div
            className="wl-ease"
            style={{
              width: 1000,
              height: 440,
              transform: `scale(${scale})`,
              transformOrigin: 'top left',
            }}
          >
            <StageArt screen={s} me={art} phone={false} items={items} />
          </div>
        </div>
        <div className="flex w-full max-w-[455px] justify-center lg:hidden">
          {s === 'tools' ? (
            <StageArt screen={s} me={art} phone items={items} />
          ) : (
            <div className="origin-top scale-100 sm:scale-125 sm:pb-[60px]">
              <StageArt screen={s} me={art} phone items={items} />
            </div>
          )}
        </div>
      </div>
    );
  };

  // The heading, its lede, and the screens' own actions off the steps (the welcome, the invitation, the finish).
  const headFor = (s: Screen, gone: boolean) => (
    <div className="flex w-full flex-col items-center pb-1.5">
      <div className="mt-4 flex max-w-[1200px] flex-col items-center text-center lg:mt-2">
        <h1
          ref={gone ? undefined : heading}
          tabIndex={gone ? undefined : -1}
          className={`text-balance text-[32px] font-bold leading-[1.08] tracking-[-0.035em] outline-none sm:text-[44px] lg:text-[56px] ${INK}`}
        >
          {headingFor(s)}
        </h1>
        <p
          className={`mt-2.5 max-w-[620px] text-pretty text-base leading-relaxed lg:mt-3 lg:text-lg ${MUTED}`}
        >
          {ledeFor(s)}
        </p>
      </div>

      {s === 'welcome' ? (
        <div className="mt-7 flex w-full max-w-[360px] flex-col gap-3 sm:w-auto sm:max-w-none sm:flex-row">
          <Pill
            onClick={() => go(nextScreen('welcome', invited), [(m) => complete(m, 'welcome')])}
            after={ARROW}
          >
            Begin
          </Pill>
          <Pill kind="glass" onClick={onLater} disabled={leaving}>
            Skip to my work
          </Pill>
        </div>
      ) : null}

      {s === 'invited' && invitation ? (
        <div className="mt-7 flex w-full max-w-[360px] flex-col items-center gap-3 sm:max-w-none">
          <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
            <Pill onClick={() => void onJoin()} busy={joining} after={ARROW}>
              {joining ? 'Joining…' : `Join ${invitation.teamName}`}
            </Pill>
            <Pill kind="glass" onClick={() => go('you')}>
              Set up my profile first
            </Pill>
          </div>
          <p className={`text-[13px] ${FAINT}`}>{invitationLine(invitation, openedAt)}</p>
          {joinError ? (
            <p
              role="alert"
              className="animate-fade-in text-sm font-medium text-red-700 dark:text-red-300"
            >
              {joinError}
            </p>
          ) : null}
        </div>
      ) : null}

      {s === 'finish' ? (
        <div className="mt-7 flex w-full max-w-[360px] flex-col items-center gap-5 sm:max-w-none">
          <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
            {finishOpens ? (
              <Pill href={startHrefFor(startApp)} after={ARROW}>
                Open {START_KINDS[startApp].label}
              </Pill>
            ) : null}
            <Pill
              kind={finishOpens ? 'glass' : 'primary'}
              href={next}
              after={finishOpens ? undefined : ARROW}
            >
              Go to Home
            </Pill>
          </div>
          {skipped ? (
            <p
              data-skipped-line=""
              className={`${GLASS} max-w-[520px] !rounded-2xl px-4 py-3 text-sm ${MUTED}`}
            >
              {skipped}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );

  return (
    <StepCtx.Provider value={ctx}>
      <ReduceMotionCtx.Provider value={reduceMotion}>
        <div
          className="wl-flow wl-stage relative flex min-h-dvh flex-col"
          style={{ ...backdrop(screen), '--wl-dir': dir } as CSSProperties}
          data-reduce-motion={reduceMotion || undefined}
        >
          <header className="relative z-10 flex h-16 shrink-0 items-center justify-between gap-4 px-5 lg:h-20 lg:px-9">
            <span className="flex min-w-0 items-center">
              <Wordmark className="max-[380px]:[&_[data-logotype]]:hidden" />
            </span>
            <span className="flex items-center gap-3">
              {isStep ? (
                <span
                  key={`n-${stepNo}`}
                  className={`animate-fade-in text-[13px] font-semibold lg:hidden ${MUTED}`}
                >
                  {stepNo + 1} of {ONBOARDING_STEPS.length}
                </span>
              ) : null}
              {screen !== 'finish' ? (
                <button
                  type="button"
                  onClick={onLater}
                  disabled={leaving}
                  className={`relative h-11 rounded-lg px-1 text-[15px] font-semibold underline decoration-slate-400 underline-offset-[5px] hover:decoration-current disabled:opacity-60 dark:decoration-slate-500 ${INK}`}
                >
                  <span className="text-optical-centre">Finish later</span>
                </button>
              ) : null}
            </span>
          </header>

          <main
            className={`relative flex flex-1 flex-col items-center px-5 lg:px-8 lg:pb-8 ${
              isStep ? 'max-lg:pb-[var(--wl-bar-pad)]' : 'pb-10 max-lg:justify-center'
            }`}
            // On a phone the step's end clears the fixed action bar: its height, the home bar's inset and the keyboard's.
            style={
              isStep
                ? ({
                    '--wl-bar-pad': `calc(${PHONE_BAR_PX + 24 + keyboard}px + env(safe-area-inset-bottom))`,
                  } as CSSProperties)
                : undefined
            }
          >
            {resumed ? (
              <div
                role="status"
                className={`${GLASS} mb-3 flex w-full max-w-[640px] items-center justify-between gap-3 !rounded-2xl px-4 py-2.5 lg:absolute lg:top-0 lg:z-10 lg:w-auto`}
              >
                <span className={`text-sm ${INK}`}>
                  Welcome back, {firstName}. Picking up at{' '}
                  <b>{isStep ? STEP_TITLES[screen as keyof typeof STEP_TITLES] : 'the start'}</b>.
                </span>
                <button
                  type="button"
                  onClick={onStartOver}
                  className={`relative h-11 shrink-0 rounded-lg px-2 text-sm font-semibold underline underline-offset-4 sm:h-8 ${INK}`}
                >
                  <span className="text-optical-centre">Start over</span>
                </button>
              </div>
            ) : null}

            <StepSwap
              id={screen}
              reduce={reduceMotion}
              render={(s, gone) => pictureFor(s as Screen, gone)}
            />

            <div ref={rest} className="flex w-full flex-col items-center">
              <StepSwap
                id={screen}
                reduce={reduceMotion}
                late
                clip
                render={(s, gone) => headFor(s as Screen, gone)}
              />

              {isStep ? (
                <section
                  aria-label={`${STEP_LABELS[screen as keyof typeof STEP_LABELS]} choices`}
                  className={`${GLASS} wl-dock-in mt-6 w-full max-w-[1120px] p-4 sm:p-5 lg:mt-7 lg:px-6 lg:pb-0 lg:pt-5`}
                >
                  {/* The dock stays; its body slides in the way the move went, and its height eases to fit, on a
                      step change and on every change inside a step. Room round the body keeps focus rings unclipped. */}
                  <AnimatedHeightBox
                    viewKey={screen}
                    enter={reduceMotion ? 'fade' : dir > 0 ? 'forward' : 'back'}
                    className="-mx-2 -mt-2 px-2"
                  >
                    <div className="pt-2">{stepBody}</div>
                  </AnimatedHeightBox>
                  {/* The actions: the dock's footer on a desktop, a bar in the thumb zone on a phone. */}
                  <div
                    className="fixed inset-x-0 z-20 flex items-center gap-2 border-t border-slate-900/10 bg-[#f7f8fb] px-4 pb-[calc(12px+env(safe-area-inset-bottom))] pt-3 lg:static lg:mt-5 lg:border-slate-900/[0.07] lg:bg-transparent lg:px-0 lg:pb-5 lg:pt-4 dark:border-white/10 dark:bg-[#05070c] lg:dark:bg-transparent"
                    style={{ bottom: keyboard }}
                  >
                    <span
                      className={`mr-auto hidden items-center gap-2 text-[13px] font-medium lg:flex ${FAINT}`}
                    >
                      <CheckIcon
                        size={14}
                        strokeWidth={2.4}
                        className="text-emerald-700 dark:text-emerald-400"
                      />
                      <span key={`saved-${stepNo}`} className="animate-fade-in">
                        Saved as you go · {stepNo + 1} of {ONBOARDING_STEPS.length}
                      </span>
                    </span>
                    {stepNo > 0 ? (
                      <Pill kind="ghost" onClick={onBack} className="animate-fade-in max-lg:px-3.5">
                        Back
                      </Pill>
                    ) : null}
                    <Pill
                      kind="ghost"
                      onClick={onSkip}
                      className={`max-lg:px-3.5 ${stepNo > 0 ? '' : 'max-lg:mr-auto'}`}
                    >
                      Skip
                    </Pill>
                    <Pill
                      onClick={() => void onContinue()}
                      busy={busy}
                      after={ARROW}
                      className="max-lg:ml-auto max-lg:min-w-0 max-lg:flex-1"
                    >
                      <span key={primary} className="inline-block animate-fade-in">
                        {primary}
                      </span>
                    </Pill>
                  </div>
                </section>
              ) : null}
            </div>
          </main>
          <p aria-live="polite" className="sr-only">
            {message}
          </p>
        </div>
      </ReduceMotionCtx.Provider>
    </StepCtx.Provider>
  );
}
