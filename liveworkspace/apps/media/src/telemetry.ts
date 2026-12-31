// The media service's own telemetry (liveworkspace/docs/specs/006-media/media.md "Telemetry", Work Tracker 2011): it
// counts the requests it fails itself, so an outage shows first-hand and not only in the apps that called it. A crash is
// `Error·Api·Internal.<Route>` and a storage outage `Error·Api·Unavailable.<Route>`, the route by its words only,
// counted under the app that called (the `X-Media-App` it sent), so each app's dashboard shows the service behind it.
//
// Fire and forget: a missing key, an unreachable service or a throw sends nothing and never changes the answer. The
// dashboards' emitter scan reads the literal category and action below (apps/site/app/telemetry/platform-emitters.ts).
import { isMediaApp, MEDIA_APP_HEADER, type MediaApp } from '@liveworkspace/media';
import { sendTelemetryBatch } from '@liveworkspace/telemetry';
import { errorTypeToken } from '@liveworkspace/telemetry/error-tokens';
import type { Env } from './env';

// At most this many events of one app and one type go in each window, per isolate, so an outage that fails thousands
// of requests sends a handful of events, not thousands.
export const PER_TYPE_CAP = 10;
export const CAP_WINDOW_MS = 60_000;

const KEY_OF: Record<MediaApp, keyof Env> = {
  'livediagram.app': 'TELEMETRY_KEY_LIVEDIAGRAM',
  'liveplanner.app': 'TELEMETRY_KEY_LIVEPLANNER',
  'livedocuments.app': 'TELEMETRY_KEY_LIVEDOCUMENTS',
  'livedesign.app': 'TELEMETRY_KEY_LIVEDESIGN',
  'livehuddle.app': 'TELEMETRY_KEY_LIVEHUDDLE',
  'liveknowledge.app': 'TELEMETRY_KEY_LIVEKNOWLEDGE',
  'livesites.app': 'TELEMETRY_KEY_LIVESITES',
  'livepeople.app': 'TELEMETRY_KEY_LIVEPEOPLE',
};

const windows = new Map<string, { startedAt: number; sent: number }>();

// Whether this one may go: counts it against its window, and forgets the windows that have lapsed.
function underCap(app: MediaApp, type: string, now: number): boolean {
  for (const [key, w] of windows) if (now - w.startedAt >= CAP_WINDOW_MS) windows.delete(key);
  const key = `${app} ${type}`;
  const w = windows.get(key) ?? { startedAt: now, sent: 0 };
  windows.set(key, w);
  if (w.sent >= PER_TYPE_CAP) return false;
  w.sent += 1;
  return true;
}

// The app a request speaks for, or null when it names none (a preview, a public link, a tour, a model).
export function requestApp(request: Request): MediaApp | null {
  const app = request.headers.get(MEDIA_APP_HEADER);
  return isMediaApp(app) ? app : null;
}

// One event, as every Worker's helper of this name takes it (the Env first, the category, action and type written out at
// the call, which the dashboards' emitter scan reads): sent after the response, under the cap.
function reportServerEvent(
  env: Env,
  category: string,
  action: string,
  type: string,
  app: MediaApp,
  ctx: Pick<ExecutionContext, 'waitUntil'> | undefined,
  now: number,
): void {
  const key = env[KEY_OF[app]];
  if (typeof key !== 'string' || key === '' || !(env.TELEMETRY || env.TELEMETRY_URL)) return;
  if (!underCap(app, `${category}.${action}.${type}`, now)) return;
  const send = sendTelemetryBatch(env, key, { app, events: [{ category, action, type }] }).then(
    (response) => void response.body?.cancel(),
    (error: unknown) => console.warn('[telemetry] media failure not sent', error),
  );
  ctx?.waitUntil(send);
}

/** Counts a failed request: `kind` is `Internal` (a crash) or `Unavailable` (a storage outage), `route` its words. */
export function reportMediaFailure(
  env: Env,
  ctx: Pick<ExecutionContext, 'waitUntil'> | undefined,
  request: Request,
  kind: 'Internal' | 'Unavailable',
  route: string,
  now: number = Date.now(),
): void {
  const app = requestApp(request);
  if (!app) return;
  reportServerEvent(env, 'Error', 'Api', errorTypeToken(kind, route), app, ctx, now);
}

// For tests: forgets every window.
export function resetMediaTelemetryCaps(): void {
  windows.clear();
}
