// The engine's own behaviour (the timer, the page-hide send, the one retry) is covered through each app's
// telemetry-client, which wraps it. Here: what only a page speaking for several apps does, that no send
// path carries cookies, and how a large page-hide flush is split.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createTelemetryEngine,
  TELEMETRY_FLUSH_DELAY_MS,
  TELEMETRY_KEEPALIVE_BODY_MAX,
  TELEMETRY_MAX_BUFFER,
} from './emitter';

let fetchMock: ReturnType<typeof vi.fn>;
let sendBeacon: ReturnType<typeof vi.fn>;
let listeners: Record<string, () => void>;
let doc: { addEventListener: (type: string, fn: () => void) => void; visibilityState: string };

beforeEach(() => {
  vi.useFakeTimers();
  fetchMock = vi.fn(() => Promise.resolve(new Response(null, { status: 204 })));
  sendBeacon = vi.fn(() => true);
  listeners = {};
  const listen = (type: string, fn: () => void) => {
    listeners[type] = fn;
  };
  doc = { addEventListener: listen, visibilityState: 'visible' };
  vi.stubGlobal('fetch', fetchMock);
  vi.stubGlobal('navigator', { sendBeacon });
  vi.stubGlobal('window', { addEventListener: listen });
  vi.stubGlobal('document', doc);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const bodies = () =>
  fetchMock.mock.calls.map(([, init]) => JSON.parse((init as { body: string }).body));

describe('the telemetry engine', () => {
  it('sends one batch per app on each flush, never one request per event', () => {
    const engine = createTelemetryEngine({
      url: 'https://t.test',
      enabled: true,
      isOptedIn: () => true,
    });
    for (let i = 0; i < 6; i++)
      engine.track('liveplanner.app', 'UI', 'Toggled', 'ExplorerViewCard');
    engine.track('liveworkspace.app', 'Explorer', 'Selected', 'Text');
    engine.track('liveplanner.app', 'Activity', 'Changed', 'Comments');
    expect(fetchMock).not.toHaveBeenCalled();
    vi.advanceTimersByTime(TELEMETRY_FLUSH_DELAY_MS);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[0]![0]).toBe('https://t.test/events');
    const [planner, platform] = bodies();
    expect(planner.app).toBe('liveplanner.app');
    expect(planner.events).toHaveLength(7);
    expect(platform).toEqual({
      app: 'liveworkspace.app',
      events: [{ category: 'Explorer', action: 'Selected', type: 'Text' }],
    });
  });

  it('flushes early once the buffer is full', () => {
    const engine = createTelemetryEngine({
      url: 'https://t.test',
      enabled: true,
      isOptedIn: () => true,
    });
    for (let i = 0; i < TELEMETRY_MAX_BUFFER; i++)
      engine.track('livediagram.app', 'Home', 'Opened', 'Welcome');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('sends nothing when the build turned it off or the person opted out', () => {
    const off = createTelemetryEngine({
      url: 'https://t.test',
      enabled: false,
      isOptedIn: () => true,
    });
    const out = createTelemetryEngine({
      url: 'https://t.test',
      enabled: true,
      isOptedIn: () => false,
    });
    off.track('liveplanner.app', 'Home', 'Opened', 'Welcome');
    out.track('liveplanner.app', 'Home', 'Opened', 'Welcome');
    vi.advanceTimersByTime(TELEMETRY_FLUSH_DELAY_MS);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  // Work Tracker 1945: the Privacy Policy says events go without cookies. sendBeacon always sends them, so
  // every path is a fetch with credentials omitted.
  it('sends without cookies on every path: the timer, a full buffer, page hide, hidden, and the retry', async () => {
    const engine = createTelemetryEngine({
      url: 'https://t.test',
      enabled: true,
      isOptedIn: () => true,
    });
    // The timer.
    engine.track('livediagram.app', 'Home', 'Opened', 'Welcome');
    vi.advanceTimersByTime(TELEMETRY_FLUSH_DELAY_MS);
    // A full buffer.
    for (let i = 0; i < TELEMETRY_MAX_BUFFER; i++)
      engine.track('livediagram.app', 'Home', 'Opened', 'Welcome');
    // A rejected send, retried with the next flush.
    fetchMock.mockImplementationOnce(() => Promise.reject(new Error('offline')));
    engine.track('livediagram.app', 'Home', 'Opened', 'Welcome');
    vi.advanceTimersByTime(TELEMETRY_FLUSH_DELAY_MS);
    await Promise.resolve();
    await Promise.resolve();
    vi.advanceTimersByTime(TELEMETRY_FLUSH_DELAY_MS);
    // Page hide, by visibilitychange and by pagehide.
    engine.track('livediagram.app', 'Home', 'Opened', 'Welcome');
    doc.visibilityState = 'hidden';
    listeners['visibilitychange']!();
    // Tracked while hidden.
    engine.track('liveworkspace.app', 'Explorer', 'Selected', 'Text');
    await Promise.resolve();
    doc.visibilityState = 'visible';
    engine.track('liveplanner.app', 'Home', 'Opened', 'Welcome');
    listeners['pagehide']!();
    expect(sendBeacon).not.toHaveBeenCalled();
    expect(fetchMock).toHaveBeenCalledTimes(7);
    for (const [url, init] of fetchMock.mock.calls as unknown as [string, RequestInit][]) {
      expect(url).toBe('https://t.test/events');
      expect(init).toMatchObject({ method: 'POST', keepalive: true, credentials: 'omit' });
    }
  });

  it('splits a page-hide flush past the keepalive limit into several requests, each under it, losing none', () => {
    const engine = createTelemetryEngine({
      url: 'https://t.test',
      enabled: true,
      isOptedIn: () => true,
    });
    // Long types (far past any real one) so the buffer's batch is over the limit.
    const long = 'T'.repeat(Math.ceil(TELEMETRY_KEEPALIVE_BODY_MAX / 8));
    for (let i = 0; i < 20; i++) engine.track('livediagram.app', 'Home', 'Opened', `${long}${i}`);
    listeners['pagehide']!();
    expect(fetchMock.mock.calls.length).toBeGreaterThan(1);
    for (const [, init] of fetchMock.mock.calls as unknown as [string, RequestInit][]) {
      expect(new TextEncoder().encode(init.body as string).length).toBeLessThanOrEqual(
        TELEMETRY_KEEPALIVE_BODY_MAX,
      );
      expect(init).toMatchObject({ keepalive: true, credentials: 'omit' });
    }
    const types = bodies().flatMap((b) => b.events.map((e: { type: string }) => e.type));
    expect(types).toEqual(Array.from({ length: 20 }, (_, i) => `${long}${i}`));
  });
});
