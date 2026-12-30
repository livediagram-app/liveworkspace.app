import { cpuBudgetMs, cpuLeastMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { describe, expect, it } from 'vitest';

import { autoLink, isEmail } from './auto-link';

describe('an email address in a line of words', () => {
  it('takes one @ with a dot after it, and nothing else', () => {
    for (const ok of ['hello@fieldwork.studio', 'a.b+c@mail.co.uk']) expect(isEmail(ok)).toBe(true);
    for (const no of [
      '@x.com',
      'a@',
      'a@b',
      'a@.com',
      'a@b.',
      'a@@b.com',
      'a@b@c.com',
      'a b@c.com',
      'a@b.c<',
    ])
      expect(isEmail(no)).toBe(false);
    expect(autoLink(' hello@fieldwork.studio ')).toEqual({
      kind: 'email',
      email: 'hello@fieldwork.studio',
    });
  });

  it('stays quick on a long run of dots and @s', () => {
    const evil = `!@!.${'!.'.repeat(50_000)}`;
    expect(cpuLeastMsOf(() => autoLink(evil))).toBeLessThan(cpuBudgetMs(20));
  });
});
