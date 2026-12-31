// @vitest-environment jsdom
import {
  copies,
  describeWarmOpen,
  flush,
  paint,
  timing,
} from '@liveworkspace/editor-suites/identity-bootstrap-warm-suite';
import { api } from '@liveworkspace/editor-suites/identity-bootstrap-kit';
import { expect, it, vi } from 'vitest';

// docs/specs/006-project/offline-mode.md "Warm open of a cloud project": the copy paints as a Viewer (card moves, the shared filter
// and Automations stay closed), with the cards and sheets it kept. A Form first tab, or a Board without cards kept,
// waits for the load.

const { kit, suite } = vi.hoisted(() => ({
  kit: () => import('@liveworkspace/editor-suites/identity-bootstrap-kit'),
  suite: () => import('@liveworkspace/editor-suites/identity-bootstrap-warm-suite'),
}));
vi.mock('@/lib/api-client', async () => (await kit()).apiClientMock('project'));
vi.mock('@/lib/editor-deferred-code', async () => (await suite()).deferredCodeMock());
vi.mock('@/lib/last-seen', async () => (await suite()).lastSeenMock());
vi.mock('@liveworkspace/workbench/lib/warm-open', async (original) =>
  (await suite()).warmOpenMock(original),
);
vi.mock('@/lib/signed-in-hint', async () => (await suite()).signedInHintMock());
vi.mock('@/lib/guest-identity', () => ({
  ensureGuestIdentity: async () => ({ id: 'guest-1', sig: 's' }),
}));
vi.mock('@/lib/offline/offline-store', async () => (await suite()).offlineStoreMock());
vi.mock('@/lib/local-identity', async () => (await suite()).localIdentityMock());
vi.mock('@/lib/daily-return', () => ({ trackDailyReturn: () => {} }));
vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));
vi.mock('@/lib/timing', async (original) => (await suite()).timingMock(original));
vi.mock('./seed-fetched-project', async () => (await suite()).seedFetchedMock('project'));

import { useIdentityBootstrap } from './useIdentityBootstrap';
import { resetLoadProgressForTests } from '@/lib/load-progress';

const CARDS = { items: [{ id: 'c1' }], rev: 4, nextKey: 2 };
const SHEETS = { tabId: 't1', sheets: [{ id: 's1', tabId: 't1', cells: [] }] };

describeWarmOpen(
  {
    noun: 'project',
    useIdentityBootstrap,
    resetLoadProgressForTests,
    sharedLoadId: ['doc-1'],
    waitsForCode: true,
    item: { ownerId: 'guest-1', cards: CARDS },
    firstTab: { kind: 'board' },
  },
  ({ render, copyFor, DOC }) => {
    const copyOfKind = (kind: string, item: object) =>
      copyFor({
        item: { ...DOC, ...item },
        firstTab: { id: 't1', rev: 2, tab: { id: 't1', kind, elements: [] } },
      });

    it('paints a Board copy with its cards, before there is a project id to save to', async () => {
      const { set } = render({ authLoaded: false, accountUserId: null });
      await flush();
      expect(set.setWarmPlan).toHaveBeenCalledWith({
        cards: CARDS,
        sheets: [],
        refTabs: [],
        role: 'edit',
      });
      expect(set.setItemId).toBeUndefined();
    });

    it.each([
      ['dashboard', { cards: CARDS }, { cards: CARDS }],
      ['sheet', { sheets: SHEETS }, { sheets: [SHEETS] }],
    ])('paints a %s first tab from what the copy kept', async (kind, item, warm) => {
      copies.held = copyOfKind(kind, item);
      const { set } = render({ authLoaded: false, accountUserId: null });
      await flush();
      expect(paint).toHaveBeenCalledOnce();
      expect(set.setWarmPlan).toHaveBeenCalledWith(expect.objectContaining(warm));
    });

    it.each([
      ['form', { cards: CARDS, sheets: SHEETS }],
      ['board', { cards: null }],
      ['sheet', { sheets: null }],
    ])('waits for the load on a %s first tab the copy cannot paint', async (kind, item) => {
      copies.held = copyOfKind(kind, item);
      const { hook, set } = render({ authLoaded: false, accountUserId: null });
      await flush();
      expect(paint).not.toHaveBeenCalled();
      expect(set.setWarmPlan).toBeUndefined();
      expect(timing.started).toHaveLength(0);
      hook.rerender({ authLoaded: true, accountUserId: null });
      await flush();
      expect(api.apiLoadItem).toHaveBeenCalledOnce();
    });

    it("catches up under the link of a link's copy", async () => {
      window.history.replaceState(null, '', '/project/doc-1?s=CODE');
      copies.held = copyFor({
        via: 'CODE',
        access: { role: 'participate', isOwner: false, sessionShareCode: 'CODE', tabScope: null },
      });
      api.apiLoadShared.mockResolvedValue({
        project: { ...DOC, ownerId: 'owner-9' },
        role: 'participate',
        tabId: null,
      });
      const { hook, set } = render({ authLoaded: false, accountUserId: null });
      await flush();
      hook.rerender({ authLoaded: true, accountUserId: null });
      await flush();
      expect(set.setSessionShareCode).toHaveBeenCalledWith('CODE');
      expect(set.setHydrated).toHaveBeenCalledWith(true);
    });

    // A plan's share revoked: the link opens nothing now, so every copy kept under its code goes, as in the other editors.
    it("forgets a revoked link's copies by its code at the plan's own address", async () => {
      window.sessionStorage.setItem('warm-open-fallback:doc-1', 'not-found');
      window.history.replaceState(null, '', '/project/doc-1?s=CODE');
      copies.held = copyFor({
        via: 'CODE',
        access: { role: 'view', isOwner: false, sessionShareCode: 'CODE', tabScope: null },
      });
      api.apiLoadShared.mockResolvedValue(null);
      const { hook, set } = render({ authLoaded: false, accountUserId: null });
      await flush();
      expect(paint).toHaveBeenCalledOnce();
      hook.rerender({ authLoaded: true, accountUserId: null });
      await flush();
      expect(set.setItemNotFound).toHaveBeenCalledWith(true);
      expect(copies.forgetVia).toHaveBeenCalledWith('guest-1', 'CODE');
    });

    it("takes someone else's cards off the screen with their copy", async () => {
      const { hook, set } = render({ authLoaded: false, accountUserId: null });
      await flush();
      hook.rerender({ authLoaded: true, accountUserId: 'user_b' });
      await flush();
      expect(set.setWarmPlan).toHaveBeenLastCalledWith(null);
    });
  },
);
