// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { renderHook } from '@testing-library/react';
import type { Tab } from '@livesites/design';
import type { Participant } from '@liveworkspace/workbench/lib/identity';
import { usePresenceRows } from './usePresenceRows';

const p = (id: string): Participant => ({ id, name: id, color: '#123456', status: 'online' });
const self = p('me');
const peer = p('peer');

const rows = () =>
  renderHook(() =>
    usePresenceRows({
      siteShareable: true,
      siteTeamId: null,
      activeId: 't1',
      selfParticipant: self,
      tabs: [{ id: 't1', elements: [] } as unknown as Tab],
      livePresence: [self, peer],
      liveAgents: [],
      presenceClock: { now: 1000, lastSeen: new Map([['peer', 1000]]) },
      remoteTabFocus: new Map([['peer', 't1']]),
      remoteCursors: new Map([
        ['peer', { tabId: 't1', x: 10, y: 20 }],
        ['me', { tabId: 't1', x: 1, y: 2 }],
      ]),
    }),
  ).result.current;

describe('usePresenceRows', () => {
  it("shows a peer's cursor, and none of our own", () => {
    const r = rows();
    expect(r.remoteCursorRows.map((c) => c.id)).toEqual(['peer']);
  });
});
