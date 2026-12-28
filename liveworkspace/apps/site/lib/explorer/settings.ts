'use client';

// The person's synced settings the Explorer on liveworkspace.app follows (liveworkspace/docs/specs/003-accounts/accounts.md
// "Settings"): whether Home's banner is hidden (`homeBanner`, a common setting in the `all` scope, an app's copy from
// before it was shared counting until `all` has one) and whether anonymous events may be sent (`telemetryEnabled`,
// the `all` scope too). One read per
// app a page asks about, shared with the Settings panel (lib/app-settings.ts). A guest has no synced
// settings: Home's banner is then this browser's own choice, and telemetry follows the browser.

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { joinSettings } from '@liveworkspace/settings';
import {
  ONBOARDING_KEY,
  onboardingValue,
  readOnboarding,
  showsSetupCard,
  type OnboardingState,
} from '@liveworkspace/platform-kit/onboarding';
import {
  readSpaceLayouts,
  SPACE_LAYOUTS_KEY,
  withSpaceLayout,
  type SpaceLayouts,
} from '@liveworkspace/settings/space-layouts';
import { APP_ITEMS, type AppName } from '@liveworkspace/sites';
import type { AppScopes } from '@liveworkspace/settings-ui';
import { createWriteLine } from '@liveworkspace/settings-ui/write-line';
import { settingsStore, type AppId } from '@/lib/app-settings';
import { setExplorerConsent, trackHomeBannerOff } from './telemetry';

type ExplorerSettings = {
  // Controlled when known (signed in); undefined lets the Explorer keep the choice in this browser.
  heroHidden: boolean | undefined;
  onHideHero: () => void;
  // The first-run setup when Home shows Finish setting up for it (onboarding.md "Finish setting up, on Home"): due or
  // left part way. Null otherwise, for a guest and until the settings are read.
  setup: OnboardingState | null;
  // Dismiss on that card: marked done, on every device.
  onDismissSetup: () => void;
  // The welcome never opened yet (a sign-up through an app): the Explorer sends the person there once.
  welcomeDue: boolean;
  // Each space's Dashboard layout (one-explorer.md "One set of widgets"), in the account's shared settings: unset for
  // a guest, whose layouts stay in this browser.
  spaceLayouts:
    | {
        layouts: SpaceLayouts | null;
        save: (space: string, columns: readonly (readonly string[])[] | null) => Promise<boolean>;
      }
    | undefined;
};

/** The person's telemetry choice, for the site's emitter (telemetry.ts): read once the page knows who it is for
 *  (`kind`, null while the identity is asked for), so the events that waited go out or are dropped. A guest follows
 *  their choice in the app's storage and the browser; an account its `telemetryEnabled` (the `all` scope, the same
 *  whichever app's settings are read; one read per app, shared with the Settings panel). */
export function useTelemetryConsent(site: AppId, kind: 'account' | 'guest' | null): void {
  useEffect(() => {
    if (kind === null) return;
    if (kind === 'guest') {
      setExplorerConsent(null);
      return;
    }
    let live = true;
    void settingsStore.loadApp(site).then((result) => {
      if (!live) return;
      // Unread, telemetry stays as the apps default it: on unless turned off.
      const all = result.ok ? result.data.all : {};
      setExplorerConsent(all.telemetryEnabled !== false);
    });
    return () => {
      live = false;
    };
  }, [site, kind]);
}

// Finish setting up's state as last read in this browser, per account (Work Tracker 1833's sibling): Home paints the card
// with it while the account's settings are read, so the card never arrives after the first paint and shifts Home.
export const SETUP_LAST_KEY = (who: string) => `liveworkspace:explorer-setup-last:${who}`;

// The layouts' writes, one at a time: each carries the whole map, so an older one landing last would undo a newer.
const layoutLine = createWriteLine();

const still = () => () => {};
function readKept(key: string | null): string | null {
  if (!key) return null;
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function keep(key: string | null, value: unknown): void {
  if (!key) return;
  try {
    localStorage.setItem(key, JSON.stringify(value ?? null));
  } catch {
    // A convenience only.
  }
}

/** `kind`: who the page is for, once known (null while the identity is asked for); `who` the account's id, for what
 *  this browser keeps of its settings. */
export function useExplorerSettings(
  app: AppName,
  kind: 'account' | 'guest' | null,
  who: string | null = null,
): ExplorerSettings {
  const site = APP_ITEMS[app].site as AppId;
  // Kept with the app it was read for, so a page that moves to another app never shows the last one's.
  const [read, setRead] = useState<{ site: AppId; scopes: AppScopes } | null>(null);
  const scopes = read?.site === site ? read.scopes : null;
  const keptKey = kind === 'account' && who ? SETUP_LAST_KEY(who) : null;
  // Read in the browser only (null on the server and in hydration), so the markup always agrees.
  const keptRaw = useSyncExternalStore(
    still,
    () => readKept(keptKey),
    () => null,
  );
  const kept = useMemo(() => {
    try {
      return keptRaw === null ? null : readOnboarding(JSON.parse(keptRaw));
    } catch {
      return null;
    }
  }, [keptRaw]);
  const [keptDismissed, setKeptDismissed] = useState(false);
  // What was changed here before the read landed: laid over it, as a read asked first would bring the old value back.
  const early = useRef<AppScopes['all']>({});
  const storedOnboarding = scopes?.all[ONBOARDING_KEY];
  useEffect(() => {
    if (scopes) keep(keptKey, storedOnboarding);
  }, [scopes, keptKey, storedOnboarding]);

  useTelemetryConsent(site, kind);
  useEffect(() => {
    if (kind !== 'account') return;
    let live = true;
    // The same read as the consent's (the store shares one).
    void settingsStore.loadApp(site).then((result) => {
      if (!live || !result.ok) return;
      const over = early.current;
      early.current = {};
      setRead({ site, scopes: { ...result.data, all: { ...result.data.all, ...over } } });
    });
    return () => {
      live = false;
    };
  }, [site, kind]);

  const onHideHero = useCallback(() => {
    trackHomeBannerOff();
    if (kind !== 'account') return;
    early.current = { ...early.current, homeBanner: false };
    // Shown hidden at once; written so every device, and every app's Home, opens without it. Any app's Settings
    // turns it back on.
    setRead((now) => {
      if (now?.site !== site) return now;
      const all = { ...now.scopes.all, homeBanner: false };
      settingsStore.rememberShared(all);
      return { site, scopes: { ...now.scopes, all } };
    });
    void settingsStore.patchShared({ homeBanner: false }).then((result) => {
      if (result.ok) settingsStore.rememberShared(result.data.all);
    });
  }, [kind, site]);

  const onDismissSetup = useCallback(() => {
    if (kind !== 'account') return;
    // Dismissed before the settings were read: the card this browser kept goes at once, written as done.
    if (read?.site !== site) {
      if (!kept) return;
      const value = onboardingValue({ ...kept, status: 'done' });
      setKeptDismissed(true);
      early.current = { ...early.current, [ONBOARDING_KEY]: value };
      keep(keptKey, value);
      void settingsStore.patchShared({ [ONBOARDING_KEY]: value }).then((result) => {
        if (result.ok) settingsStore.rememberShared(result.data.all);
      });
      return;
    }
    const state = readOnboarding(read.scopes.all[ONBOARDING_KEY]);
    if (!state) return;
    const value = onboardingValue({ ...state, status: 'done' });
    const all = { ...read.scopes.all, [ONBOARDING_KEY]: value };
    settingsStore.rememberShared(all);
    setRead({ site, scopes: { ...read.scopes, all } });
    void settingsStore.patchShared({ [ONBOARDING_KEY]: value }).then((result) => {
      if (result.ok) settingsStore.rememberShared(result.data.all);
    });
  }, [kind, site, read, kept, keptKey]);

  // A layout saved shows at once; written so every device and every app's Explorer opens on it.
  const saveSpaceLayout = useCallback(
    async (space: string, columns: readonly (readonly string[])[] | null) => {
      if (kind !== 'account' || read?.site !== site) return false;
      // The whole map is the setting: written as it stands after this change.
      const value = withSpaceLayout(
        readSpaceLayouts(read.scopes.all[SPACE_LAYOUTS_KEY]),
        space,
        columns,
        Date.now(),
      );
      const all = { ...read.scopes.all, [SPACE_LAYOUTS_KEY]: value };
      settingsStore.rememberShared(all);
      setRead({ site, scopes: { ...read.scopes, all } });
      const wait = layoutLine.turn(SPACE_LAYOUTS_KEY);
      const turn = typeof wait === 'string' ? wait : await wait;
      // A newer save holds this one's layout too, and answers for it.
      if (turn === 'overtaken') return true;
      const result = await settingsStore.patchShared(
        { [SPACE_LAYOUTS_KEY]: value },
        turn === 'leaving' ? { keepalive: true } : undefined,
      );
      layoutLine.sent(SPACE_LAYOUTS_KEY);
      if (result.ok && !layoutLine.busy(SPACE_LAYOUTS_KEY))
        settingsStore.rememberShared(result.data.all);
      return result.ok;
    },
    [kind, site, read],
  );
  const storedLayouts = scopes?.all[SPACE_LAYOUTS_KEY];
  const spaceLayouts = useMemo(
    () =>
      kind === 'account'
        ? { layouts: scopes ? readSpaceLayouts(storedLayouts) : null, save: saveSpaceLayout }
        : undefined,
    [kind, scopes, storedLayouts, saveSpaceLayout],
  );

  const heroHidden =
    kind === 'account' && scopes
      ? joinSettings(scopes.all, scopes.app).homeBanner === false
      : undefined;
  const onboarding =
    kind === 'account' && scopes ? readOnboarding(scopes.all[ONBOARDING_KEY]) : null;
  // Until the read lands, the card as this browser last saw it, so it is there from the first paint.
  const shownOnboarding = scopes ? onboarding : kind === 'account' && !keptDismissed ? kept : null;
  const setup = showsSetupCard(shownOnboarding) ? shownOnboarding : null;
  return {
    heroHidden,
    onHideHero,
    setup,
    onDismissSetup,
    welcomeDue: onboarding?.status === 'due',
    spaceLayouts,
  };
}
