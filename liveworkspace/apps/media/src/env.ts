import { serviceKeys } from '@liveworkspace/api-kit/service-keys';
import type { App } from '@liveworkspace/index-client';
import { MEDIA_APPS, type MediaApp } from '@liveworkspace/media';
import { withoutTrailingSlashes } from '@liveworkspace/api-schema/url-slashes';
import type { SubscriptionFetcher } from '@liveworkspace/subscription';

export interface Env {
  // The service's off switch: "false", "0" or "off" answers every route as missing. Unset is on.
  MEDIA_ENABLED?: string;
  MEDIA_DB: D1Database;
  // The images' bytes, keyed by image id. Optional so the service answers 503 rather than crash
  // without one.
  MEDIA?: R2Bucket;
  // The per-owner bytes cap across every app, as a decimal string. Unset, blank, 0 or garbage is no cap. Images are
  // never capped by how many (owner, 2026-12-06).
  IMAGE_MAX_BYTES_PER_OWNER?: string;
  // The same for walkthroughs (liveworkspace/docs/specs/006-media/walkthroughs.md "Limits"): media and events together.
  WALKTHROUGH_MAX_PER_OWNER?: string;
  WALKTHROUGH_MAX_BYTES_PER_OWNER?: string;
  // Each app's Worker secret (wrangler secret put), proving a caller is that app's own Worker. Unset
  // means that app can't use the service, and the sweep doesn't wait for it.
  MEDIA_KEY_LIVEDIAGRAM?: string;
  MEDIA_KEY_LIVEPLANNER?: string;
  MEDIA_KEY_LIVEDOCUMENTS?: string;
  MEDIA_KEY_LIVEDESIGN?: string;
  MEDIA_KEY_LIVEHUDDLE?: string;
  MEDIA_KEY_LIVEKNOWLEDGE?: string;
  MEDIA_KEY_LIVESITES?: string;
  MEDIA_KEY_LIVEPEOPLE?: string;
  // The data export's service (liveworkspace/docs/specs/003-accounts/data-export.md): with X-Media-App: export, it
  // reads an owner's gallery and an image's bytes, nothing else.
  MEDIA_KEY_EXPORT?: string;
  // Send Feedback's capture (liveworkspace/docs/specs/007-community/feedback.md): the Community Worker's
  // FEEDBACK_MEDIA_KEY, which only uploads, as liveplanner.app.
  MEDIA_KEY_COMMUNITY?: string;
  // Previews (liveworkspace/docs/specs/006-media/previews.md). The index, asked who may see an item: its service binding (a
  // Worker's fetch to another Worker's route on its own zone isn't routed to it), else INDEX_URL.
  INDEX?: Fetcher;
  INDEX_URL?: string;
  // Deleted teams (library/deleted-teams.ts): accounts, asked once a day which teams are gone, through its service
  // binding, with the key the two share (accounts' ACCOUNTS_KEY_MEDIA). Either unset, every team's Library stays.
  ACCOUNTS?: Fetcher;
  ACCOUNTS_KEY_MEDIA?: string;
  // Pictures follow their file (picture-moves/): the index's INDEX_KEY_MEDIA, with which the index says files moved and
  // this service asks it, through the INDEX binding, which and where to. Unset, pictures stay where they are.
  // Also what proves the visitor whose wrong share codes the index counts (previews/access.ts): unset, a wrong code at
  // a preview door counts against no one. The index also passes on, with it, accounts' word about a person's own space
  // (own-space/route.ts).
  INDEX_KEY_MEDIA?: string;
  // Pro (liveworkspace/docs/specs/019-subscription/subscription.md): the four vars `subscriptionClientOf(env,
  // 'liveworkspace.app')` reads. PRO_ENABLED is the flag (`true`, `1` or `on`; unset is off, and nothing asks the
  // service); SUBSCRIPTION_KEY is the platform Workers' secret on the subscription service, the same value as its
  // SUBSCRIPTION_KEY_LIVEWORKSPACE; SUBSCRIPTION_URL names a service that is not production's; SUBSCRIPTION is the
  // service binding, the public route when it is absent.
  PRO_ENABLED?: string;
  SUBSCRIPTION_KEY?: string;
  SUBSCRIPTION_URL?: string;
  SUBSCRIPTION?: SubscriptionFetcher;
  // Telemetry (liveworkspace/docs/specs/006-media/media.md "Telemetry"): the service counts its own crashes and storage
  // outages under the app that called it. TELEMETRY is the telemetry Worker's service binding (a Worker's fetch to
  // another Worker's route on its own zone isn't routed to it), TELEMETRY_URL its public route, the fallback; each
  // TELEMETRY_KEY_<APP> is that app's key on it, the same value as the app's api TELEMETRY_KEY. An app without its key
  // isn't counted.
  TELEMETRY?: Fetcher;
  TELEMETRY_URL?: string;
  TELEMETRY_KEY_LIVEDIAGRAM?: string;
  TELEMETRY_KEY_LIVEPLANNER?: string;
  TELEMETRY_KEY_LIVEDOCUMENTS?: string;
  TELEMETRY_KEY_LIVEDESIGN?: string;
  TELEMETRY_KEY_LIVEHUDDLE?: string;
  TELEMETRY_KEY_LIVEKNOWLEDGE?: string;
  TELEMETRY_KEY_LIVESITES?: string;
  TELEMETRY_KEY_LIVEPEOPLE?: string;
  // Where each app answers its export door (`<origin>/api/internal/items/:id/export`), called with that app's
  // media key. Unset, that app's items have no previews.
  APP_ORIGIN_LIVEDIAGRAM?: string;
  APP_ORIGIN_LIVEPLANNER?: string;
  APP_ORIGIN_LIVEDOCUMENTS?: string;
  APP_ORIGIN_LIVEDESIGN?: string;
  APP_ORIGIN_LIVEHUDDLE?: string;
  APP_ORIGIN_LIVEKNOWLEDGE?: string;
  APP_ORIGIN_LIVESITES?: string;
  APP_ORIGIN_LIVEPEOPLE?: string;
}

const KEY_OF: Record<MediaApp, keyof Env> = {
  'livediagram.app': 'MEDIA_KEY_LIVEDIAGRAM',
  'liveplanner.app': 'MEDIA_KEY_LIVEPLANNER',
  'livedocuments.app': 'MEDIA_KEY_LIVEDOCUMENTS',
  'livedesign.app': 'MEDIA_KEY_LIVEDESIGN',
  'livehuddle.app': 'MEDIA_KEY_LIVEHUDDLE',
  'liveknowledge.app': 'MEDIA_KEY_LIVEKNOWLEDGE',
  'livesites.app': 'MEDIA_KEY_LIVESITES',
  'livepeople.app': 'MEDIA_KEY_LIVEPEOPLE',
};

export function appKey(env: Env, app: MediaApp): string | undefined {
  const key = env[KEY_OF[app]];
  return typeof key === 'string' && key.trim() !== '' ? key : undefined;
}

/** The keys a call from `app` may carry: its key, and its `_NEXT` while a rotation runs (service-keys.md). */
export function appKeys(env: Env, app: MediaApp): string[] {
  return serviceKeys(env, KEY_OF[app]);
}

// The apps that can use the service: those given a key.
export function keyedApps(env: Env): MediaApp[] {
  return MEDIA_APPS.filter((app) => appKey(env, app));
}

const OFF = new Set(['false', '0', 'off']);

export function mediaEnabled(env: Pick<Env, 'MEDIA_ENABLED'>): boolean {
  return !OFF.has(env.MEDIA_ENABLED?.trim().toLowerCase() ?? '');
}

// A cap from a [vars] entry, or null for none.
export function parsePositiveCap(raw: string | undefined): number | null {
  if (!raw) return null;
  const n = Number.parseInt(raw, 10);
  return Number.isFinite(n) && n > 0 ? n : null;
}

// ---------- Previews: an index app, as this service names it ------------------------------------------------------

const MEDIA_APP_OF: Record<App, MediaApp> = {
  livediagram: 'livediagram.app',
  liveplanner: 'liveplanner.app',
  livedocuments: 'livedocuments.app',
  livedesign: 'livedesign.app',
  livehuddle: 'livehuddle.app',
  liveknowledge: 'liveknowledge.app',
  livesites: 'livesites.app',
  livepeople: 'livepeople.app',
};

const ORIGIN_OF: Record<App, keyof Env> = {
  livediagram: 'APP_ORIGIN_LIVEDIAGRAM',
  liveplanner: 'APP_ORIGIN_LIVEPLANNER',
  livedocuments: 'APP_ORIGIN_LIVEDOCUMENTS',
  livedesign: 'APP_ORIGIN_LIVEDESIGN',
  livehuddle: 'APP_ORIGIN_LIVEHUDDLE',
  liveknowledge: 'APP_ORIGIN_LIVEKNOWLEDGE',
  livesites: 'APP_ORIGIN_LIVESITES',
  livepeople: 'APP_ORIGIN_LIVEPEOPLE',
};

// Where an app's export door is, with the key it takes, or null when either is not configured.
export function appDoor(env: Env, app: App): { origin: string; key: string } | null {
  const origin = env[ORIGIN_OF[app]];
  const key = appKey(env, MEDIA_APP_OF[app]);
  if (typeof origin !== 'string' || origin.trim() === '' || !key) return null;
  return { origin: withoutTrailingSlashes(origin), key };
}

// The index's app, from the media app a key speaks for.
export function indexAppOf(app: MediaApp): App {
  return app.slice(0, -'.app'.length) as App;
}
