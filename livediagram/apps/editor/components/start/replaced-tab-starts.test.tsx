// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Tab } from '@livediagram/document';
import type { PresenceCoalescer } from '@liveworkspace/workbench/lib/presence-coalescer';
import {
  emptyCardDismissed,
  restoreEmptyCard,
} from '@liveworkspace/workbench/components/canvas/empty-card-dismissed';
import { resetCommunityEnabledForTests } from '@liveworkspace/community-ui';
import { resetCommunityStartForTests } from '@liveworkspace/community-ui/start';
import { receiveRoomOp } from '@/app/document/[id]/room-op-receive';
import { createRemoteOpJournal } from '@/app/document/[id]/save-baseline';
import type { RoomConnectionOptions } from '@/app/document/[id]/useRoomConnection.types';
import { startClosedKeys } from './start-closed-key';
import { StartFromTemplates } from './StartFromTemplates';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));

// docs/specs/007-editor/start-diagramming.md "When it shows": a start is for a new or freshly opened canvas, never one
// whose only tab (a connected tab, its file gone to the Trash) was replaced by an empty Tab 1 mid-session.

const connected: Tab = {
  id: 'linked',
  name: 'Roadmap',
  elements: [],
  connection: { id: 'c1', app: 'liveplanner', itemId: 'p1' },
} as Tab;

beforeEach(() => {
  resetCommunityStartForTests();
  resetCommunityEnabledForTests();
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => Response.json({ communityEnabled: false, categories: {} })),
  );
});

afterEach(() => {
  cleanup();
  for (const id of ['tab-1', 'b', 'fresh']) startClosedKeys(id).forEach(restoreEmptyCard);
  localStorage.clear();
  vi.unstubAllGlobals();
});

// The room's tab list arriving on a session whose saved tabs are `saved`.
function receiveList(saved: Tab[], tabs: { id: string; name: string }[]) {
  let onScreen = saved;
  const opts = {
    markSeen: vi.fn(),
    setDocumentName: vi.fn(),
    countAppliedOp: vi.fn(),
    loadedTabIdsRef: { current: new Set(saved.map((t) => t.id)) },
    saveBaseline: {
      tabs: { current: saved },
      name: { current: 'Doc' },
      journal: { current: createRemoteOpJournal() },
    },
    applyRemoteOp: (update: (prev: Tab[]) => Tab[]) => {
      onScreen = update(onScreen);
    },
  } as unknown as RoomConnectionOptions;
  receiveRoomOp(
    'system',
    {
      kind: 'document-meta',
      name: 'Doc',
      tabs: tabs.map((t, i) => ({ ...t, orderIndex: i })),
    },
    {} as PresenceCoalescer,
    opts,
    new Map(),
    new Map(),
  );
  return () => onScreen;
}

const showStart = (tabId: string) =>
  render(
    <StartFromTemplates
      mode="diagram"
      tabId={tabId}
      onTemplate={vi.fn()}
      onOtherModeTemplate={vi.fn()}
    />,
  );

describe('a start over a tab list taken away mid-session', () => {
  it('removing the only connected tab leaves Tab 1 with no picker', () => {
    const onScreen = receiveList([connected], [{ id: 'tab-1', name: 'Tab 1' }]);
    expect(onScreen().map((t) => t.name)).toEqual(['Tab 1']);
    showStart('tab-1');
    expect(screen.queryByRole('heading', { name: 'Start Diagramming' })).toBeNull();
    // Closed in every mode, so a switch to Draw or Workshop opens none either; the tray still offers it.
    expect(startClosedKeys('tab-1').every(emptyCardDismissed)).toBe(true);
    // For this session only: nothing is written to storage, so opening the canvas again offers it.
    expect(localStorage.length).toBe(0);
  });

  it('a new document still shows it', () => {
    showStart('fresh');
    expect(screen.getByRole('heading', { name: 'Start Diagramming' })).toBeTruthy();
  });

  it('a list that keeps a saved tab closes nothing', () => {
    receiveList(
      [connected, { id: 'a', name: 'A', elements: [] }],
      [
        { id: 'a', name: 'A' },
        { id: 'b', name: 'B' },
      ],
    );
    showStart('b');
    expect(screen.getByRole('heading', { name: 'Start Diagramming' })).toBeTruthy();
  });
});
