import { describe, expect, it } from 'vitest';
import { DRAFT_SENT_MAX } from '@livemanage/people';
import { sentFor } from './drafts';

const day = (n: number) => new Date(Date.UTC(2026, 0, 1 + n)).toISOString().slice(0, 10);
const comments = (count: number, text: (n: number) => string) =>
  Array.from({ length: count }, (_, n) => ({
    id: `r${n}`,
    addedAt: n,
    addedBy: { name: 'Olive', agent: null },
    mine: true,
    version: 1,
    record: { kind: 'comment' as const, date: day(n), text: text(n) },
  }));
const reminders = (count: number, text: (n: number) => string) =>
  Array.from({ length: count }, (_, n) => ({
    id: `m${n}`,
    text: text(n),
    doneOn: null,
    after: null,
  }));
const sent = (
  over: Partial<Parameters<typeof sentFor>[0]>,
  person: Partial<Parameters<typeof sentFor>[1]>,
) =>
  sentFor(
    { kind: 'prepare', field: null, notes: '', about: '', start: '', end: '', ...over },
    { records: [], reminders: [], ...person },
  );

describe('what is sent to be drafted from', () => {
  it('for the next catchup is 20 records and the reminders, within the limit together', () => {
    const few = sent(
      {},
      { records: comments(30, (n) => `<${n}>`), reminders: reminders(2, (n) => `Ask ${n}`) },
    );
    expect(few).toContain('<10>');
    expect(few).not.toContain('<9>');
    expect(few).toMatch(/Already on the list:\nAsk 0\nAsk 1$/);
    const many = sent(
      {},
      {
        records: comments(20, () => 'x'.repeat(5_000)),
        reminders: reminders(200, (n) => `${n}${'y'.repeat(400)}`),
      },
    );
    expect(many.length).toBeLessThanOrEqual(DRAFT_SENT_MAX);
    expect(many).toContain('Already on the list:\n0y');
  });
  it('for a review is every record in its period that fits, and none outside it', () => {
    const records = comments(60, (n) => `<${n}>`);
    const period = { start: day(5), end: day(55) };
    for (const asked of [
      { kind: 'review', ...period },
      { kind: 'field', field: 'strengths', ...period },
    ] as const) {
      const text = sent(asked, { records });
      for (const n of [5, 30, 55]) expect(text).toContain(`<${n}>`);
      for (const n of [4, 56]) expect(text).not.toContain(`<${n}>`);
    }
    const long = sent(
      { kind: 'review', ...period },
      { records: comments(60, () => 'x'.repeat(900)) },
    );
    expect(long).toHaveLength(DRAFT_SENT_MAX);
  });
  it('is nothing where nothing is written down', () => {
    expect(sent({}, { reminders: reminders(1, () => 'Ask') })).toBe('');
  });
});
