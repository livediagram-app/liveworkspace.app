'use client';

// The Explorer's telemetry on liveworkspace.app (liveworkspace/docs/specs/008-telemetry/telemetry.md "The Explorer on
// liveworkspace.app"): the reports @liveworkspace/explorer hands its host, sent to the telemetry service the way
// every app sends its own (@liveworkspace/telemetry's batching engine: one batch per app every 10 seconds and on
// page hide, never a request per event). Each event counts for the app the page is filtered to, or for
// liveworkspace.app when it shows All Apps; a Share dialog's for the app of the item it shares. Only the Explorer's
// own events leave (EXPLORER_TELEMETRY_EVENTS), the names the apps' Explorers always sent, so each app's dashboard
// keeps counting them.
//
// The person's choice holds: signed in, their `telemetryEnabled` setting (the `all` scope every app shares, off
// only when set off); a guest, whose choice lives in each app's own browser storage, follows it on the app's own
// address (the same origin, so the same storage the app's editor reads) and sends nothing anywhere when the browser
// asks sites not to track (Global Privacy Control or Do Not Track). Until the setting is read, events wait (a few
// at most) rather than go out unasked.
//
// The Explorer's closed list (@liveworkspace/telemetry/explorer-events) and the batching engine
// (@liveworkspace/telemetry/emitter) are fetched on demand, out of the Explorer's first load
// (liveworkspace/docs/specs/010-site/blueprints/site.md "Performance and limits"): the first event that may go out asks
// for them, and events tracked before they land wait (a few at most) and are checked against the list once it does,
// never sent unchecked. With the person's choice off, nothing is fetched.

import {
  PLATFORM_TELEMETRY_APP,
  type KitTelemetryAction,
  type KitTelemetryType,
  type OnboardingTelemetryAction,
  type OnboardingTelemetryPick,
  type OnboardingTelemetryStep,
  type TelemetrySender,
  type TelemetryWireEvent,
  type WorkspaceTelemetryPick,
} from '@liveworkspace/telemetry';
import type { TelemetryEngine } from '@liveworkspace/telemetry/emitter';
import type {
  HomeTelemetry,
  InboxTelemetry,
  LensTelemetryType,
  OrganiseTelemetry,
  ShareHostTelemetry,
  ViewModeTelemetry,
  WelcomeTelemetryType,
} from '@liveworkspace/explorer';
import type { SettingTelemetryEvent } from '@liveworkspace/settings/catalogue';
import { DEVICE_PREFERENCES } from '@liveworkspace/settings/device';
import { APP_ITEMS, isAppName, type AppName } from '@liveworkspace/sites';
import { pageApp, workspaceOrigin } from './page-app';
import { consentOff } from '@liveworkspace/attribution/consent';
import { rememberAccountTelemetry } from '../consent';

// Next inlines `process.env.NEXT_PUBLIC_*` at build time. On in a production build unless turned off; in
// development only when asked for (the telemetry Worker may not be running).
const ENABLED =
  process.env.NEXT_PUBLIC_TELEMETRY_ENABLED === 'true' ||
  (process.env.NODE_ENV === 'production' && process.env.NEXT_PUBLIC_TELEMETRY_ENABLED !== 'false');
// The service is on this origin (/api/telemetry; the dev server proxies it). On an app's own address (page-app.ts)
// that path is the app's, so events go to liveworkspace.app's in full, which takes every app's.
const SERVICE_URL =
  process.env.NEXT_PUBLIC_TELEMETRY_URL ||
  (pageApp() ? `${workspaceOrigin()}/api/telemetry` : '/api/telemetry');

type Consent = 'unknown' | 'yes' | 'no';

let consent: Consent = 'unknown';
let sender: TelemetrySender = PLATFORM_TELEMETRY_APP;
// Events tracked before the person's choice is known, sent or dropped once it is.
let waiting: Held[] = [];

// The most events held while the person's choice or the telemetry code is on its way: the engine's own buffer
// (TELEMETRY_MAX_BUFFER, a static import of which would bring the engine into the first load).
const HELD_MAX = 25;

type Held = { app: TelemetrySender; category: string; action: string; type: string | null };

// The telemetry code, once fetched: the Explorer's closed list and the engine.
let loaded: {
  isExplorerEvent: (event: TelemetryWireEvent) => boolean;
  engine: TelemetryEngine;
} | null = null;
let loading: Promise<void> | null = null;
// Events waiting for it: the Explorer's still to be checked against its list, the others to be sent.
let unloaded: (Held & { explorer: boolean })[] = [];

/** Fetches the telemetry code (its own chunks, out of the first load), then checks and sends the events that waited
 *  for it. A failed fetch drops them (an Explorer event cannot be checked) and the next event asks again. */
export function loadExplorerTelemetry(): Promise<void> {
  loading ??= Promise.all([
    import('@liveworkspace/telemetry/explorer-events'),
    import('@liveworkspace/telemetry/emitter'),
  ]).then(
    ([events, emitter]) => {
      loaded = {
        isExplorerEvent: events.isExplorerTelemetryEvent,
        engine: emitter.createTelemetryEngine({
          url: SERVICE_URL,
          enabled: ENABLED,
          isOptedIn: () => consent === 'yes',
        }),
      };
      const held = unloaded;
      unloaded = [];
      for (const e of held) {
        if (e.explorer) check(e.app, e.category, e.action, e.type);
        else deliver(e);
      }
    },
    () => {
      loading = null;
      unloaded = [];
    },
  );
  return loading;
}

function hold(event: Held, explorer: boolean) {
  if (unloaded.length < HELD_MAX) unloaded.push({ ...event, explorer });
  void loadExplorerTelemetry();
}

/** Into the engine's batch, or held until the engine lands. */
function deliver(e: Held) {
  if (loaded) loaded.engine.track(e.app, e.category, e.action, e.type);
  else hold(e, false);
}

/** The app an app's events count for on the dashboard (`liveplanner.app`). */
function senderOfApp(app: AppName): TelemetrySender {
  return APP_ITEMS[app].site;
}

/** Who the page's events count for: the app the person came from, or liveworkspace.app in no app (on liveworkspace.app). */
export function setExplorerSender(app: AppName | null) {
  // On an app's own address every event is that app's: the service takes a page's events only for its own origin.
  const host = pageApp();
  if (host) {
    sender = senderOfApp(host);
    return;
  }
  sender = app ? senderOfApp(app) : PLATFORM_TELEMETRY_APP;
}

/** The browser asks sites not to track. */
export function browserOptsOut(): boolean {
  if (typeof navigator === 'undefined') return false;
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
  return nav.globalPrivacyControl === true || nav.doNotTrack === '1';
}

// The app's settings as its editor keeps them in this browser (an app's site is always one of DEVICE_PREFERENCES).
const devicePreferencesKey = (app: AppName) =>
  DEVICE_PREFERENCES[APP_ITEMS[app].site as keyof typeof DEVICE_PREFERENCES].storageKey;

/** A guest's own choice on the app's address: `telemetryEnabled` in the app's settings as kept in this browser, the
 *  key the app's editor reads (unset, unreadable or off this origin reads as on). */
function guestOptsOut(): boolean {
  const host = pageApp();
  if (!host) return false;
  try {
    const raw = localStorage.getItem(devicePreferencesKey(host));
    if (!raw) return false;
    return (JSON.parse(raw) as { telemetryEnabled?: unknown }).telemetryEnabled === false;
  } catch {
    return false;
  }
}

// Whether the page is a guest's. Their choice is read once, then again only when another tab writes it (this tab's
// own Settings hands the new value to setGuestTelemetryChoice), so no event reads storage.
let guest = false;
let guestListening = false;
function listenForGuestChoice() {
  const host = pageApp();
  if (guestListening || !host || typeof window === 'undefined') return;
  guestListening = true;
  const key = devicePreferencesKey(host);
  window.addEventListener('storage', (e) => {
    if (e.key === key && guest) consent = guestConsent();
  });
}

const guestConsent = (): Consent => (browserOptsOut() || guestOptsOut() ? 'no' : 'yes');

/** The person's choice, once known: a signed-in person's `telemetryEnabled` (unset reads as on), or for a guest
 *  null, which follows their choice in the app's storage on its address, and the browser. Events that waited for it
 *  are sent or dropped. */
export function setExplorerConsent(telemetryEnabled: boolean | null) {
  // A signed-in account's setting, kept for the first-touch boot script (lib/consent.ts).
  if (telemetryEnabled !== null) rememberAccountTelemetry(telemetryEnabled);
  guest = telemetryEnabled === null;
  if (guest) listenForGuestChoice();
  consent = guest ? guestConsent() : telemetryEnabled ? 'yes' : 'no';
  release();
}

/** A guest turned telemetry on or off in the app's Settings here: their choice, and still the browser's. */
export function setGuestTelemetryChoice(enabled: boolean) {
  // Off: the first touch and the last-active-day stamp go too (telemetry.md "Consent first").
  if (!enabled) consentOff();
  guest = true;
  listenForGuestChoice();
  consent = enabled && !browserOptsOut() ? 'yes' : 'no';
  release();
}

function release() {
  const held = waiting;
  waiting = [];
  if (consent === 'yes') for (const e of held) deliver(e);
}

// The one emitter. `category` and `action` are literal at every call below, so the dashboards' emitter scan
// (apps/site/app/telemetry/platform-emitters.ts) reads each pair; the type is checked against the Explorer's
// closed list before anything is kept, and waits for the list when it is still on its way.
function track(category: string, action: string, type?: string | null, app = sender) {
  if (!ENABLED || consent === 'no') return;
  if (loaded) return check(app, category, action, type ?? null);
  hold({ app, category, action, type: type ?? null }, true);
}

function check(app: TelemetrySender, category: string, action: string, type: string | null) {
  if (loaded?.isExplorerEvent({ category, action, type })) send(app, category, action, type);
}

function send(app: TelemetrySender, category: string, action: string, type?: string | null) {
  // Off: nothing is kept (the engine would drop it too), and the telemetry code is never fetched for it.
  if (!ENABLED || consent === 'no') return;
  if (consent === 'unknown') {
    if (waiting.length < HELD_MAX) waiting.push({ app, category, action, type: type ?? null });
    return;
  }
  deliver({ app, category, action, type: type ?? null });
}

// ---------- The Explorer's host hooks ------------------------------------------------------------------------

// Home's own reports: a failed read retried, and a card opened from Most Used or Recent or See More followed.
export const trackHome: HomeTelemetry = (action, type) =>
  action === 'Selected' ? track('Home', 'Selected', type) : track('Home', 'Loaded', type);

// The Explorer gave up waiting to know the person (ExplorerShell's bounded wait, or no answer): it shows Try Again
// instead of its placeholders.
export const trackExplorerStalled = () => track('Home', 'Loaded', 'Stalled');

// Folders, default folders, the Trash and team libraries. An event about one item (or one app's default folder)
// counts for that app, whatever the page is filtered to; a folder's for the page's app. An item's team events name
// it by its app's noun, a literal per app so the dashboards read each.
export const trackOrganise: OrganiseTelemetry = (event, type, itemApp) => {
  const app = itemApp && isAppName(itemApp) ? senderOfApp(itemApp) : sender;
  switch (event) {
    case 'Folder·Created':
      return track('Folder', 'Created', type, app);
    case 'Folder·Renamed':
      return track('Folder', 'Renamed', type, app);
    case 'Folder·Moved':
      return track('Folder', 'Moved', type, app);
    case 'Folder·Deleted':
      return track('Folder', 'Deleted', type, app);
    case 'Folder·Changed':
      return track('Folder', 'Changed', type, app);
    case 'Folder·Cleared':
      return track('Folder', 'Cleared', type, app);
    case 'Trash·Restored':
      return track('Trash', 'Restored', type, app);
    case 'Trash·Deleted':
      return track('Trash', 'Deleted', type, app);
    case 'Trash·Cleared':
      return track('Trash', 'Cleared', type, app);
    case 'Team·Added':
      if (itemApp === 'liveplanner') return track('Team', 'Added', 'Project', app);
      if (itemApp === 'livedesign') return track('Team', 'Added', 'Design', app);
      return track('Team', 'Added', 'Document', app);
    case 'Team·Moved':
      if (itemApp === 'liveplanner') return track('Team', 'Moved', 'Project', app);
      if (itemApp === 'livedesign') return track('Team', 'Moved', 'Design', app);
      return track('Team', 'Moved', 'Document', app);
    case 'Team·Removed':
      if (itemApp === 'liveplanner') return track('Team', 'Removed', 'Project', app);
      if (itemApp === 'livedesign') return track('Team', 'Removed', 'Design', app);
      return track('Team', 'Removed', 'Document', app);
  }
};

export const trackWelcome = (type: WelcomeTelemetryType) => track('Home', 'Selected', type);
export const trackWelcomeOpened = () => track('Home', 'Opened', 'Welcome');

export const trackLens = (type: LensTelemetryType) => track('Explorer', 'Selected', type);

export const trackInbox: InboxTelemetry = (action, type) => {
  switch (action) {
    case 'Opened':
      return track('Activity', 'Opened');
    case 'Selected':
      return track('Activity', 'Selected', type);
    case 'Loaded':
      return track('Activity', 'Loaded', type);
    case 'Changed':
      return track('Activity', 'Changed', type);
    case 'Added':
      return track('Activity', 'Added', type);
    case 'Resolved':
      return track('Activity', 'Resolved', type);
  }
};

export const trackViewToggled = (type: ViewModeTelemetry) => track('UI', 'Toggled', type);

export const trackHomeBannerOff = () => track('UI', 'Toggled', 'HomeBannerOff');

// The Share dialog's, for the app of the item it shares (whatever the page is filtered to). A revoked pass counts
// under the item's own noun: liveplanner's Project, the others' Document.
export const trackShare: ShareHostTelemetry = (action, type, item) => {
  const app = isAppName(item.app) ? senderOfApp(item.app) : sender;
  switch (action) {
    case 'Copied':
      return track('UI', 'Copied', type, app);
    case 'Selected':
      return track('UI', 'Selected', type, app);
    case 'Started':
      return track('UI', 'Started', type, app);
    case 'Ended':
      return track('UI', 'Ended', type, app);
    case 'Removed':
      return item.app === 'liveplanner'
        ? track('Project', 'Removed', type, app)
        : track('Document', 'Removed', type, app);
    case 'Shared':
      return item.app === 'liveplanner'
        ? track('Project', 'Shared', type, app)
        : track('Document', 'Shared', type, app);
  }
};

/** A first publish to the Community from an item's Share dialog, by where the item was, in its own app's name. The
 *  tab's other events are the editors' alone (explorer-events.ts is a closed list). */
export function trackPublished(app: AppName, type: string) {
  if (type === 'MyWork') track('Community', 'Published', 'MyWork', senderOfApp(app));
  else track('Community', 'Published', 'SharedSpace', senderOfApp(app));
}

/** For tests: back to the page's first state. */
export function __resetExplorerTelemetry() {
  consent = 'unknown';
  guest = false;
  sender = PLATFORM_TELEMETRY_APP;
  waiting = [];
  unloaded = [];
}

// ---------- Settings changed on liveworkspace.app ------------------------------------------------------------

/** One of an app's settings changed on the settings page or in the app's dialog there, reported in the app's name
 *  as the app's own Settings reports it (@liveworkspace/settings settingChangeEvent: the event comes from the app's
 *  catalogue, the closed list the service takes from liveworkspace.app). Its category and action come from that
 *  catalogue, so the dashboards' emitter scan reads them at their source, each app's Settings catalogue. */
export function trackSetting(app: TelemetrySender, event: SettingTelemetryEvent) {
  send(app, event.category, event.action, event.type);
}

// ---------- The app's own events, on its address ------------------------------------------------------------

/** One of the app's own events, outside the Explorer's list, sent only where the page is on that app's address
 *  (page-app.ts): the service takes the app's whole vocabulary from the app's own origin, and none of it from
 *  liveworkspace.app, so on liveworkspace.app this sends nothing. The person's choice holds as for every event. Its
 *  callers name the category and action at the call (daily-return.ts), for the dashboards' emitter scan. */
export function trackAppEvent(category: string, action: string, type: string | null) {
  const host = pageApp();
  if (!host) return;
  send(senderOfApp(host), category, action, type);
}

// ---------- liveworkspace.app's own events ------------------------------------------------------------------

/** A project kit's step (liveworkspace/docs/specs/004-index/kits.md "Telemetry"), always in liveworkspace.app's own
 *  name, whatever the page's sender: a run is every app's at once. The person's choice holds as for every event. On
 *  an app's own address nothing is sent: the service takes liveworkspace.app's own events only from its origin. */
/** An AI tool connected through the one MCP's consent page (liveworkspace/docs/specs/021-mcp/mcp.md), in
 *  liveworkspace.app's own name: the token it mints is every app's at once. */
/** A token minted on the OAuth pages: for an AI tool (`MCP`) or an app's CLI (`Cli`). */
export function trackMcpTokenCreated(type: 'MCP' | 'Cli' = 'MCP') {
  if (pageApp()) return;
  send(PLATFORM_TELEMETRY_APP, 'Token', 'Created', type);
}

/** The front door's tour (liveworkspace/docs/specs/006-media/tours.md "Telemetry"), in liveworkspace.app's own name; on
 *  an app's own address nothing is sent, as for kits. The shared player says when, this says what. */
export const INTRO_TELEMETRY = {
  opened: (from: 'card' | 'chapter') => {
    if (!pageApp())
      send(PLATFORM_TELEMETRY_APP, 'Intro', 'Opened', from === 'chapter' ? 'Chapter' : 'Card');
  },
  played: () => {
    if (!pageApp()) send(PLATFORM_TELEMETRY_APP, 'Intro', 'Played');
  },
  chapter: () => {
    if (!pageApp()) send(PLATFORM_TELEMETRY_APP, 'Intro', 'Selected', 'Chapter');
  },
  ended: () => {
    if (!pageApp()) send(PLATFORM_TELEMETRY_APP, 'Intro', 'Ended');
  },
  closed: () => {
    if (!pageApp()) send(PLATFORM_TELEMETRY_APP, 'Intro', 'Closed');
  },
  refused: () => {
    if (!pageApp()) send(PLATFORM_TELEMETRY_APP, 'Intro', 'Refused');
  },
};

// The first-run setup's steps (liveworkspace/docs/specs/003-accounts/onboarding.md "Behaviour"), liveworkspace.app's
// own: reached, skipped, completed, and left by Finish later. Only the step's token; the page is liveworkspace.app's.
export const ONBOARDING_TELEMETRY = {
  step: (action: OnboardingTelemetryAction, step: OnboardingTelemetryStep) => {
    if (!pageApp()) send(PLATFORM_TELEMETRY_APP, 'Onboarding', action, step);
  },
  // What was chosen inside a step (owner, 2026-12-12): by kind only, never which template, name or address.
  pick: (type: OnboardingTelemetryPick) => {
    if (!pageApp()) send(PLATFORM_TELEMETRY_APP, 'Onboarding', 'Selected', type);
  },
};

/** The one Explorer's newer controls (one-explorer.md "Telemetry"), liveworkspace.app's own: the Explorer lives only
 *  there now. By control only; on an app's own address (Offline) nothing is sent. */
export function trackWorkspace(type: WorkspaceTelemetryPick) {
  if (!pageApp()) send(PLATFORM_TELEMETRY_APP, 'Workspace', 'Selected', type);
}

export function trackKit(action: KitTelemetryAction, type: KitTelemetryType) {
  if (pageApp()) return;
  send(PLATFORM_TELEMETRY_APP, 'Kit', action, type);
}
