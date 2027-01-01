// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import type { Tab } from '@liveplanner/project';
import { api, describeRoomResync } from '@liveworkspace/editor-suites/room-resync-suite';
import { describe, expect, it, vi } from 'vitest';

// docs/specs/012-collaboration/resync-without-reload.md, over this editor's own save baseline and api.
const suite = vi.hoisted(() => () => import('@liveworkspace/editor-suites/room-resync-suite'));
vi.mock('@/lib/api-client', async () => (await suite()).apiClientMock('project'));
vi.mock('@/lib/telemetry', () => ({ track: () => {} }));

import { createRemoteOpJournal, foldRemoteOpIntoBaseline } from './save-baseline';
import { useRoomResync } from './useRoomResync';

describeRoomResync({
  noun: 'project',
  useRoomResync,
  createRemoteOpJournal,
  foldRemoteOpIntoBaseline,
  sharedNamesItem: false,
});

const t = (id: string): Tab => ({ id, name: id, elements: [] });

describe('useRoomResync and a form', () => {
  // docs/specs/012-collaboration/collab-race-hardening.md "A form's changes travel with what changed".
  it('gives the present its unsaved edits back, and an undo snapshot what others changed', async () => {
    const form = (heading: string): Tab => ({
      ...t('a'),
      kind: 'form',
      form: { v: 1, heading, sections: [] },
    });
    api.apiLoadTabRevisioned.mockResolvedValue({ tab: form('Theirs'), rev: 3 });
    let applied: ((tabs: Tab[]) => Tab[]) & { onSnapshot?: (tabs: Tab[]) => Tab[] };
    const { result } = renderHook(() =>
      useRoomResync({
        projectId: 'd1',
        selfId: 'me',
        sessionShareCode: null,
        tabsRef: { current: [form('Typing')] },
        loadedTabIdsRef: { current: new Set(['a']) },
        applyRemoteOp: (op) => {
          applied = op;
        },
        lastSavedTabsRef: { current: [form('Saved')] },
        setTabLoadErrors: () => {},
        noteChangesetSeen: () => {},
        savedRevOf: () => undefined,
        setProjectName: () => {},
        lastSavedNameRef: { current: 'Doc' },
      }),
    );
    await act(() => result.current({ tabIds: ['a'] }));
    expect(applied!([form('Typing')])[0]!.form!.heading).toBe('Typing');
    expect(applied!.onSnapshot!([form('Older')])[0]!.form!.heading).toBe('Theirs');
  });
});
