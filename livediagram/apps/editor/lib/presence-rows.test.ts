import { describePresenceRows } from '@liveworkspace/editor-suites/presence-rows-suite';
import { describe, expect, it } from 'vitest';
import type { Participant } from './identity';
import { MAX_SELECTION_IDS } from '@livediagram/api-schema';
import {
  buildLaserTrailRows,
  buildParticipantsByTab,
  buildRemoteCursorRows,
  buildRemoteSelectionsByElement,
  remoteSelectionOf,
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

describe('buildLaserTrailRows', () => {
  it('puts the local trail first, then active-tab present peers', () => {
    const self = p('me', { color: '#fff' });
    const a = p('a', { color: '#aaa' });
    const rows = buildLaserTrailRows({
      localLaserTrail: [{ x: 0, y: 0, t: 1 }],
      remoteLaserTrails: new Map([
        ['a', { tabId: 't1', points: [{ x: 1, y: 1, t: 2 }] }],
        ['b', { tabId: 't2', points: [{ x: 2, y: 2, t: 3 }] }], // other tab -> dropped
      ]),
      livePresenceById: byId(self, a),
      selfId: 'me',
      selfColor: '#fff',
      activeId: 't1',
    });
    expect(rows.map((r) => r.participantId)).toEqual(['me', 'a']);
    expect(rows[0]!.color).toBe('#fff');
  });
});

describe('buildRemoteSelectionsByElement', () => {
  it("holds every element of a peer's multi-selection, not just its primary", () => {
    const a = p('a');
    const out = buildRemoteSelectionsByElement(
      new Map([
        // A marquee: no primary element, three held.
        ['a', remoteSelectionOf({ elementId: null, tabId: 't1', elementIds: ['x', 'y', 'z'] })],
      ]),
      byId(a),
      'me',
      't1',
    );
    expect([...out.keys()].sort()).toEqual(['x', 'y', 'z']);
    expect(out.get('y')!.map((s) => s.id)).toEqual(['a']);
  });
});

describe('remoteSelectionOf', () => {
  it('keeps only string ids, capped at MAX_SELECTION_IDS', () => {
    const many = Array.from({ length: MAX_SELECTION_IDS + 5 }, (_, i) => `e${i}`);
    expect(
      remoteSelectionOf({ elementId: 'a', tabId: 't', elementIds: [...many, 7] }).elementIds,
    ).toHaveLength(MAX_SELECTION_IDS);
    expect(remoteSelectionOf({ elementId: 'a', elementIds: [1, null] })).toEqual({
      elementId: 'a',
      tabId: undefined,
    });
    expect(remoteSelectionOf({ elementId: 'a', elementIds: 'a' })).not.toHaveProperty('elementIds');
  });
});
