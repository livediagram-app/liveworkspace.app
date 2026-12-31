import { describePresenceRows } from '@liveworkspace/editor-suites/presence-rows-suite';
import { describe, expect, it } from 'vitest';
import type { Participant } from './identity';
import type { AvatarPresence } from '@livehuddle/api-schema';
import {
  buildParticipantsByTab,
  buildRemoteAvatarRows,
  buildRemoteCursorRows,
  buildRemoteSelectionsByElement,
  remoteSelectionOf,
  walkerKey,
} from './presence-rows';

describePresenceRows({
  noun: 'document',
  buildParticipantsByTab,
  buildRemoteCursorRows,
  buildRemoteSelectionsByElement,
});

const p = (id: string, over: Partial<Participant> = {}): Participant => ({
  id,
  name: id.toUpperCase(),
  color: '#123456',
  status: 'online',
  ...over,
});

const byId = (...ps: Participant[]) => new Map(ps.map((x) => [x.id, x] as const));

describe('buildRemoteCursorRows', () => {
  const self = p('me');
  // docs/specs/008-canvas/avatar-mode.md "Cursors while walking" (Work Tracker 706): a peer with a character on the tab
  // shows no cursor or name pill; an Editor building, with none, keeps theirs, so walkers still see them at work.
  it('drops the cursor of a peer who walks a character on the tab, and keeps an Editor building', () => {
    const cursors = new Map([
      ['walker', { tabId: 't1', x: 1, y: 1 }],
      ['editor', { tabId: 't1', x: 5, y: 6 }],
    ]);
    const avatars = new Map([
      ['walker', { tabId: 't1' }],
      // A character left behind on another tab is not on this one.
      ['editor', { tabId: 't2' }],
    ]);
    const key = walkerKey(avatars, 't1');
    expect(key).toBe('walker');
    const rows = buildRemoteCursorRows(
      cursors,
      byId(self, p('walker'), p('editor')),
      'me',
      't1',
      new Set(key.split('\n')),
    );
    expect(rows.map((r) => r.id)).toEqual(['editor']);
  });
  it('keys the walkers by value: sorted, and none whose tab focus moved on', () => {
    const avatars = new Map([
      ['b', { tabId: 't1' }],
      ['a', { tabId: 't1' }],
      ['rode-away', { tabId: 't1' }],
    ]);
    expect(walkerKey(avatars, 't1', new Map([['rode-away', 't2']]))).toBe('a\nb');
    expect(walkerKey(new Map(), 't1')).toBe('');
  });
});

describe('buildRemoteAvatarRows', () => {
  const walker: AvatarPresence = {
    x: 10,
    y: 20,
    facing: 'left',
    config: { gender: 'female', clothing: 'dress', hair: 'long', size: 'regular' },
    walking: true,
    stepFrame: 1,
    lift: 0,
    wave: null,
  };
  const entry = (tabId: string) => ({ tabId, avatar: walker });

  it('joins each peer character with their live name + colour', () => {
    const peer = p('peer', { name: 'Ada', color: '#ff0000' });
    const rows = buildRemoteAvatarRows(new Map([['peer', entry('t1')]]), byId(peer), 'me', 't1');
    expect(rows).toEqual([
      { id: 'peer', name: 'Ada', color: '#ff0000', avatar: walker, glideMs: 33 },
    ]);
  });

  // docs/specs/009-elements/social-pieces.md "A game": a game piece plays only an Editor or a Participant.
  it('carries the peer’s share role when the room stamped one', () => {
    const peer = p('peer', { role: 'participate' });
    const rows = buildRemoteAvatarRows(new Map([['peer', entry('t1')]]), byId(peer), 'me', 't1');
    expect(rows[0]?.role).toBe('participate');
  });

  // docs/specs/008-canvas/avatar-mode.md "A peer's steps glide, in every room"
  it('glides a busy room’s characters over its slower step', () => {
    const crowd = Array.from({ length: 11 }, (_, i) => p(`p${i}`));
    const rows = buildRemoteAvatarRows(new Map([['p1', entry('t1')]]), byId(...crowd), 'me', 't1');
    expect(rows[0]?.glideMs).toBe(50);
  });

  it('glides a small room’s character over the gap its last two moves arrived apart', () => {
    const peer = p('peer');
    const rows = buildRemoteAvatarRows(
      new Map([['peer', { ...entry('t1'), gapMs: 69 }]]),
      byId(peer),
      'me',
      't1',
    );
    expect(rows[0]?.glideMs).toBe(69);
  });

  // A peer who travelled (avatar-mode.md "Changing tab") leaves their last packet here; their tab-focus moved on.
  it('drops a peer whose tab-focus has left the tab their character was on', () => {
    const peer = p('peer');
    const avatars = new Map([['peer', entry('t1')]]);
    expect(
      buildRemoteAvatarRows(avatars, byId(peer), 'me', 't1', new Map([['peer', 't2']])),
    ).toEqual([]);
    expect(
      buildRemoteAvatarRows(avatars, byId(peer), 'me', 't1', new Map([['peer', 't1']])),
    ).toHaveLength(1);
  });

  it('drops self, other tabs, and participants who have left the room', () => {
    const peer = p('peer');
    const rows = buildRemoteAvatarRows(
      new Map([
        ['me', entry('t1')],
        ['peer', entry('t2')],
        ['ghost', entry('t1')],
      ]),
      byId(peer),
      'me',
      't1',
    );
    expect(rows).toEqual([]);
  });
});

describe('buildRemoteSelectionsByElement', () => {
  // docs/specs/007-editor/editor-app.md "The whole selection holds" (Work Tracker 862): a marquee holds every element, and an
  // element let go of until its change lands holds with no primary element.
  it("holds every element of a peer's whole selection, with or without a primary element", () => {
    const out = buildRemoteSelectionsByElement(
      new Map([
        ['a', remoteSelectionOf({ elementId: null, tabId: 't1', elementIds: ['x', 'y', 7] })],
        ['b', remoteSelectionOf({ elementId: 'y', tabId: 't1' })],
      ]),
      byId(p('a'), p('b')),
      'me',
      't1',
    );
    expect(out.get('x')!.map((s) => s.id)).toEqual(['a']);
    expect(out.get('y')!.map((s) => s.id)).toEqual(['a', 'b']);
  });
});
