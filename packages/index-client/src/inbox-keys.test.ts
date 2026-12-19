import { describe, expect, it } from 'vitest';
import { cardNoticeKey, inboxRowKeys, isInboxRowDone, isInboxRowSnoozed } from './inbox-keys';

describe('Inbox row keys, Done and Snooze', () => {
  it('keys a card notice and lists it with the answer’s rows', () => {
    expect(cardNoticeKey({ id: 'cn:abc' })).toBe('m:cn:abc');
    const keys = inboxRowKeys({
      threads: [],
      actions: [],
      forms: [],
      cardNotices: [{ id: 'cn:abc' } as never],
    });
    expect(keys).toEqual(['m:cn:abc']);
  });

  it('reads a row as done until it changes after, and snoozed until its time', () => {
    const read = { done: { k: 5 }, snoozed: { k: 100 } };
    expect(isInboxRowDone('k', 5, read)).toBe(true);
    expect(isInboxRowDone('k', 6, read)).toBe(false);
    expect(isInboxRowDone('other', 1, read)).toBe(false);
    expect(isInboxRowDone('k', 1, null)).toBe(false);
    expect(isInboxRowSnoozed('k', 99, read)).toBe(true);
    expect(isInboxRowSnoozed('k', 100, read)).toBe(false);
    expect(isInboxRowSnoozed('k', 1, {})).toBe(false);
  });
});
