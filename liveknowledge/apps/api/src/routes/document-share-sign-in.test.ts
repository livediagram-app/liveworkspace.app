import { beforeEach, describe, expect, it, vi } from 'vitest';
import { sqliteD1 } from '../test-sqlite-d1';

// What the index was asked, in order.
const { asked } = vi.hoisted(() => ({ asked: [] as unknown[] }));
vi.mock('../index-service', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../index-service')>()),
  indexFor: () => ({
    setShareSignIn: async (id: string, rule: unknown) => {
      asked.push(['rule', id, rule]);
      return { signIn: rule };
    },
    createShareLink: async (id: string, input: { level?: string } = {}) => {
      asked.push(['link', id, input]);
      return {
        link: {
          code: 'ABCDEFGHJKLMNP',
          itemId: id,
          level: input.level ?? 'edit',
          tabId: null,
          expiry: 'never',
          expiresAt: null,
          createdAt: 1,
        },
      };
    },
  }),
}));

import { makeTestRouteContext } from './test-route-context';
import { handleDocumentIndexRoutes } from './document-index-routes';

// A document's sign-in rule covers every link to it and is set at the index (the Share dialog). Making a link here never
// changes it, so a client that sends the field can't open a document that asks people to sign in.
beforeEach(() => void (asked.length = 0));

describe('POST /api/documents/:id/share', () => {
  it.each([{}, { requireSignIn: false }, { requireSignIn: true }, { domains: ['acme.com'] }])(
    'makes the link and leaves the sign-in rule alone, asked with %j',
    async (rule) => {
      const res = (await handleDocumentIndexRoutes(
        makeTestRouteContext('POST', '/api/documents/D/share', {
          env: sqliteD1().env,
          owner: 'owner',
          body: { role: 'view', ...rule },
        }),
      ))!;
      expect(res.status).toBe(201);
      expect(await res.json()).not.toHaveProperty('signIn');
      expect(asked).toEqual([['link', 'D', { level: 'view' }]]);
    },
  );
});
