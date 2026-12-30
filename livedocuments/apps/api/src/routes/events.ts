// /api/events: the telemetry relay for clients that can't reach the liveworkspace service themselves
// (docs/specs/017-telemetry/telemetry.md "The relay"): @liveworkspace/api-kit's route, bound to this product's vocabulary.

import { createEventsRoute } from '@liveworkspace/api-kit/events-route';
import { isServerEmittedEvent, isValidTelemetryEvent } from '@livedocuments/api-schema';
import { noContent, notFound } from '../responses';
import { reportServerEvents } from '../server-telemetry';
import type { Env } from '../types';

export const handleEvents = createEventsRoute({
  isValidEvent: isValidTelemetryEvent,
  isServerEmittedEvent,
  reportServerEvents: (env: Env, events) => reportServerEvents(env, events),
  noContent,
  notFound,
});
