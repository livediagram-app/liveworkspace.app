// The email addresses in a piece of text (emails.ts), found by a tokenizer.
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { describe, expect, it } from 'vitest';
import { contactOf } from './describe-site';
import { emailsIn, replaceEmails } from './emails';

describe('email addresses in text', () => {
  it('finds each address, to the letters after its last dot', () => {
    expect(emailsIn('Write to Hello@Bakery.co.uk, or sales+eu@x-y.com.')).toEqual([
      'Hello@Bakery.co.uk',
      'sales+eu@x-y.com',
    ]);
    expect(emailsIn('a@b.cd.e')).toEqual(['a@b.cd']);
    expect(emailsIn('a@b.c1de')).toEqual([]);
  });

  it('needs a name before the @ and a host with a dot after one character', () => {
    expect(emailsIn('@bakery.com')).toEqual([]);
    expect(emailsIn('a@.com')).toEqual([]);
    expect(emailsIn('a@b.c')).toEqual([]);
    expect(emailsIn('a@b@c.de')).toEqual(['b@c.de']);
  });

  it('reads on from the end of an address', () => {
    expect(emailsIn('a@b.cd@e.fg x%y@z.io')).toEqual(['a@b.cd', 'x%y@z.io']);
  });

  it('replaces each address and keeps the words around it', () => {
    expect(replaceEmails('mail a@b.cd or C@D.EF now', (e) => e.toUpperCase())).toBe(
      'mail A@B.CD or C@D.EF now',
    );
    expect(replaceEmails('no address', () => 'x')).toBe('no address');
  });

  it('stays linear on long runs of name characters and @s', () => {
    for (const text of ['%'.repeat(50_000), 'a@'.repeat(25_000), `a@${'b.'.repeat(25_000)}`]) {
      let found: string[] = [];
      expect(cpuMsOf(() => (found = contactOf(text).emails))).toBeLessThan(cpuBudgetMs(50));
      expect(found).toEqual([]);
    }
  });
});
