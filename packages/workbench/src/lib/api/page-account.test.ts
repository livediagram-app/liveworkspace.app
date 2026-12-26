import { afterEach, describe, expect, it } from 'vitest';
import { keepToPageAccount, resetPageAccountForTests } from './page-account';

// liveworkspace/docs/specs/003-accounts/accounts.md "A session that ended under an open page".

afterEach(resetPageAccountForTests);

const as = (id: string) => ({ kind: 'signed-in' as const, session: { user: { id } } }) as never;

describe('keepToPageAccount', () => {
  it('reads another account signing in from another tab as signed out, and the page’s own as signed in', () => {
    expect(keepToPageAccount(as('user_a'))).toMatchObject({ kind: 'signed-in' });
    expect(keepToPageAccount({ kind: 'signed-out' })).toEqual({ kind: 'signed-out' });
    expect(keepToPageAccount(as('user_b'))).toEqual({ kind: 'signed-out' });
    expect(keepToPageAccount(as('user_a'))).toMatchObject({ kind: 'signed-in' });
  });
});
