import { afterEach, beforeEach, expect, it, vi } from 'vitest';

// What a new visitor sends (docs/specs/017-telemetry/telemetry.md "Participant"): the count as it always was, then
// whether they are likely a person or a bot, by that word alone.
const track = vi.hoisted(() => vi.fn());
vi.mock('./telemetry', () => ({ track }));

const CHROME = 'Mozilla/5.0 (Macintosh) AppleWebKit/537.36 Chrome/143.0.0.0 Safari/537.36';

beforeEach(() => {
  vi.resetModules();
  track.mockClear();
});
afterEach(() => vi.unstubAllGlobals());

it.each([
  ['Real', { webdriver: false, userAgent: CHROME }],
  ['Bot', { webdriver: true, userAgent: CHROME }],
])('counts a new visitor once, and sends only %s beside it', async (kind, navigator) => {
  vi.stubGlobal('navigator', navigator);
  const { reportParticipantCreated } = await import('./local-identity');
  reportParticipantCreated();
  reportParticipantCreated();
  expect(track.mock.calls).toEqual([
    ['Participant', 'Created'],
    ['Participant', 'Judged', kind],
  ]);
});
