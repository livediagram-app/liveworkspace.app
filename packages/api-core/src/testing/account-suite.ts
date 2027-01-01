import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import type { Bound, TestEnv, TestRouteOptions } from './bindings';

// Deleting an account removes the product's data, then closes the liveworkspace account (each product's
// docs/specs/014-identity/auth-and-guest-access.md "Deleting an account").
export function describeAccount(f: {
  makeTestRouteContext: Bound<[method: string, path: string, opts?: TestRouteOptions], object>;
  handleAccount: Bound<[ctx: unknown], Promise<Response>>;
  db: { deleteAccount: Mock };
  authClient: { closeAccount: Mock; confirmDeletionCode: Mock; requestDeletionCode: Mock };
  order: string[];
  index?: {
    items: { id: string; ownerId: string }[];
    trash: { id: string; ownerId: string }[];
    deleted: string[];
  };
  /** What the answer counts as deleted. */
  deleted: Record<string, number>;
  refreshCookie: string;
  /** The product, as its packages and origin name it. */
  app: string;
}): void {
  const {
    makeTestRouteContext,
    handleAccount,
    db,
    authClient,
    order,
    index,
    deleted,
    refreshCookie,
    app,
  } = f;
  describe('account', () => {
    const SIGN_IN = {
      ACCOUNTS_URL: 'https://liveworkspace.app',
      ACCOUNTS_CLIENT_ID: 'client-1',
      ACCOUNTS_CLIENT_SECRET: 's3cret',
      API_RESOURCE: `https://${app}.app/api`,
    };

    function remove(
      opts: { env?: Partial<TestEnv>; accountUserId?: string | null; code?: string | null } = {},
    ) {
      return handleAccount(
        makeTestRouteContext('DELETE', '/api/account', {
          accountUserId: opts.accountUserId === undefined ? 'user_1' : opts.accountUserId,
          headers: { Authorization: 'Bearer access-token' },
          env: { ...SIGN_IN, ...opts.env },
          ...(opts.code !== null && { body: { code: opts.code ?? '123456' } }),
        }),
      );
    }

    function askForCode(opts: { accountUserId?: string | null; path?: string } = {}) {
      return handleAccount(
        makeTestRouteContext('POST', opts.path ?? '/api/account/deletion-code', {
          accountUserId: opts.accountUserId === undefined ? 'user_1' : opts.accountUserId,
          headers: { Authorization: 'Bearer access-token' },
          env: SIGN_IN,
        }),
      );
    }

    beforeEach(() => {
      order.length = 0;
      if (index) {
        index.items = [
          { id: 'p1', ownerId: 'user_1' },
          { id: 'shared', ownerId: 'user_2' },
        ];
        index.trash = [{ id: 'p2', ownerId: 'user_1' }];
        index.deleted = [];
      }
      vi.clearAllMocks();
    });

    describe('DELETE /api/account', () => {
      it('deletes the data, then closes the liveworkspace account with the caller’s token', async () => {
        const res = await remove();
        expect(res.status).toBe(200);
        expect(await res.json()).toEqual({ deleted });
        // The person's own items, live or trashed, go for good through the index; someone else's stay.
        if (index) expect(index.deleted.sort()).toEqual(['p1', 'p2']);
        expect(order).toEqual(['data', 'account']);
        expect(db.deleteAccount).toHaveBeenCalledWith(expect.anything(), 'user_1');
        // The code is checked with this app's credentials and the caller's token before anything goes.
        expect(authClient.confirmDeletionCode).toHaveBeenCalledWith(
          {
            accountsUrl: SIGN_IN.ACCOUNTS_URL,
            clientId: 'client-1',
            clientSecret: 's3cret',
            resource: SIGN_IN.API_RESOURCE,
          },
          'access-token',
          '123456',
        );
        expect(authClient.closeAccount).toHaveBeenCalledTimes(1);
      });

      it('leaves the files to the index when accounts says the space is theirs and others’, whatever the token names', async () => {
        authClient.confirmDeletionCode.mockResolvedValueOnce({
          ok: true,
          ownSpace: true,
          closeAccount: authClient.closeAccount,
        });
        expect((await remove()).status).toBe(200);
        if (index) expect(index.deleted).toEqual([]);
        expect(authClient.closeAccount).toHaveBeenCalledTimes(1);
      });

      it('clears the refresh cookie, since the refresh token went with the account', async () => {
        const cookies = (await remove()).headers.getSetCookie();
        expect(
          cookies.some((c) => c.startsWith(`${refreshCookie}=;`) && c.includes('Max-Age=0')),
        ).toBe(true);
      });

      it('says so when the account could not be closed, with the data already gone', async () => {
        authClient.closeAccount.mockRejectedValueOnce(
          new Error('closing the account failed (500)'),
        );
        const res = await remove();
        expect(res.status).toBe(502);
        expect(await res.json()).toEqual({
          error: 'account_not_closed',
          deleted,
        });
        expect(res.headers.getSetCookie()).toEqual([]);
      });

      it('deletes nothing on a deployment without sign-in, where no code can be checked', async () => {
        const res = await remove({ env: { ACCOUNTS_URL: undefined } });
        expect(res.status).toBe(503);
        expect(db.deleteAccount).not.toHaveBeenCalled();
        if (index) expect(index.deleted).toEqual([]);
        expect(authClient.closeAccount).not.toHaveBeenCalled();
      });

      it('deletes nothing without the right code', async () => {
        for (const code of ['000000', null]) {
          const res = await remove({ code });
          expect(res.status).toBe(403);
          expect(await res.json()).toEqual({ error: 'invalid_code' });
          expect(res.headers.get('Cache-Control')).toBe('no-store');
        }
        expect(authClient.confirmDeletionCode).toHaveBeenLastCalledWith(
          expect.anything(),
          'access-token',
          undefined,
        );
        expect(db.deleteAccount).not.toHaveBeenCalled();
        if (index) expect(index.deleted).toEqual([]);
        expect(authClient.closeAccount).not.toHaveBeenCalled();
      });

      it('refuses a guest', async () => {
        const res = await remove({ accountUserId: null });
        expect(res.status).toBe(400);
        expect(db.deleteAccount).not.toHaveBeenCalled();
        if (index) expect(index.deleted).toEqual([]);
        expect(authClient.closeAccount).not.toHaveBeenCalled();
      });
    });

    describe('POST /api/account/deletion-code', () => {
      it('asks the accounts Worker to email the code, with this app’s credentials and the caller’s token', async () => {
        const res = await askForCode();
        expect(res.status).toBe(200);
        expect(await res.json()).toEqual({ sent: true });
        expect(res.headers.get('Cache-Control')).toBe('no-store');
        expect(authClient.requestDeletionCode).toHaveBeenCalledWith(
          expect.objectContaining({ clientId: 'client-1' }),
          'access-token',
        );
      });

      it('refuses a guest, and answers nothing else under /api/account', async () => {
        expect((await askForCode({ accountUserId: null })).status).toBe(400);
        expect((await askForCode({ path: '/api/account/other' })).status).toBe(404);
        expect(authClient.requestDeletionCode).not.toHaveBeenCalled();
      });
    });
  });
}
