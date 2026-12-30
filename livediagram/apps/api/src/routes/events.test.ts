import { describeEventsRoute } from '@liveworkspace/api-kit/testing/events-suite';
import { vi } from 'vitest';
import { makeTestRouteContext } from './test-route-context';

const { sent } = vi.hoisted(() => ({ sent: { reportServerEvents: vi.fn() } }));
vi.mock('../server-telemetry', () => sent);

import { handleEvents } from './events';

// The telemetry relay (docs/specs/017-telemetry/telemetry.md "The relay"): the suite every product's api runs.
describeEventsRoute({
  handleEvents,
  reportServerEvents: sent.reportServerEvents,
  makeTestRouteContext,
  page: '/document',
  loadMetric: 'DocumentLoad',
  mcpTool: 'ReadDocument',
  joined: 'Document',
  webVitalApp: 'Community',
});
