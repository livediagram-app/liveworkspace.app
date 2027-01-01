// A timed change and a question to start each test from.
import type { TimedAsk, TimedChange } from '@livesites/api-schema/publish';

const DAY = 86_400_000;
export const change = (over: Partial<TimedChange> = {}): TimedChange => ({
  rule: 'r1',
  name: 'Closed for the Holidays',
  by: 'Maya Baker',
  state: 'showing',
  from: Date.now() - DAY,
  until: Date.now() + 10 * DAY,
  next: null,
  yearly: false,
  timeZone: 'Europe/London',
  parts: [
    { key: 'notice', kind: 'notice', notice: { words: 'We’re closed.' } },
    {
      key: 's1/t1/text',
      kind: 'text',
      name: 'Words · Tuesday to Sunday',
      sectionId: 's1',
      nodeId: 't1',
      was: 'Tuesday to Sunday',
      now: 'Closed for Christmas',
    },
  ],
  ...over,
});

export const ask = (over: Partial<TimedAsk> = {}): TimedAsk => ({
  id: 'a1',
  rule: 'r2',
  name: 'Specials',
  state: 'waiting',
  at: Date.now() - 60_000,
  until: Date.now() + 7 * DAY,
  parts: [{ key: 's1/t1/text', kind: 'text', was: 'Rye today', now: 'Sold out' }],
  ...over,
});
