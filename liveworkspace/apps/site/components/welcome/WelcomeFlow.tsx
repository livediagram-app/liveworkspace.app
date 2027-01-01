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
import { usePageRestore } from '@liveworkspace/ui';
import type { BrandApp } from '@liveworkspace/brand';
import { AnimatedHeightBox } from '@liveworkspace/workbench/components/primitives/AnimatedHeightBox';
import { APP_ITEMS } from '@liveworkspace/sites';
import type { OnboardingState } from '@liveworkspace/platform-kit/onboarding';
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
import { accountSecurity, connectGoogleToWelcome } from '@/lib/account-security';
import { welcomeDrive } from '@/lib/drive/client';
import { appOrigin } from '@/lib/explorer/page-app';
import { ONBOARDING_TELEMETRY, setExplorerConsent } from '@/lib/explorer/telemetry';
import {
  flowSteps,
  readOnboardingSetting,
  STEP_LABELS,
  STEP_TITLES,
  welcomeAgain,
  welcomeHref,
  welcomeNext,
  writeOnboarding,
} from '@/lib/onboarding';
import { setSessionColour, useSession } from '@/lib/session';
import { settingsErrorMessage } from '@/components/settings/settings-ui';
import { Wordmark } from '@/components/Wordmark';
import { START_KINDS, type ArtItems, type ArtState } from './art';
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
import { DESTINATION_FALLBACK, safeDestination } from './destinations';
import { CheckIcon } from './icons';
import {
  ARROW,
  backdrop,
  Loading,
  PHONE_BAR_PX,
  useKeyboardInset,
  useReducedMotionQuery,
  useStageScale,
} from './flow-chrome';
import { StartStep, startQuery, type StartTemplate } from './StartStep';
import { FlowHead, StagePicture } from './flow-screens';
import { StepSwap } from './step-swap';
import { useWelcomeHistory } from './welcome-history';
import { TeamStep, type MadeTeam } from './TeamStep';
import { ToolsStep } from './ToolsStep';
import { FAINT, GLASS, INK, MUTED, Pill } from './ui';
import { wornColour, YouStep } from './YouStep';
import { ProStep } from './ProStep';
import { forgetWelcome, moveDirection, recallWelcome, stepHref } from './welcome-memory';
import { spacesHereOf } from '@liveworkspace/explorer/spaces-here';
import { saySpaces } from '@liveworkspace/ui/own-space';

const request: SettingsRequest = accountApi;

/** The person's spaces and invitations, their own space's name said for every step; null when they can't be read. */
const readTeams = (teams: TeamsHost) =>
  teams.myTeams().then(
    (mine) => {
      saySpaces(spacesHereOf(mine));
      return mine;
    },
    () => null,
  );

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
    // A sign-up through an app comes with that app's address: back there after.
    next.current = welcomeNext(search, (href) => {
      const safe = safeDestination(href);
      return safe === DESTINATION_FALLBACK ? null : safe;
    });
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
        readTeams(teams),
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
      email={email}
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
  /** The account's address, which the Connect step's Google Sign-In names. */
  email?: string;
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
  email,
}: FlowProps) {
  const [screen, setScreen] = useState<Screen>(boot.opening);
  const [progress, setProgress] = useState<OnboardingState>(boot.state);
  const state = useRef(boot.state);
  const [resumed, setResumed] = useState(boot.resumed);
  const [busy, setBusy] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const left = useRef(false);
  // Back from where it left for brings the page as it was: its buttons are let go (busy-buttons.md).
  usePageRestore(() => {
    left.current = false;
    setLeaving(false);
  });
  const [toolsLive, setToolsLive] = useState(false);
  // Pro: whether it is on offer (the person on Free), so Continue says Not Now.
  const [proOffered, setProOffered] = useState(true);
  const [startApp, setStartApp] = useState<BrandApp>(boot.startApp ?? 'livediagram');
  // The template chosen on Start once an app is (null: the app's own starting point), and the app whose templates show.
  const [startTemplate, setStartTemplate] = useState<StartTemplate | null>(null);
  const [startFilter, setStartFilter] = useState<BrandApp | null>(null);
  const pickStart = useCallback((app: BrandApp, template: StartTemplate | null) => {
    setStartApp(app);
    setStartTemplate(template);
  }, []);
  const startLabel = startTemplate?.name ?? START_KINDS[startApp].label;
  // Nothing is picked until the person picks (owner, 2026-12-12): Start's button waits for a template.
  const startUnpicked = screen === 'start' && !startTemplate;
  // The finish is reached now only from an old address or the browser's Forward: Start opens its choice itself.
  const finishOpens = false;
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
  const [driveHost] = useState(() => welcomeDrive());
  const phoneHost = useMemo(() => ({ request, app: 'liveworkspace' as const }), []);
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  const continueRun = useRef<(() => Promise<boolean>) | null>(null);
  const keyboard = useKeyboardInset();
  const reduceQuery = useReducedMotionQuery();
  // Invitations joined here leave the list; the welcome carries on (onboarding.md "Invited").
  const [joinedIds, setJoinedIds] = useState<readonly string[]>([]);
  const invitations = useMemo(
    () => boot.invitations.filter((i) => !joinedIds.includes(i.id)),
    [boot.invitations, joinedIds],
  );
  const invitation = invitations[0] ?? null;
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
    ai: { own: false, saved: false, off: false },
    tools: { mcp: false, cli: false },
    start: { app: startApp, label: startLabel, focus: null },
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
  // Whether the person is still on this render's screen: a step's own work (a team being made, an invitation joined)
  // that lands after they moved on or left is kept, without pulling them back.
  const stayed = () => here.current === screen && !left.current;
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

  const browserMove = useCallback((to: Screen) => go(to, [], false), [go]);
  useWelcomeHistory({
    opening: boot.opening,
    here,
    go: browserMove,
    account: boot.account,
    screen,
    startApp,
    progress,
    leaving,
  });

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

  // The chosen start's address, for the finish's Open button.
  const startHrefFor = useCallback(
    (app: BrandApp) => `${appOrigin(app)}${APP_ITEMS[app].newPath}?${startQuery(app)}`,
    [],
  );

  // Leaving the flow for good (Finish later, Skip to my work, a team joined): nothing to come back to.
  const leaveFor = (href: string) => {
    left.current = true;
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
    if (!stayed()) return apply([(s) => complete(s, screen)]);
    // Start is the last step: its choice opens straight away, with no finish screen between (owner, 2026-12-12).
    if (screen === 'start') {
      if (!startTemplate) return;
      ONBOARDING_TELEMETRY.pick(
        /^Blank /.test(startTemplate.name) ? 'Start.Blank' : 'Start.Template',
      );
      apply([(s) => complete(s, 'start'), (s) => arrive(s, 'finish')]);
      leaveFor(startTemplate?.href ?? startHrefFor(startApp));
      return;
    }
    go(nextScreen(screen, invited), [(s) => complete(s, screen)]);
  };
  const onSkip = () => {
    // Skipping Start finishes too, and goes where the welcome was always headed.
    if (screen === 'start') {
      apply([(s) => skip(s, 'start'), (s) => arrive(s, 'finish')]);
      leaveFor(next);
      return;
    }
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
  // Joined: the invitation leaves the list, Team counts as done, and the welcome carries on to the next step.
  const joinedOne = (invitationId: string, teamName: string) => {
    ONBOARDING_TELEMETRY.pick('Team.Joined');
    setJoinedIds((ids) => [...ids, invitationId]);
    setMessage(`Joined ${teamName}.`);
    if (!stayed()) return apply([joinTeam]);
    go(screen === 'invited' ? 'you' : nextScreen(screen, false), [joinTeam]);
  };
  const onJoin = async (joinedHere?: { invitationId: string; teamName: string }) => {
    if (joinedHere) return joinedOne(joinedHere.invitationId, joinedHere.teamName);
    if (!invitation) return;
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
    setJoining(false);
    joinedOne(invitation.id, invitation.teamName);
  };

  const importHref = useCallback(
    (source: { id: string; app: BrandApp }) =>
      source.app === 'livediagram'
        ? appImportHref('livediagram', source.id, 'items', null, appOrigin('livediagram'))
        : // Each source opens its own import in a new knowledgebase (liveknowledge's `/new?import=`).
          `${appOrigin(source.app)}${APP_ITEMS[source.app].newPath}?blank=1&import=${source.id === 'markdown' ? 'markdown-folder' : source.id}`,
    [],
  );

  const stepNo = stepIndex(screen);
  const isStep = stepNo >= 0;
  const scale = useStageScale(isStep);
  const skipped = skippedLine(progress.skipped);

  const primary = !isStep
    ? ''
    : startUnpicked
      ? 'Pick a Starting Point'
      : primaryLabel(screen, { toolsConnected: toolsLive, startLabel, proOffered });

  const stepBody = (() => {
    switch (screen) {
      case 'you':
        return (
          <YouStep
            host={profileHost}
            profile={boot.profile}
            accountName={accountName}
            picture={picture}
            // A space with no name of its own yet takes theirs: the steps after say it.
            onNamed={() => void readTeams(teams)}
          />
        );
      case 'team':
        return (
          <TeamStep
            teams={teams}
            invitations={invitations}
            memberOf={boot.memberOf + joinedIds.length}
            organisations={boot.organisations}
            made={madeTeam}
            onMade={setMadeTeam}
            onNo={onSkip}
            onJoined={(joined) => void onJoin(joined)}
          />
        );
      case 'connect':
        return (
          <ConnectStep
            drive={driveHost}
            email={email || null}
            signInMethods={accountSecurity.signInMethods}
            connectGoogle={connectGoogleToWelcome}
            phone={phoneHost}
          />
        );
      case 'ai':
        return <AiStep request={request} />;
      case 'tools':
        return <ToolsStep request={request} onLive={setToolsLive} />;
      case 'pro':
        return (
          <ProStep
            onOffered={setProOffered}
            beforeCheckout={async () => {
              // Pro done and the flow at Start, saved before the page leaves for the checkout, which comes back here
              // to the address it left (subscription.md "Back from the checkout"): so the welcome opens at Start.
              ONBOARDING_TELEMETRY.pick('Pro.Checkout');
              // Where the flow stands, so the 10-minute memory says Start too (welcome-history.ts).
              here.current = 'start';
              apply([(s) => complete(s, 'pro'), (s) => arrive(s, 'start')]);
              window.history.replaceState(
                { welcome: 'start' },
                '',
                stepHref(window.location.href, 'start'),
              );
              if (!boot.quiet) await writeOnboarding(state.current);
            }}
          />
        );
      case 'start':
        return (
          <StartStep
            app={startApp}
            template={startTemplate}
            onPick={pickStart}
            filter={startFilter}
            onFilter={(a) => {
              if (a) ONBOARDING_TELEMETRY.pick('Start.App');
              setStartFilter(a);
            }}
            onAllTemplates={(href) => {
              // Every template of the app: a new item on its start-with screen, Start done (owner, 2026-12-12).
              ONBOARDING_TELEMETRY.pick('Start.AllTemplates');
              apply([(s) => complete(s, 'start'), (s) => arrive(s, 'finish')]);
              leaveFor(href);
            }}
            importHref={importHref}
          />
        );
      default:
        return null;
    }
  })();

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
                  {stepNo + 1} of {flowSteps().length}
                </span>
              ) : null}
              {screen !== 'finish' ? (
                <button
                  type="button"
                  onClick={onLater}
                  disabled={leaving}
                  className={`relative h-11 rounded-lg px-1 text-[15px] font-semibold underline decoration-slate-400 underline-offset-[5px] hover:decoration-current disabled:opacity-60 dark:decoration-slate-500 ${INK}`}
                >
                  <span className="text-optical-centre">Finish Later</span>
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
                  <span className="text-optical-centre">Start Over</span>
                </button>
              </div>
            ) : null}

            <StepSwap
              id={screen}
              reduce={reduceMotion}
              render={(s, gone) => (
                <StagePicture
                  screen={s as Screen}
                  me={art}
                  scale={scale}
                  // A leaving copy offers no buttons.
                  items={gone || s !== screen ? undefined : (artItems ?? undefined)}
                />
              )}
            />

            <div className="flex w-full flex-col items-center">
              <StepSwap
                id={screen}
                reduce={reduceMotion}
                late
                clip
                render={(s, gone) => (
                  <FlowHead
                    screen={s as Screen}
                    gone={gone}
                    headingRef={heading}
                    firstName={firstName}
                    invitation={invitation}
                    openedAt={openedAt}
                    opens={finishOpens ? { app: startApp, label: startLabel } : null}
                    startHref={startTemplate?.href ?? startHrefFor(startApp)}
                    next={next}
                    skipped={skipped}
                    leaving={leaving}
                    joining={joining}
                    joinError={joinError}
                    onBegin={() =>
                      go(nextScreen('welcome', invited), [(m) => complete(m, 'welcome')])
                    }
                    onLater={onLater}
                    onJoin={() => void onJoin()}
                    onProfileFirst={() => go('you')}
                  />
                )}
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
                        Saved as you go · {stepNo + 1} of {flowSteps().length}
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
                      disabled={startUnpicked}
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
