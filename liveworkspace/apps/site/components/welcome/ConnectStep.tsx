'use client';

// Step 3, Connect (liveworkspace/docs/specs/003-accounts/onboarding.md "The flow"): Google Drive's mirror, Google
// sign-in, and notifications in this browser (Add to Home Screen first on an iPhone or iPad). Each is Settings' own
// door: Drive's /drive/connect, Better Auth's link-social and the push registration Settings › Phone Notifications
// makes. Drive and Google leave for Google and come back here.
import { useEffect, useState, type ReactNode } from 'react';
import { driveConnectUrl, driveOutcomeOf, DRIVE_OUTCOME_PARAM } from '@liveworkspace/drive/client';
import type { CloudSyncHost } from '@liveworkspace/settings-ui';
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
import { useStep } from './flow-context';
import { BellIcon, DriveMark, GoogleMark, PhoneIcon } from './icons';
import { FAINT, INK, MUTED, Pill, StatusPill, Toggle } from './ui';

/** Marks a trip out to Google, so coming back reopens the step without "Welcome back". */
export const AWAY_KEY = 'lw-welcome-away';
const markAway = () => {
  try {
    sessionStorage.setItem(AWAY_KEY, '1');
  } catch {
    // Storage off: the banner shows on the way back, nothing worse.
  }
};

export type ConnectProps = {
  drive: CloudSyncHost | null;
  signInMethods: () => Promise<AccountSignInMethods | null>;
  connectGoogle: () => Promise<boolean>;
  phone: PhoneHost;
  /** Test seams. */
  support?: PhoneSupport;
  here?: () => string;
};

type RowState = 'loading' | 'hidden' | 'off' | 'on' | 'busy';

function Row({
  icon,
  title,
  description,
  control,
  children,
}: {
  icon: ReactNode;
  title: string;
  description: ReactNode;
  control: ReactNode;
  children?: ReactNode;
}) {
  return (
    <li className="flex flex-col gap-2 py-3.5 first:pt-0 last:pb-0 lg:py-0">
      <div className="flex items-center gap-3.5">
        <span
          aria-hidden
          className="flex size-11 shrink-0 items-center justify-center rounded-full bg-white ring-1 ring-slate-900/10 dark:bg-white/[0.07] dark:ring-white/10"
        >
          {icon}
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className={`text-[15px] font-semibold leading-tight ${INK}`}>{title}</span>
          <span className={`text-[13px] leading-[18px] ${MUTED}`}>{description}</span>
        </span>
        <span className="flex shrink-0 items-center">{control}</span>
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

export function ConnectStep({
  drive,
  signInMethods,
  connectGoogle,
  phone,
  support: givenSupport,
  here = hereNow,
}: ConnectProps) {
  const { setArt, announce } = useStep();
  const [driveState, setDriveState] = useState<RowState>(drive ? 'loading' : 'hidden');
  const [google, setGoogle] = useState<RowState>('loading');
  const [pushState, setPush] = useState<RowState>('loading');
  const [support, setSupport] = useState<PhoneSupport>(() => givenSupport ?? phoneSupport());
  // A browser without push shows no Notifications row.
  const push: RowState = support === 'unsupported' ? 'hidden' : pushState;
  const [publicKey, setPublicKey] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [guide, setGuide] = useState<HomeScreenSteps | null>(null);
  const [guideOpen, setGuideOpen] = useState(false);

  // Drive: offered by the deployment, and connected already (or just back from Google with it).
  useEffect(() => {
    if (!drive) return;
    let live = true;
    const outcome = driveOutcomeOf(window.location.search);
    if (outcome) {
      const url = new URL(window.location.href);
      url.searchParams.delete(DRIVE_OUTCOME_PARAM);
      window.history.replaceState(window.history.state, '', url.toString());
    }
    void drive.client.config().then((result) => {
      if (!live) return;
      if (!result.ok || !result.data.enabled) return setDriveState('hidden');
      const on = result.data.connected || outcome === 'connected';
      setDriveState(on ? 'on' : 'off');
      if (outcome === 'connected') announce('Google Drive connected.');
    });
    return () => {
      live = false;
    };
  }, [drive, announce]);

  // Google sign-in: only for an account that can link it (none where the deployment has no Google).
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

  const pushControl =
    support === 'needs-install' ? (
      <Pill
        kind="glass"
        small
        onClick={() => {
          setGuide((g) => g ?? thisBrowserGuide());
          setGuideOpen(true);
        }}
      >
        Add to Home Screen
      </Pill>
    ) : support === 'blocked' ? (
      <StatusPill ok={false}>Blocked</StatusPill>
    ) : push === 'loading' ? (
      <StatusPill ok={false}>Checking</StatusPill>
    ) : (
      <Toggle
        label="Notifications in this browser"
        on={push === 'on'}
        disabled={push === 'busy' || push === 'on'}
        onChange={(on) => on && void turnOnPush()}
      />
    );

  return (
    <>
      <ul className="flex flex-col divide-y divide-slate-900/[0.07] lg:grid lg:grid-cols-3 lg:gap-6 lg:divide-y-0 dark:divide-white/[0.08]">
        {driveState !== 'hidden' ? (
          <Row
            icon={<DriveMark size={22} />}
            title="Google Drive"
            description="Keep a copy of all your work in your Drive"
            control={
              driveState === 'on' ? (
                <StatusPill ok>Syncing</StatusPill>
              ) : driveState === 'loading' ? (
                <StatusPill ok={false}>Checking</StatusPill>
              ) : (
                <Pill
                  kind="glass"
                  small
                  href={drive ? driveConnectUrl(drive.workspaceOrigin, here()) : undefined}
                  onClick={markAway}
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
            title="Google sign-in"
            description="Sign in with one click, bring your picture"
            control={
              google === 'on' ? (
                <StatusPill ok>Connected</StatusPill>
              ) : google === 'loading' ? (
                <StatusPill ok={false}>Checking</StatusPill>
              ) : (
                <Pill
                  kind="glass"
                  small
                  busy={google === 'busy'}
                  onClick={() => {
                    setGoogle('busy');
                    markAway();
                    void connectGoogle().then((left) => {
                      if (left) return;
                      setGoogle('off');
                      setProblem('Couldn’t reach Google. Try again in a moment.');
                    });
                  }}
                >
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
        <p className={`text-sm ${MUTED}`}>
          Nothing to connect in this browser. You can connect Drive and notifications later in
          Settings.
        </p>
      ) : driveState !== 'hidden' || google !== 'hidden' ? (
        <p className={`mt-4 text-[13px] lg:mt-5 ${FAINT}`}>
          Drive and Google sign-in open Google, then bring you back to this step.
        </p>
      ) : null}
      {problem ? (
        <p role="alert" className="mt-3 text-sm font-medium text-red-700 dark:text-red-300">
          {problem}
        </p>
      ) : null}
      {guide ? (
        <HomeScreenGuide open={guideOpen} guide={guide} onClose={() => setGuideOpen(false)} />
      ) : null}
    </>
  );
}
