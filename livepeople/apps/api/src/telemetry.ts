import {
  isServerEmittedEvent,
  isValidTelemetryEvent,
  type TelemetryAction,
  type TelemetryCategory,
} from '@livepeople/api-schema';
import { createEventsRoute } from '@liveworkspace/api-kit/events-route';
import { postServerEvents, type TelemetryWireEvent } from '@liveworkspace/telemetry';
import { recordSighting } from '@liveworkspace/auth-client';
import { signupChannelFromCookies } from '@liveworkspace/attribution';
import { accountCredentials } from './accounts';
import { noContent, notFound } from './responses';
import type { Env } from './types';

export const reportServerEvents = (env: Env, events: readonly TelemetryWireEvent[]) =>
  postServerEvents(env, 'livepeople.app', events);

export const reportServerEvent = (
  env: Env,
  category: TelemetryCategory,
  action: TelemetryAction,
  type: string | null = null,
) => reportServerEvents(env, [{ category, action, type }]);

export const handleEvents = createEventsRoute({
  isValidEvent: isValidTelemetryEvent,
  isServerEmittedEvent,
  reportServerEvents: (env: Env, events) => reportServerEvents(env, events),
  noContent,
  notFound,
});

/** Counts a first visit apart from a return, with the channel a new account came by and nothing else about them. */
export async function reportSignIn(env: Env, userId: string, request?: Request): Promise<void> {
  const credentials = accountCredentials(env);
  if (!credentials) return;
  try {
    if (!(await recordSighting(credentials, userId)))
      return await reportServerEvent(env, 'Session', 'SignedIn');
    const type = signupChannelFromCookies(request?.headers.get('Cookie'));
    await reportServerEvents(env, [
      { category: 'Session', action: 'SignedUp', type: null },
      { category: 'Session', action: 'Attributed', type },
    ]);
  } catch {
    // Counting never gets in the way of signing in.
  }
}
