'use client';

// Step 3, Connect (liveworkspace/docs/specs/003-accounts/onboarding.md "The flow"): Google Drive's mirror, Google
// sign-in, and notifications in this browser (Add to Home Screen first on an iPhone or iPad). Each is Settings' own
// door: Drive's /drive/connect, Better Auth's link-social and the push registration Settings › Phone Notifications
// makes. Drive and Google leave for Google and come back here, refused or not: a failure says so inline under the
// tiles and never leaves the welcome (Work Tracker 1776). Drive connects any Google account; Google Sign-In only the
// one with the account's own email address, and the tiles say so. Each is a tile of its own, and each is a button in
// the picture too, doing what its tile does.
import { ONBOARDING_TELEMETRY } from '@/lib/explorer/telemetry';
import { useEffect, useState, type ReactNode } from 'react';
import {
  driveConnectUrl,
  driveOutcomeOf,
  DRIVE_OUTCOME_PARAM,
  type DriveReturnOutcome,
} from '@liveworkspace/drive/client';
import { signInRefusal } from '@liveworkspace/sites/sign-in-refusals';
import { ProBadge } from '@liveworkspace/subscription-ui';
import { usePageRestore } from '@liveworkspace/ui';
import { driveTeamFolderName } from '@liveworkspace/drive';
import type { WelcomeDrive } from '@/lib/drive/client';
import type { AccountSignInMethods } from '@liveworkspace/settings-ui';
import {
  currentSubscription,
  HomeScreenGuide,
  phoneCopy,
  phoneSupport,
  readThisDevice,
  registerThisBrowser,
  thisBrowserGuide,
  type HomeScreenSteps,
  type PhoneHost,
  type PhoneSupport,
} from '@liveworkspace/settings-ui/welcome';
import type { ArtItems } from './art';
import { safeDestination } from './destinations';
import { useArtItems, useStep } from './flow-context';
import { BellIcon, DriveMark, GoogleMark, PhoneIcon } from './icons';
import { FAINT, INK, MUTED, Pill, StatusPill, TILE, Toggle } from './ui';
import { useOwnSpaceName } from '@liveworkspace/ui/own-space';

/** Marks a trip out to Google, so coming back reopens the step without "Welcome back". */
export const AWAY_KEY = 'lw-welcome-away';
const markAway = () => {
  try {
    sessionStorage.setItem(AWAY_KEY, '1');
  } catch {
    // Storage off: the banner shows on the way back, nothing worse.
  }
};

/** Google Sign-In's tile line where the address isn't named (a phone, or no address known). A no-break space keeps
 *  the last two words together, so neither is left alone on a line. */
const GOOGLE_TILE_LINE =
  'One-click sign-in with the Google account for your liveworkspace\u00A0email';

/** What the step says when Drive's way back brings a cancel or a failure (`?drive=`). */
export const DRIVE_RETURN_WORDS = {
  cancelled: 'Google Drive wasn’t connected. Connect whenever you’re ready.',
  failed: 'Google Drive couldn’t be connected. Try again in a moment.',
} as const;

/** The refusal Google's way back named (`?error=<code>`), read once and taken off the address, so a reload doesn't
 *  say it again. */
function refusalOnReturn(): string | null {
  if (typeof window === 'undefined') return null;
  const url = new URL(window.location.href);
  const code = url.searchParams.get('error');
  if (!code) return null;
  url.searchParams.delete('error');
  window.history.replaceState(null, '', url.toString());
  return signInRefusal(code, 'link', 'google').body;
}

/** Drive's way back (`?drive=connected|cancelled|failed`), read once as the step opens and taken off the address. Read
 *  in the state's initialiser, not the config effect: an effect that runs again (React's development double run)
 *  would find the address already cleaned and say nothing. */
function driveOutcomeOnReturn(): DriveReturnOutcome | null {
  if (typeof window === 'undefined') return null;
  const outcome = driveOutcomeOf(window.location.search);
  if (outcome) {
    const url = new URL(window.location.href);
    url.searchParams.delete(DRIVE_OUTCOME_PARAM);
    window.history.replaceState(null, '', url.toString());
  }
  return outcome;
}

export type ConnectProps = {
  drive: WelcomeDrive | null;
  /** The account's address, which Google Sign-In's tile names. */
  email?: string | null;
  signInMethods: () => Promise<AccountSignInMethods | null>;
  connectGoogle: () => Promise<boolean>;
  phone: PhoneHost;
  /** Test seams. */
  support?: PhoneSupport;
  here?: () => string;
};

// `pro`: Google Drive on a Free My Work, which the service refuses to connect (drive.md "Pro").
type RowState = 'loading' | 'hidden' | 'off' | 'on' | 'busy' | 'pro';

function Row({
  icon,
  title,
  description,
  control,
  state,
  children,
}: {
  /** What the action shows (checking, off, on): a change cross-fades it. */
  state: string;
  icon: ReactNode;
  title: string;
  description: ReactNode;
  control: ReactNode;
  children?: ReactNode;
}) {
  return (
    // A tile of its own, so the three never read as one control: its icon and action on top on a desktop (the words
    // under them), in one row on a phone, full width.
    <li data-connect-tile="" className={`flex flex-col gap-2 ${TILE}`}>
      <div className="flex items-center gap-3.5 lg:grid lg:grid-cols-[auto_minmax(0,1fr)] lg:gap-x-3 lg:gap-y-3">
        <span
          aria-hidden
          className="flex size-11 shrink-0 items-center justify-center rounded-full bg-white ring-1 ring-slate-900/10 lg:col-start-1 lg:row-start-1 dark:bg-white/[0.07] dark:ring-white/10"
        >
          {icon}
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5 lg:col-span-2 lg:row-start-2">
          <span className={`text-[15px] font-semibold leading-tight ${INK}`}>{title}</span>
          <span className={`text-[13px] leading-[18px] ${MUTED}`}>{description}</span>
        </span>
        <span
          key={state}
          className="flex shrink-0 animate-fade-in items-center lg:col-start-2 lg:row-start-1 lg:justify-self-end"
        >
          {control}
        </span>
      </div>
      {children}
    </li>
  );
}

const hereNow = () => window.location.href;

// Push: on when this browser's subscription is the one the account keeps; hidden when the account sends none.
async function readPushState(
  phone: PhoneHost,
): Promise<{ state: RowState; publicKey: string | null }> {
  const result = await phone.request<{ publicKey: string | null; devices: { id: string }[] }>(
    '/push/devices',
  );
  if (!result.ok || !result.data.publicKey) return { state: 'hidden', publicKey: null };
  const stored = readThisDevice();
  const subscription = stored ? await currentSubscription() : null;
  const mine =
    stored &&
    subscription?.endpoint === stored.endpoint &&
    result.data.devices.some((d) => d.id === stored.id);
  return { state: mine ? 'on' : 'off', publicKey: result.data.publicKey };
}

const TILE_COLUMNS: Record<number, string> = {
  1: 'lg:grid-cols-1',
  2: 'lg:grid-cols-2',
  3: 'lg:grid-cols-3',
};

export function ConnectStep({
  drive,
  email,
  signInMethods,
  connectGoogle,
  phone,
  support: givenSupport,
  here = hereNow,
}: ConnectProps) {
  const { setArt, announce } = useStep();
  const name = useOwnSpaceName();
  // Their own space's id, which Drive's Connect names.
  const [myWork, setMyWork] = useState<string | null>(null);
  const [driveState, setDriveState] = useState<RowState>(drive ? 'loading' : 'hidden');
  const [google, setGoogle] = useState<RowState>('loading');
  const [pushState, setPush] = useState<RowState>('loading');
  const [support, setSupport] = useState<PhoneSupport>(() => givenSupport ?? phoneSupport());
  // A browser without push shows no Notifications row.
  const push: RowState = support === 'unsupported' ? 'hidden' : pushState;
  const [publicKey, setPublicKey] = useState<string | null>(null);
  // Back from Google Sign-In refused (another email address, a cancel, ...): said here, in place.
  const [refused] = useState(refusalOnReturn);
  const [driveReturn] = useState(driveOutcomeOnReturn);
  const [problem, setProblem] = useState<string | null>(refused);
  const [guide, setGuide] = useState<HomeScreenSteps | null>(null);
  const [guideOpen, setGuideOpen] = useState(false);

  // Drive: offered by the deployment, and My Work's sync on already (or just back from Google with it).
  useEffect(() => {
    if (!drive) return;
    let live = true;
    const outcome = driveReturn;
    void drive.client.config().then(async (result) => {
      if (!live) return;
      if (!result.ok || !result.data.enabled) return setDriveState('hidden');
      const space = await drive.myWork();
      // Its own answer, never the config's: a team of theirs may have a sync while My Work has none.
      const sync = space ? await drive.client.teamConnection(space) : null;
      if (!live) return;
      if (!space) return setDriveState('hidden');
      setMyWork(space);
      const answer = sync?.ok && !('view' in sync.data) ? sync.data : null;
      const on = answer?.connected || outcome === 'connected';
      setDriveState(on ? 'on' : answer && !answer.included ? 'pro' : 'off');
      if (outcome === 'connected') announce('Google Drive connected.');
      else if (outcome === 'cancelled' || outcome === 'failed') {
        setProblem(DRIVE_RETURN_WORDS[outcome]);
        announce(DRIVE_RETURN_WORDS[outcome]);
      }
    });
    return () => {
      live = false;
    };
  }, [drive, announce, driveReturn]);

  useEffect(() => {
    if (refused) announce(refused);
  }, [announce, refused]);

  // Google Sign-In: only for an account that can link it (none where the deployment has no Google).
  useEffect(() => {
    let live = true;
    void signInMethods().then((methods) => {
      if (!live) return;
      setGoogle(
        !methods || methods.google === 'off'
          ? 'hidden'
          : methods.google === 'connected'
            ? 'on'
            : 'off',
      );
    });
    return () => {
      live = false;
    };
  }, [signInMethods]);

  // Push: on when this browser's subscription is the one the account keeps.
  useEffect(() => {
    // Unsupported reads as hidden above, with nothing to fetch.
    if (support === 'unsupported') return;
    let live = true;
    void readPushState(phone).then((read) => {
      if (!live) return;
      if (read.publicKey) setPublicKey(read.publicKey);
      setPush(read.state);
    });
    return () => {
      live = false;
    };
  }, [phone, support]);

  useEffect(() => {
    setArt({
      connect: { drive: driveState === 'on', google: google === 'on', push: push === 'on' },
    });
  }, [setArt, driveState, google, push]);

  const turnOnPush = async () => {
    if (!publicKey) return;
    setPush('busy');
    setProblem(null);
    const result = await registerThisBrowser(phone, publicKey);
    if (result.ok) {
      ONBOARDING_TELEMETRY.pick('Connect.Push');
      setPush('on');
      announce('Notifications on in this browser.');
      return;
    }
    setPush('off');
    if (result.reason === 'blocked') setSupport('blocked');
    else {
      const words =
        result.reason === 'register'
          ? phoneCopy.registerFailed
          : phoneCopy.subscribeFailed(result.reason);
      setProblem(words);
      announce(words);
    }
  };

  // Back from Google brings the page as it was left: the button is let go (busy-buttons.md).
  usePageRestore(() => setGoogle((g) => (g === 'busy' ? 'off' : g)));
  const connectGoogleNow = () => {
    ONBOARDING_TELEMETRY.pick('Connect.Google');
    setGoogle('busy');
    markAway();
    void connectGoogle().then((left) => {
      if (left) return;
      setGoogle('off');
      setProblem('Couldn’t reach Google. Try again in a moment.');
    });
  };
  const openGuide = () => {
    setGuide((g) => g ?? thisBrowserGuide());
    setGuideOpen(true);
  };
  const driveUrl =
    drive && myWork
      ? driveConnectUrl(drive.workspaceOrigin, here(), {
          teamId: myWork,
          folderName: driveTeamFolderName(name),
        })
      : null;

  // The picture's satellites: each does what its tile's action does, or says it is done.
  const artItems: ArtItems = {
    ...(driveState === 'off' && driveUrl
      ? {
          drive: {
            label: 'Connect Google Drive',
            run: () => {
              ONBOARDING_TELEMETRY.pick('Connect.Drive');
              markAway();
              window.location.assign(safeDestination(driveUrl));
            },
          },
        }
      : driveState === 'on'
        ? { drive: { label: 'Google Drive is syncing', run: () => {}, disabled: true } }
        : {}),
    ...(google === 'off'
      ? { google: { label: 'Connect Google Sign-In', run: connectGoogleNow } }
      : google === 'on' || google === 'busy'
        ? {
            google: {
              label: google === 'on' ? 'Google Sign-In connected' : 'Connecting Google Sign-In',
              run: () => {},
              disabled: true,
            },
          }
        : {}),
    ...(support === 'needs-install'
      ? { push: { label: 'Add to Home Screen for Notifications', run: openGuide } }
      : push === 'off' && publicKey
        ? { push: { label: 'Turn On Notifications', run: () => void turnOnPush() } }
        : push === 'on' || push === 'busy'
          ? {
              push: {
                label: push === 'on' ? 'Notifications are on' : 'Turning on notifications',
                run: () => {},
                disabled: true,
              },
            }
          : {}),
  };
  useArtItems(artItems);

  const pushControl =
    support === 'needs-install' ? (
      <Pill kind="glass" small onClick={openGuide}>
        Add to Home Screen
      </Pill>
    ) : support === 'blocked' ? (
      <StatusPill ok={false}>Blocked</StatusPill>
    ) : push === 'loading' ? (
      <StatusPill ok={false}>Checking</StatusPill>
    ) : (
      <Toggle
        label="Notifications in This Browser"
        on={push === 'on'}
        disabled={push === 'busy' || push === 'on'}
        onChange={(on) => on && void turnOnPush()}
      />
    );

  // Google's refusal is what the alert says just now.
  const showingRefusal = refused !== null && problem === refused;

  // As many columns as tiles shown on a desktop, so two never leave a gap where a third would be.
  const shown = [driveState, google, push].filter((state) => state !== 'hidden').length;

  return (
    <>
      <ul
        aria-label="What to connect"
        className={`flex flex-col gap-2.5 lg:grid lg:gap-4 ${TILE_COLUMNS[shown] ?? 'lg:grid-cols-3'}`}
      >
        {driveState !== 'hidden' ? (
          <Row
            icon={<DriveMark size={22} />}
            title="Google Drive"
            state={driveState}
            description={
              driveState === 'pro'
                ? `Keep a copy of everything in ${name} in your Drive. Comes with Pro: connect it on ${name}’s People tab once you have it.`
                : `Keep a copy of everything in ${name} in your Drive. Any Google account works.`
            }
            control={
              driveState === 'on' ? (
                <StatusPill ok>Syncing</StatusPill>
              ) : driveState === 'pro' ? (
                <ProBadge form="outline" size="md" />
              ) : driveState === 'loading' ? (
                <StatusPill ok={false}>Checking</StatusPill>
              ) : (
                <Pill
                  kind="glass"
                  small
                  href={driveUrl ?? undefined}
                  onClick={() => {
                    ONBOARDING_TELEMETRY.pick('Connect.Drive');
                    markAway();
                  }}
                >
                  Connect
                </Pill>
              )
            }
          />
        ) : null}
        {google !== 'hidden' ? (
          <Row
            icon={<GoogleMark size={20} />}
            title="Google Sign-In"
            state={google === 'busy' ? 'off' : google}
            description={
              email ? (
                // A phone's tile is too narrow for an address beside Connect: it says which account in words, and
                // the desktop's wider tile names the address, on a line of its own.
                <>
                  <span className="lg:hidden">{GOOGLE_TILE_LINE}</span>
                  <span className="hidden lg:inline">
                    One-click sign-in with the Google account for{' '}
                    <span data-google-email="" className="block break-words">
                      {email}
                    </span>
                  </span>
                </>
              ) : (
                GOOGLE_TILE_LINE
              )
            }
            control={
              google === 'on' ? (
                <StatusPill ok>Connected</StatusPill>
              ) : google === 'loading' ? (
                <StatusPill ok={false}>Checking</StatusPill>
              ) : (
                <Pill kind="glass" small busy={google === 'busy'} onClick={connectGoogleNow}>
                  Connect
                </Pill>
              )
            }
          />
        ) : null}
        {push !== 'hidden' ? (
          <Row
            icon={
              support === 'needs-install' ? (
                <PhoneIcon size={20} className="text-violet-700 dark:text-violet-300" />
              ) : (
                <BellIcon size={20} className="text-violet-700 dark:text-violet-300" />
              )
            }
            title="Notifications"
            state={
              support === 'needs-install' || support === 'blocked'
                ? support
                : push === 'loading'
                  ? 'checking'
                  : 'switch'
            }
            description={
              support === 'needs-install'
                ? 'On iPhone, add liveworkspace to your Home Screen first'
                : support === 'blocked'
                  ? 'Allow them for this site in your browser’s settings'
                  : 'Mentions and replies in this browser'
            }
            control={pushControl}
          />
        ) : null}
      </ul>
      {driveState === 'hidden' && google === 'hidden' && push === 'hidden' ? (
        <p className={`animate-fade-in text-sm ${MUTED}`}>
          Nothing to connect in this browser. You can turn on notifications later in Settings, and
          connect Google Drive on a space’s People tab.
        </p>
      ) : driveState !== 'hidden' || google !== 'hidden' ? (
        <p className={`mt-4 px-1 text-[13px] lg:mt-5 ${FAINT}`}>
          {/* While Google's refusal shows under it, the alert says the same-email rule: the note doesn't repeat it. */}
          {google !== 'hidden' && driveState !== 'hidden'
            ? showingRefusal
              ? 'Drive and Google Sign-In open Google, then bring you back to this step.'
              : 'Drive and Google Sign-In open Google, then bring you back to this step. Signing in with Google needs the Google account with your liveworkspace email; Drive can use any.'
            : google !== 'hidden'
              ? showingRefusal
                ? 'Google Sign-In opens Google, then brings you back to this step.'
                : 'Google Sign-In opens Google, then brings you back to this step. It needs the Google account with your liveworkspace email.'
              : 'Drive opens Google, then brings you back to this step. Any Google account works.'}
        </p>
      ) : null}
      {problem ? (
        <p
          role="alert"
          className="mt-3 animate-fade-in px-1 text-sm font-medium text-red-700 dark:text-red-300"
        >
          {problem}
        </p>
      ) : null}
      {guide ? (
        <HomeScreenGuide open={guideOpen} guide={guide} onClose={() => setGuideOpen(false)} />
      ) : null}
    </>
  );
}
