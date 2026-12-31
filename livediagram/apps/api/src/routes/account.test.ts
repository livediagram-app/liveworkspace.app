import { describeAccount } from '@liveworkspace/api-core/testing/account-suite';
import { beforeEach, vi } from 'vitest';
import { makeTestRouteContext } from './test-route-context';

const { db, authClient, order } = vi.hoisted(() => {
  const order: string[] = [];
  return {
    order,
    db: {
      deleteAccount: vi.fn(async () => {
        order.push('data');
        return { documents: 2, folders: 1 };
      }),
    },
    // The app's side of @liveworkspace/auth-client's deletion code (tested there): the code '123456' checks out and
    // hands back the close; any other is refused.
    authClient: {
      closeAccount: vi.fn(async () => {
        order.push('account');
      }),
      confirmDeletionCode: vi.fn(async (credentials: unknown, _token: unknown, code: unknown) => {
        if (!credentials) {
          return { ok: false, answer: { status: 503, body: { error: 'accounts_unavailable' } } };
        }
        return code === '123456'
          ? { ok: true, closeAccount: () => authClientCloseAccount() }
          : { ok: false, answer: { status: 403, body: { error: 'invalid_code' } } };
      }),
      requestDeletionCode: vi.fn(async () => ({ status: 200, body: { sent: true } })),
    },
  };
});
vi.mock('../db', () => db);
vi.mock('@liveworkspace/auth-client', async (original) => ({
  ...(await original<typeof import('@liveworkspace/auth-client')>()),
  confirmDeletionCode: authClient.confirmDeletionCode,
  requestDeletionCode: authClient.requestDeletionCode,
}));
function authClientCloseAccount() {
  return authClient.closeAccount();
}

import { handleAccount } from './account';

beforeEach(() => {
  order.length = 0;
  vi.clearAllMocks();
});

describeAccount({
  makeTestRouteContext,
  handleAccount,
  db,
  authClient,
  order,
  deleted: { documents: 2, folders: 1 },
  refreshCookie: 'ld_refresh',
  app: 'livediagram',
});
