// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import type { Tab } from '@livediagram/document';
import { api, describeRoomResync } from '@liveworkspace/editor-suites/room-resync-suite';
import {
  emptyCardDismissed,
  restoreEmptyCard,
} from '@liveworkspace/workbench/components/canvas/empty-card-dismissed';
import { describe, expect, it, vi } from 'vitest';

// docs/specs/012-collaboration/resync-without-reload.md, over this editor's own save baseline and api.
const suite = vi.hoisted(() => () => import('@liveworkspace/editor-suites/room-resync-suite'));
vi.mock('@/lib/api-client', async () => (await suite()).apiClientMock('document'));
vi.mock('@/lib/telemetry', () => ({ track: () => {} }));

import { createRemoteOpJournal, foldRemoteOpIntoBaseline } from './save-baseline';
import { useRoomResync } from './useRoomResync';

describeRoomResync({
  noun: 'document',
  useRoomResync,
  createRemoteOpJournal,
  foldRemoteOpIntoBaseline,
  sharedNamesItem: false,
});

const t = (id: string, elements: Tab['elements'] = []): Tab => ({ id, name: id, elements });
const summary = (id: string, orderIndex: number) => ({
  id,
  documentId: 'd1',
  name: id.toUpperCase(),
  orderIndex,
  updatedAt: 1,
});

function setUp(
  shareCode: string | null,
  receiveStoredDeck?: (presentation: string | null) => void,
) {
  let screen = [t('a'), t('gone'), t('b')];
  const { result } = renderHook(() =>
    useRoomResync({
      documentId: 'd1',
      selfId: 'me',
      sessionShareCode: shareCode,
      tabsRef: { current: screen },
      loadedTabIdsRef: { current: new Set(['a']) },
      applyRemoteOp: (updater) => {
        screen = updater(screen);
      },
      lastSavedTabsRef: { current: screen },
      setTabLoadErrors: () => {},
      noteChangesetSeen: () => {},
      savedRevOf: () => undefined,
      setDocumentName: () => {},
      lastSavedNameRef: { current: 'Doc' },
      receiveStoredDeck,
    }),
  );
  return { resync: result.current, screen: () => screen };
}

describe('useRoomResync and the start panel', () => {
  it('closes the start of a tab that replaced every saved one, for the session only', async () => {
    api.apiLoadTabRevisioned.mockResolvedValue(null);
    api.apiLoadItem.mockResolvedValue({ id: 'd1', name: 'Doc', tabs: [summary('fresh', 0)] });
    const { resync, screen } = setUp(null);
    await act(() => resync());
    expect(screen().map((x) => x.id)).toEqual(['fresh']);
    for (const mode of ['diagram', 'draw', 'workshop']) {
      expect(emptyCardDismissed(`fresh:${mode}`)).toBe(true);
      restoreEmptyCard(`fresh:${mode}`);
    }
  });

  it('closes no start when the list keeps saved tabs (start-diagramming.md "When it shows")', async () => {
    api.apiLoadTabRevisioned.mockResolvedValue({ tab: { ...t('a'), name: 'A' }, rev: 3 });
    api.apiLoadItem.mockResolvedValue({
      id: 'd1',
      name: 'Doc',
      tabs: [summary('a', 0), summary('b', 2), summary('new', 3)],
    });
    const { resync } = setUp(null);
    await act(() => resync());
    expect(emptyCardDismissed('new:diagram')).toBe(false);
  });
});

// docs/specs/012-collaboration/presentation-mode.md "Slides an agent appends": a deck-slides op the room could no
// longer replay is lost with the gap, so a full resync hands the stored deck back to the deck.
describe('useRoomResync and the slide deck', () => {
  const deck = JSON.stringify({ decks: [{ slides: [{ id: 's1', tabId: 'a', elementIds: [] }] }] });

  it('hands the stored deck on a full resync, for the owner and through a share link', async () => {
    api.apiLoadTabRevisioned.mockResolvedValue({ tab: t('a'), rev: 3 });
    api.apiLoadItem.mockResolvedValue({
      id: 'd1',
      name: 'Doc',
      tabs: [summary('a', 0)],
      presentation: deck,
    });
    const owner = vi.fn();
    const asOwner = setUp(null, owner);
    await act(() => asOwner.resync());
    expect(owner).toHaveBeenCalledWith(deck);

    api.apiLoadShared.mockResolvedValue({
      document: { id: 'd1', name: 'Doc', tabs: [summary('a', 0)] },
      role: 'view',
      tabId: null,
      community: null,
    });
    const visitor = vi.fn();
    const asVisitor = setUp('CODE', visitor);
    await act(() => asVisitor.resync());
    expect(visitor).toHaveBeenCalledWith(null);
  });

  it('leaves the deck alone on a narrowed refetch, or when the document cannot be read', async () => {
    api.apiLoadTabRevisioned.mockResolvedValue({ tab: t('a'), rev: 3 });
    const narrowed = vi.fn();
    const scoped = setUp(null, narrowed);
    await act(() => scoped.resync({ tabIds: ['a'] }));
    expect(narrowed).not.toHaveBeenCalled();
    api.apiLoadItem.mockRejectedValueOnce(new Error('down'));
    const failed = vi.fn();
    const unread = setUp(null, failed);
    await act(() => unread.resync());
    expect(failed).not.toHaveBeenCalled();
  });
});
