import { describeAccount } from '@liveworkspace/api-core/testing/account-suite';
import { vi } from 'vitest';
import { makeTestRouteContext } from './test-route-context';

const { db, authClient, order } = vi.hoisted(() => {
  const order: string[] = [];
  return {
    order,
    db: {
      deleteAccount: vi.fn(async () => {
        order.push('data');
        return { folders: 1 };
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

// The index as the purge reaches it: the person's own designs (live and trashed), and what it deleted.
const { index } = vi.hoisted(() => ({
  index: {
    items: [] as { id: string; ownerId: string }[],
    trash: [] as { id: string; ownerId: string }[],
    deleted: [] as string[],
  },
}));
vi.mock('../index-service', async (original) => ({
  ...(await original<typeof import('../index-service')>()),
  indexFor: () => ({
    listItems: async () => ({ items: index.items, nextCursor: null }),
    listTrash: async () => ({ items: index.trash, nextCursor: null }),
    deleteItem: async (id: string) => {
      index.deleted.push(id);
      index.items = index.items.filter((i) => i.id !== id);
      index.trash = index.trash.filter((i) => i.id !== id);
    },
  }),
}));
vi.mock('@liveworkspace/auth-client', async (original) => ({
  ...(await original<typeof import('@liveworkspace/auth-client')>()),
  confirmDeletionCode: authClient.confirmDeletionCode,
  requestDeletionCode: authClient.requestDeletionCode,
}));
function authClientCloseAccount() {
  return authClient.closeAccount();
}

import { handleAccount } from './account';

describeAccount({
  makeTestRouteContext,
  handleAccount,
  db,
  authClient,
  order,
  index,
  deleted: { designs: 2 },
  refreshCookie: 'ldes_refresh',
  app: 'livedesign',
});
