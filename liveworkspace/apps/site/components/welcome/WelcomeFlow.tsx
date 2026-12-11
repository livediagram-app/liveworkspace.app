'use client';

// The first-run setup at /welcome (liveworkspace/docs/specs/003-accounts/onboarding.md; blueprints/onboarding.md "The
// page"): the session and the `onboarding` setting read first (signed out goes to sign in, a failed read or a finished
// setup goes on to `next`), then the stage, its heading and the dock, one screen at a time. Every move writes the
// setting and sends its event; nothing here stands between the person and their work.
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
} from 'react';
import type { BrandApp } from '@liveworkspace/brand';
import { APP_ITEMS } from '@liveworkspace/sites';
import { ONBOARDING_STEPS, type OnboardingState } from '@liveworkspace/settings/onboarding';
import { requestProfileHost, type Profile, type ProfileHost } from '@liveworkspace/settings-ui';
import type { SettingsRequest } from '@liveworkspace/settings-ui/request';
import { appImportHref } from '@liveworkspace/explorer/imports';
import {
  createTeamsHost,
  teamErrorMessage,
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
import { START_KINDS, StageArt, type ArtState } from './art';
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
  SCREEN_APP,
  skip,
  startOver,
  stepIndex,
  STEP_APPS,
  type Move,
  type Screen,
} from './flow-model';
import { ArrowIcon, CheckIcon } from './icons';
import { appGlow, Prism, tint } from './stage-parts';
import { StartStep, startQuery } from './StartStep';
import { invitationLine, TeamStep } from './TeamStep';
import { ToolsStep } from './ToolsStep';
import { FAINT, GLASS, INK, MUTED, Pill } from './ui';
import { wornColour, YouStep } from './YouStep';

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
      profile: Profile | null;
      reduceMotion: boolean;
    };

/** The welcome's ledes, under each heading. */
const LEDES: Record<Exclude<Screen, 'welcome' | 'invited' | 'finish'>, string> = {
  you: 'Your name and colour travel with your cursor, comments and avatar into every app.',
  team: 'A team shares everything it makes. Name it, invite who you work with, or skip and work solo.',
  connect: 'Each one is optional. Connect them now, or any time from Settings.',
  ai: 'Ask, summarise and draft in every app. Use ours, or bring a key from your own provider.',
  tools:
    'One MCP connection for Claude or any assistant, one CLI for your shell. Same account, every app.',
  start: 'Pick an app and a starting point. It opens the moment you finish.',
};

/** How long the finish waits before opening the chosen start. */
const FINISH_OPENS_MS = 2000;

/** The stage's backdrop colours for a screen: its app's glow, or the platform's sky and violet. */
function backdrop(screen: Screen): CSSProperties {
  const app = SCREEN_APP[screen];
  const glow = app ? appGlow(app) : { light: '#0ea5e9', dark: '#8b5cf6' };
  return {
    '--wl-a-soft': tint(glow.light, 0.16),
    '--wl-a-faint': tint(glow.light, 0.1),
    '--wl-ad-soft': tint(glow.dark, 0.3),
    '--wl-ad-faint': tint(glow.dark, 0.16),
  } as CSSProperties;
}

/** The desktop stage's scale: its 1000 × 440 box made smaller when the window is narrow or the heading and dock under
 *  it (`rest`, measured) leave it less room, never larger. */
function useStageScale(rest: React.RefObject<HTMLDivElement | null>): number {
  const [scale, setScale] = useState(1);
  useEffect(() => {
    const fit = () => {
      const under = rest.current?.offsetHeight ?? 360;
      setScale(
        Math.max(
          0.45,
          Math.min(
            1,
            (window.innerWidth - 64) / 1000,
            (window.innerHeight - 92 - under - 28) / 440,
          ),
        ),
      );
    };
    fit();
    window.addEventListener('resize', fit);
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(fit);
    if (rest.current) observer?.observe(rest.current);
    return () => {
      window.removeEventListener('resize', fit);
      observer?.disconnect();
    };
  }, [rest]);
  return scale;
}

/** How far the on-screen keyboard covers the bottom of the page, so the phone's action bar rides above it. */
function useKeyboardInset(): number {
  const [inset, setInset] = useState(0);
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const measure = () =>
      setInset(Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop)));
    vv.addEventListener('resize', measure);
    vv.addEventListener('scroll', measure);
    return () => {
      vv.removeEventListener('resize', measure);
      vv.removeEventListener('scroll', measure);
    };
  }, []);
  return inset;
}

const REDUCE_QUERY = '(prefers-reduced-motion: reduce)';
function subscribeReducedMotion(change: () => void): () => void {
  const query = window.matchMedia(REDUCE_QUERY);
  query.addEventListener('change', change);
  return () => query.removeEventListener('change', change);
}

function useReducedMotionQuery(): boolean {
  return useSyncExternalStore(
    subscribeReducedMotion,
    () => window.matchMedia(REDUCE_QUERY).matches,
    () => false,
  );
}

const ARROW = <ArrowIcon size={17} strokeWidth={2.2} />;

function StepBar({ screen, state }: { screen: Screen; state: OnboardingState }) {
  const current = stepIndex(screen);
  return (
    <ol aria-label="Setup steps" className="hidden items-center gap-2 lg:flex">
      {ONBOARDING_STEPS.map((step, i) => {
        const here = i === current;
        const done = state.done.includes(step);
        const skipped = state.skipped.includes(step);
        const said = here ? 'current step' : done ? 'done' : skipped ? 'skipped' : 'to do';
        return (
          <li
            key={step}
            aria-current={here ? 'step' : undefined}
            className="flex items-center gap-2"
          >
            {i > 0 ? (
              <span aria-hidden className="h-px w-[18px] bg-slate-900/15 dark:bg-white/15" />
            ) : null}
            <span
              className={`flex items-center gap-2 ${
                here ? '' : done ? 'opacity-100' : skipped ? 'opacity-35' : 'opacity-60'
              }`}
            >
              <Prism app={STEP_APPS[i] ?? null} size={here ? 22 : 16} />
              <span className={here ? `text-[13px] font-semibold ${INK}` : 'sr-only'}>
                {STEP_LABELS[step]}
                <span className="sr-only">, {said}</span>
              </span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function Loading() {
  return (
    <div role="status" className="flex flex-1 flex-col items-center justify-center gap-6 px-6">
      <span className="wl-rise">
        <Prism app={null} size={96} />
      </span>
      <span className={`text-[15px] font-semibold ${MUTED}`}>Lighting up your workspace…</span>
      <span
        aria-hidden
        className="h-1 w-40 overflow-hidden rounded-full bg-slate-900/10 dark:bg-white/10"
      >
        <span className="wl-bar block h-full w-2/5 rounded-full bg-slate-900/50 dark:bg-white/60" />
      </span>
    </div>
  );
}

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
      if (!read.ok) return window.location.replace(next.current);
      setExplorerConsent(read.all.telemetryEnabled !== false);
      const state = read.state;
      if (state?.status === 'done' && !again.current) return window.location.replace(next.current);
      let away = false;
      try {
        away = sessionStorage.getItem(AWAY_KEY) === '1';
        sessionStorage.removeItem(AWAY_KEY);
      } catch {
        // Storage off: a trip out to Google shows "Welcome back" on return.
      }
      setBoot({
        kind: 'ready',
        next: next.current,
        state: state ?? { status: 'due', skipped: [], done: [] },
        quiet: again.current && (state === null || state.status === 'done'),
        resumed: isResume(state, again.current) && !away,
        opening: openingScreen(state, again.current),
        invitations: mine?.invitations ?? [],
        memberOf: mine?.teams.length ?? 0,
        profile: profile?.ok ? profile.data : null,
        reduceMotion: read.all.reduceMotion === true,
      });
    })();
  }, [session.state, teams, profileHost]);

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
  const [startApp, setStartApp] = useState<BrandApp>('livediagram');
  const [finishOpens, setFinishOpens] = useState(false);
  const [message, setMessage] = useState('');
  const [joinError, setJoinError] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);
  // When the flow opened: the invitation's days left are counted from here.
  const [openedAt] = useState(() => Date.now());
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  const continueRun = useRef<(() => Promise<boolean>) | null>(null);
  const rest = useRef<HTMLDivElement>(null);
  const scale = useStageScale(rest);
  const keyboard = useKeyboardInset();
  const reduceQuery = useReducedMotionQuery();
  const invitation = boot.invitations[0] ?? null;
  const invited = invitation !== null;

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
    start: { app: 'livediagram', label: START_KINDS.livediagram.label },
  }));

  const ctx = useMemo<StepContext>(
    () => ({
      setContinue: (run) => {
        continueRun.current = run;
      },
      setArt: (patch) => setArtState((a) => ({ ...a, ...patch })),
      announce: (text) => setMessage(text),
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

  const go = useCallback(
    (to: Screen, before: ((s: OnboardingState) => Move)[] = []) => {
      apply([...before, (s) => arrive(s, to)]);
      moved.current = true;
      setResumed(false);
      continueRun.current = null;
      setScreen(to);
    },
    [apply],
  );

  // The opening screen counts as reached (the welcome, or the step it picks up at), once.
  const opened = useRef(false);
  useEffect(() => {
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
    const timer = setTimeout(() => window.location.assign(startHrefFor(startApp)), FINISH_OPENS_MS);
    return () => clearTimeout(timer);
  }, [screen, finishOpens, startApp, startHrefFor]);

  const leaveFor = (href: string) => {
    setLeaving(true);
    window.location.assign(href);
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
  const reduceMotion = boot.reduceMotion || reduceQuery;
  const waiting = progress.skipped.length ? progress.skipped.map((s) => STEP_LABELS[s]) : [];

  const headingText =
    screen === 'welcome'
      ? `Welcome in, ${firstName}.`
      : screen === 'invited' && invitation
        ? `${invitation.teamName} is waiting for you.`
        : screen === 'finish'
          ? `You are all set, ${firstName}.`
          : isStep
            ? `${STEP_TITLES[screen as keyof typeof STEP_TITLES]}.`
            : '';
  const lede =
    screen === 'welcome'
      ? 'Six live apps, one account, and everyone already in the work. Take two minutes to make it yours.'
      : screen === 'invited' && invitation
        ? `${invitation.invitedByName ?? 'Someone'} invited you to their team${
            invitation.organisation ? ` at ${invitation.organisation}` : ''
          }. Join and go straight to their work.`
        : screen === 'finish'
          ? finishOpens
            ? `Every app is lit and ready. ${START_KINDS[startApp].label} is opening in ${startApp}.`
            : 'Every app is lit and ready. Your Home is next.'
          : isStep
            ? LEDES[screen as keyof typeof LEDES]
            : '';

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
            onJoined={(teamId) => void onJoin(teamId)}
          />
        );
      case 'connect':
        return (
          <ConnectStep
            drive={cloudSyncHost()}
            signInMethods={accountSecurity.signInMethods}
            connectGoogle={accountSecurity.connectGoogle}
            phone={{ request, app: 'liveworkspace' }}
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

  return (
    <StepCtx.Provider value={ctx}>
      <div
        className="wl-flow wl-stage relative flex min-h-dvh flex-col"
        style={backdrop(screen)}
        data-reduce-motion={reduceMotion || undefined}
      >
        <header className="relative z-10 flex h-16 shrink-0 items-center justify-between gap-4 px-5 lg:h-[92px] lg:px-9">
          <span className="flex min-w-0 items-center">
            <Wordmark className="max-[380px]:[&_[data-logotype]]:hidden" />
          </span>
          <StepBar screen={screen} state={progress} />
          <span className="flex items-center gap-3">
            {isStep ? (
              <span className={`text-[13px] font-semibold lg:hidden ${MUTED}`}>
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
            isStep ? 'pb-[calc(96px+env(safe-area-inset-bottom))]' : 'pb-10 max-lg:justify-center'
          }`}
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

          {/* The picture: the desktop's stage, and the phone's own drawing. */}
          <div key={`art-${screen}`} className="wl-art-in flex w-full justify-center">
            <div className="hidden lg:block" style={{ width: 1000 * scale, height: 440 * scale }}>
              <div
                style={{
                  width: 1000,
                  height: 440,
                  transform: `scale(${scale})`,
                  transformOrigin: 'top left',
                }}
              >
                <StageArt screen={screen} me={art} phone={false} />
              </div>
            </div>
            <div className="flex w-full max-w-[455px] justify-center lg:hidden">
              {screen === 'tools' ? (
                <StageArt screen={screen} me={art} phone />
              ) : (
                <div className="origin-top scale-100 sm:scale-125 sm:pb-[60px]">
                  <StageArt screen={screen} me={art} phone />
                </div>
              )}
            </div>
          </div>

          <div ref={rest} className="flex w-full flex-col items-center">
            <div
              key={`head-${screen}`}
              className="wl-head-in mt-4 flex max-w-[1200px] flex-col items-center text-center lg:mt-2"
            >
              <h1
                ref={heading}
                tabIndex={-1}
                className={`text-balance text-[32px] font-bold leading-[1.08] tracking-[-0.035em] outline-none sm:text-[44px] lg:text-[56px] ${INK}`}
              >
                {headingText}
              </h1>
              <p
                className={`mt-2.5 max-w-[620px] text-pretty text-base leading-relaxed lg:mt-3 lg:text-lg ${MUTED}`}
              >
                {lede}
              </p>
            </div>

            {screen === 'welcome' ? (
              <div className="mt-7 flex w-full max-w-[360px] flex-col gap-3 sm:w-auto sm:max-w-none sm:flex-row">
                <Pill
                  onClick={() =>
                    go(nextScreen('welcome', invited), [(s) => complete(s, 'welcome')])
                  }
                  after={ARROW}
                >
                  Begin
                </Pill>
                <Pill kind="glass" onClick={onLater} disabled={leaving}>
                  Skip to my work
                </Pill>
              </div>
            ) : null}

            {screen === 'invited' && invitation ? (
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
                  <p role="alert" className="text-sm font-medium text-red-700 dark:text-red-300">
                    {joinError}
                  </p>
                ) : null}
              </div>
            ) : null}

            {screen === 'finish' ? (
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
                {waiting.length ? (
                  <p className={`${GLASS} max-w-[520px] !rounded-2xl px-4 py-3 text-sm ${MUTED}`}>
                    <b className={INK}>
                      {waiting.length === 1
                        ? 'One step is waiting.'
                        : `${waiting.length} steps are waiting.`}
                    </b>{' '}
                    {joinWords(waiting)} {waiting.length === 1 ? 'stays' : 'stay'} dim up top. Home
                    shows one card for {waiting.length === 1 ? 'it' : 'them'}, once.
                  </p>
                ) : null}
              </div>
            ) : null}

            {isStep ? (
              <section
                key={`dock-${screen}`}
                aria-label={`${STEP_LABELS[screen as keyof typeof STEP_LABELS]} choices`}
                className={`${GLASS} wl-dock-in mt-6 w-full max-w-[1120px] p-4 sm:p-5 lg:mt-7 lg:px-6 lg:pb-0 lg:pt-5`}
              >
                {stepBody}
                {/* The actions: the dock's footer on a desktop, a bar in the thumb zone on a phone. */}
                <div
                  className="fixed inset-x-0 z-20 flex items-center gap-2 border-t border-slate-900/10 bg-white/95 px-4 pb-[calc(12px+env(safe-area-inset-bottom))] pt-3 lg:static lg:mt-5 lg:border-slate-900/[0.07] lg:bg-transparent lg:px-0 lg:pb-5 lg:pt-4 dark:border-white/10 dark:bg-[#0b0e15]/95 lg:dark:bg-transparent"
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
                    Saved as you go · {stepNo + 1} of {ONBOARDING_STEPS.length}
                  </span>
                  {stepNo > 0 ? (
                    <Pill kind="ghost" onClick={onBack} className="max-lg:px-3.5">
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
                    {primary}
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
    </StepCtx.Provider>
  );
}

/** "Connect and Your AI", "You, Connect and Your AI". */
function joinWords(words: readonly string[]): string {
  if (words.length <= 1) return words[0] ?? '';
  return `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`;
}
