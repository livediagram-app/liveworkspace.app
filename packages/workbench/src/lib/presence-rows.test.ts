// The presence rows every editor binds (each product's docs/specs/012-collaboration). Every editor runs
// presence-rows-suite over its own people; these are the parts only some of them pass.

import { describe, expect, it } from 'vitest';
import {
  buildLaserTrailRows,
  buildParticipantsByTab,
  buildRemoteCursorRows,
  buildRemoteSelectionsByElement,
  type ParticipantsByTabInput,
  type PresentPerson,
} from './presence-rows';

type Person = PresentPerson & { key?: string };
const person = (id: string, over: Partial<Person> = {}): Person => ({
  id,
  name: id.toUpperCase(),
  color: '#123456',
  status: 'online',
  ...over,
});
const byId = (...people: Person[]) => new Map(people.map((p) => [p.id, p] as const));
const identity = {
  keyOf: (p: Person) => p.key ?? p.id,
  statusOf: (idle: number) =>
    idle > 100 ? ('offline' as const) : idle > 10 ? ('away' as const) : ('online' as const),
};
const me = person('me');

function rows(people: Person[], over: Partial<ParticipantsByTabInput<Person>> = {}) {
  const map = buildParticipantsByTab<Person>(
    {
      shareable: true,
      teamId: null,
      activeId: 't1',
      selfParticipant: me,
      tabs: [{ id: 't1' }, { id: 't2' }],
      remoteTabFocus: new Map(),
      livePresence: [me, ...people],
      livePresenceById: byId(me, ...people),
      lastSeen: new Map(),
      now: 1000,
      ...over,
    },
    identity,
  );
  return Object.fromEntries(
    [...map].map(([tab, ps]) => [tab, ps.map((p) => `${p.id} ${p.status}`)]),
  );
}

describe('who is on each tab', () => {
  it('is nobody on a private item, and everybody once a team, a link or an agent shares it', () => {
    expect(rows([], { shareable: false })).toEqual({});
    for (const over of [{ teamId: 'team' }, { agentsPresent: true }])
      expect(rows([], { shareable: false, ...over })).toEqual({ t1: ['me online'] });
  });

  it('puts a peer whose tab is not known on the first, or on ours where there are none', () => {
    expect(rows([person('p')])).toEqual({ t1: ['me online', 'p online'] });
    expect(rows([person('p')], { tabs: [] })).toEqual({ t1: ['me online', 'p online'] });
  });

  it('reads a peer as away on another tab, and as their idle time says', () => {
    const focus = { remoteTabFocus: new Map([['p', 't2']]) };
    expect(rows([person('p')], focus)).toEqual({ t1: ['me online'], t2: ['p away'] });
    expect(rows([person('p')], { lastSeen: new Map([['p', 950]]) }).t1).toContain('p away');
    expect(rows([person('p')], { lastSeen: new Map([['p', 1]]) }).t1).toContain('p offline');
  });

  it('keeps one avatar of a person open twice, the newest, and none of our own other tabs', () => {
    const people = [
      person('p1', { key: 'p' }),
      person('p2', { key: 'p' }),
      person('mine', { key: 'me' }),
    ];
    const lastSeen = new Map([
      ['p1', 990],
      ['p2', 995],
    ]);
    expect(rows(people, { lastSeen })).toEqual({ t1: ['me online', 'p2 online'] });
    const older = { lastSeen: new Map([['p2', 990]]) };
    expect(rows(people, older)).toEqual({ t1: ['me online', 'p1 online'] });
  });

  it('skips our own focus and that of someone who has left', () => {
    const remoteTabFocus = new Map([
      ['me', 't2'],
      ['gone', 't2'],
    ]);
    expect(rows([], { remoteTabFocus })).toEqual({ t1: ['me online'] });
  });

  it('shows side by side on both tabs, each with the status it earns', () => {
    const beside = (tab: string, other: string, idle = 0) =>
      rows([person('p')], {
        remoteTabFocus: new Map([['p', tab]]),
        remoteBesideTabs: new Map([['p', other]]),
        lastSeen: new Map([['p', 1000 - idle]]),
      });
    expect(beside('t2', 't1')).toEqual({ t1: ['me online', 'p online'], t2: ['p away'] });
    expect(beside('t1', 't2')).toEqual({ t1: ['me online', 'p online'], t2: ['p away'] });
    expect(beside('t1', 't2', 500)).toEqual({ t1: ['me online', 'p offline'], t2: ['p offline'] });
    expect(beside('t1', 't1')).toEqual({ t1: ['me online', 'p online'] });
    expect(rows([], { selfBesideTabId: 't2' })).toEqual({ t1: ['me online'], t2: ['me online'] });
  });
});

describe('remote cursors', () => {
  const people = byId(person('a', { picture: 'a.png' }), person('b'), person('w'));
  const at = (over = {}) => ({ tabId: 't1', x: 1, y: 2, ...over });

  it('are those on this tab, of people here, never ours nor one that left the canvas', () => {
    const cursors = new Map([
      ['a', at()],
      ['b', at({ tabId: 't2' })],
      ['me', at()],
      ['gone', at()],
      ['w', null],
    ]);
    expect(buildRemoteCursorRows(cursors, people, 'me', 't1')).toEqual([
      { id: 'a', name: 'A', color: '#123456', x: 1, y: 2, picture: 'a.png' },
    ]);
  });

  it('carry the card they are over, and leave out someone who walks a character', () => {
    const anchor = { id: 'card', fx: 0.5, fy: 0.5 };
    const cursors = new Map([
      ['b', at({ anchor })],
      ['w', at()],
    ]);
    const got = buildRemoteCursorRows(cursors, people, 'me', 't1', new Set(['w']));
    expect(got).toEqual([{ id: 'b', name: 'B', color: '#123456', x: 1, y: 2, anchor }]);
  });
});

describe('laser trails', () => {
  const points = [{ x: 1, y: 1, t: 1 }] as never[];
  it("are ours first with our own pen, then the peers' on this tab", () => {
    const got = buildLaserTrailRows<string>({
      localLaserTrail: points,
      remoteLaserTrails: new Map([
        ['a', { tabId: 't1', points, config: 'thick' }],
        ['b', { tabId: 't2', points }],
        ['me', { tabId: 't1', points }],
        ['gone', { tabId: 't1', points }],
      ]),
      livePresenceById: byId(person('a'), person('b')),
      selfId: 'me',
      selfColor: '#fff',
      activeId: 't1',
      selfLaserConfig: 'thin',
    });
    expect(got.map((r) => [r.participantId, r.config])).toEqual([
      ['me', 'thin'],
      ['a', 'thick'],
    ]);
  });

  it('are none of ours while we draw none', () => {
    const none = { localLaserTrail: [], remoteLaserTrails: new Map(), livePresenceById: new Map() };
    expect(
      buildLaserTrailRows({ ...none, selfId: 'me', selfColor: '#fff', activeId: 't1' }),
    ).toEqual([]);
  });
});

describe('remote selections', () => {
  const people = byId(person('a', { picture: 'a.png' }), person('v', { role: 'view' }));
  const selections = new Map([
    ['a', { elementId: 'e', tabId: 't1', elementIds: ['e', 'f'] }],
    ['v', { elementId: 'e' }],
    ['me', { elementId: 'e', tabId: 't1' }],
    ['gone', { elementId: 'e', tabId: 't1' }],
  ]);
  const held = (pictures: boolean, tab = 't1') =>
    Object.fromEntries(buildRemoteSelectionsByElement(selections, people, 'me', tab, { pictures }));

  it('hold every element of an editor, and none of a Viewer', () => {
    const { e, f } = held(false);
    expect(e!.map((s) => [s.id, s.holds])).toEqual([
      ['a', true],
      ['v', false],
    ]);
    expect(f!.map((s) => s.id)).toEqual(['a']);
  });

  it('leave out another tab, and keep a peer too old to name one', () => {
    expect(held(false, 't2').e!.map((s) => s.id)).toEqual(['v']);
  });

  it("carry the peer's picture only where the product shows it", () => {
    expect(held(false).e![0]).not.toHaveProperty('picture');
    expect(held(true).e![0]).toHaveProperty('picture', 'a.png');
    expect(held(true).e![1]).not.toHaveProperty('picture');
  });
});
