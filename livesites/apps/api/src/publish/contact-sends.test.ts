// Which Contact messages have been sent (docs/specs/040-publishing/blueprints/publish-api.md "A message sent twice"),
// over node's SQLite: one try at a time, what an unfinished one leaves behind, and nothing kept for long.
import { beforeEach, describe, expect, it } from 'vitest';
import { ContactSends, SEND_HOLD_MS, SEND_KEPT_MS } from './contact-sends';
import { nodeRegistrySql } from './testing';
import type { RegistrySql } from './registry-core';

let sql: RegistrySql;
let now: number;
let sends: ContactSends;
beforeEach(() => {
  sql = nodeRegistrySql();
  now = 1_000_000;
  sends = new ContactSends(sql, () => now);
});

describe('ContactSends', () => {
  it('gives a message to one try at a time, and never once it is sent', () => {
    expect(sends.state('a')).toBe('open');
    expect(sends.claim('a', 'email')).toEqual({ state: 'open', planTried: false });
    expect(sends.claim('a', 'email').state).toBe('busy');
    sends.settle('a', 'sent');
    expect(sends.claim('a', 'email').state).toBe('sent');
    expect(sends.state('b')).toBe('open');
  });

  it('opens a message nothing was made for, and remembers a card that may have been', () => {
    sends.claim('a', 'plan');
    sends.settle('a', 'none');
    expect(sends.claim('a', 'plan')).toEqual({ state: 'open', planTried: false });
    sends.settle('a', 'plan');
    expect(sends.claim('a', 'plan')).toEqual({ state: 'open', planTried: true });
  });

  it('after a try that never came back, asks a plan again and never an email', () => {
    sends.claim('plan', 'plan');
    sends.claim('email', 'email');
    sends.claim('both', 'plan');
    sends.toEmail('both');
    expect(sends.state('both')).toBe('busy');
    now += SEND_HOLD_MS;
    expect(sends.claim('plan', 'plan')).toEqual({ state: 'open', planTried: true });
    expect(sends.claim('email', 'email').state).toBe('unsure');
    expect(sends.state('both')).toBe('unsure');
  });

  it('keeps a row only while its message could still be tried', () => {
    sends.claim('a', 'email');
    sends.settle('a', 'sent');
    now += SEND_KEPT_MS + 1;
    sends.claim('b', 'email');
    expect(sql.rows('SELECT key FROM contact_sends')).toEqual([{ key: 'b' }]);
    // Ten minutes of the host keeping it, and a try begun at the end of them.
    expect(SEND_KEPT_MS).toBeGreaterThan(600_000 + SEND_HOLD_MS);
  });
});
