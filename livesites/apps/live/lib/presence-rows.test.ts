import { describe, expect, it } from 'vitest';
import type { Participant } from '@liveworkspace/workbench/lib/identity';
import { buildParticipantsByTab, buildRemoteCursorRows } from './presence-rows';

const p = (id: string, over: Partial<Participant> = {}): Participant => ({
  id,
  name: id.toUpperCase(),
  color: '#123456',
  status: 'online',
  ...over,
});

const byId = (...ps: Participant[]) => new Map(ps.map((x) => [x.id, x] as const));

describe('buildParticipantsByTab', () => {
  const self = p('me');
  const common = {
    activeId: 't1',
    selfParticipant: self,
    tabs: [{ id: 't1' }, { id: 't2' }],
    siteTeamId: null,
    now: 1000,
  };

  // docs/specs/007-editor/split-view.md "Presence"
  it('shows someone working side by side on both of their tabs', () => {
    const peer = p('peer');
    const m = buildParticipantsByTab({
      ...common,
      tabs: [{ id: 't1' }, { id: 't2' }, { id: 't3' }],
      siteShareable: true,
      remoteTabFocus: new Map([['peer', 't2']]),
      remoteBesideTabs: new Map([['peer', 't1']]),
      selfBesideTabId: 't3',
      livePresence: [self, peer],
      livePresenceById: byId(self, peer),
      lastSeen: new Map([['peer', 1000]]),
    });
    // The peer edits t2 and has t1 beside it: on both, online on ours (we are on t1).
    expect(m.get('t2')?.map((x) => x.id)).toEqual(['peer']);
    expect(m.get('t1')?.find((x) => x.id === 'peer')?.status).toBe('online');
    // We show on our own other pane's tab too.
    expect(m.get('t3')?.map((x) => x.id)).toEqual(['me']);
  });

  it('returns an empty map for a private (unshared) design', () => {
    const m = buildParticipantsByTab({
      ...common,
      siteShareable: false,
      remoteTabFocus: new Map(),
      livePresence: [self],
      livePresenceById: byId(self),
      lastSeen: new Map(),
    });
    expect(m.size).toBe(0);
  });

  it('shows presence for a team site even when not shared (docs/specs/013-workspace/team-shared-sites.md)', () => {
    const m = buildParticipantsByTab({
      ...common,
      siteShareable: false,
      siteTeamId: 'team-1',
      remoteTabFocus: new Map(),
      livePresence: [self],
      livePresenceById: byId(self),
      lastSeen: new Map(),
    });
    expect(m.size).toBeGreaterThan(0);
  });

  it('always puts self online on the active tab when shared', () => {
    const m = buildParticipantsByTab({
      ...common,
      siteShareable: true,
      remoteTabFocus: new Map(),
      livePresence: [self],
      livePresenceById: byId(self),
      lastSeen: new Map(),
    });
    expect(m.get('t1')).toEqual([{ ...self, status: 'online', lastActiveAt: 1000 }]);
  });

  it('marks a recent peer on my tab online, on another tab away', () => {
    const a = p('a');
    const b = p('b');
    const m = buildParticipantsByTab({
      ...common,
      siteShareable: true,
      remoteTabFocus: new Map([
        ['a', 't1'],
        ['b', 't2'],
      ]),
      livePresence: [self, a, b],
      livePresenceById: byId(self, a, b),
      lastSeen: new Map([
        ['a', 1000],
        ['b', 1000],
      ]),
    });
    expect(m.get('t1')!.find((x) => x.id === 'a')!.status).toBe('online');
    expect(m.get('t2')!.find((x) => x.id === 'b')!.status).toBe('away');
  });

  it('lets idle override tab-focus (long-idle peer is offline)', () => {
    const a = p('a');
    const m = buildParticipantsByTab({
      ...common,
      siteShareable: true,
      remoteTabFocus: new Map([['a', 't1']]), // on my tab...
      livePresence: [self, a],
      livePresenceById: byId(self, a),
      lastSeen: new Map([['a', 1000 - 60 * 60 * 1000]]), // ...but idle an hour
    });
    expect(m.get('t1')!.find((x) => x.id === 'a')!.status).toBe('offline');
  });

  it('defaults a joiner with no tab-focus op to the first tab', () => {
    const a = p('a');
    const m = buildParticipantsByTab({
      ...common,
      siteShareable: true,
      remoteTabFocus: new Map(), // no focus op yet
      livePresence: [self, a],
      livePresenceById: byId(self, a),
      lastSeen: new Map([['a', 1000]]),
    });
    // tabs[0] is t1 (the active tab) -> online
    expect(m.get('t1')!.some((x) => x.id === 'a')).toBe(true);
  });

  it('drops our own other browser tabs, which share our collab key (docs/specs/012-collaboration/collaborator-enhancements.md)', () => {
    const me = p('me', { key: 'k-me' });
    const myOtherTab = p('sock-2', { key: 'k-me' });
    const m = buildParticipantsByTab({
      ...common,
      selfParticipant: me,
      siteShareable: true,
      remoteTabFocus: new Map([['sock-2', 't2']]),
      livePresence: [me, myOtherTab],
      livePresenceById: byId(me, myOtherTab),
      lastSeen: new Map([['sock-2', 1000]]),
    });
    expect([...m.values()].flat().map((x) => x.id)).toEqual(['me']);
  });

  it("collapses a peer's several connections to their most recently active one", () => {
    const stale = p('sock-a1', { key: 'k-a' });
    const fresh = p('sock-a2', { key: 'k-a' });
    const m = buildParticipantsByTab({
      ...common,
      siteShareable: true,
      remoteTabFocus: new Map([
        ['sock-a1', 't1'],
        ['sock-a2', 't2'],
      ]),
      livePresence: [self, stale, fresh],
      livePresenceById: byId(self, stale, fresh),
      lastSeen: new Map([
        ['sock-a1', 500],
        ['sock-a2', 900],
      ]),
    });
    expect(m.get('t1')!.map((x) => x.id)).toEqual(['me']);
    expect(m.get('t2')!.map((x) => x.id)).toEqual(['sock-a2']);
  });

  it('keeps peers with no collab key apart (older clients fall back to their id)', () => {
    const a = p('a');
    const b = p('b');
    const m = buildParticipantsByTab({
      ...common,
      siteShareable: true,
      remoteTabFocus: new Map([
        ['a', 't1'],
        ['b', 't1'],
      ]),
      livePresence: [self, a, b],
      livePresenceById: byId(self, a, b),
      lastSeen: new Map(),
    });
    expect(m.get('t1')!.map((x) => x.id)).toEqual(['me', 'a', 'b']);
  });
});

describe('buildRemoteCursorRows', () => {
  const self = p('me');
  const a = p('a');
  it('keeps active-tab peer cursors, drops self / off-canvas / other-tab', () => {
    const cursors = new Map<string, { tabId: string; x: number; y: number } | null>([
      ['me', { tabId: 't1', x: 1, y: 1 }], // self -> dropped
      ['a', { tabId: 't1', x: 5, y: 6 }], // kept
      ['b', null], // off-canvas -> dropped
      ['c', { tabId: 't2', x: 9, y: 9 }], // other tab -> dropped
    ]);
    const rows = buildRemoteCursorRows(cursors, byId(self, a, p('c')), 'me', 't1');
    expect(rows).toEqual([{ id: 'a', name: 'A', color: '#123456', x: 5, y: 6 }]);
  });
});
