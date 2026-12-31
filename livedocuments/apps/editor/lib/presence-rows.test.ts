import { describePresenceRows } from '@liveworkspace/editor-suites/presence-rows-suite';
import { describe, expect, it } from 'vitest';
import type { Participant } from './identity';
import {
  buildLaserTrailRows,
  buildParticipantsByTab,
  buildRemoteCursorRows,
  buildRemoteSelectionsByElement,
  remoteSelectionOf,
  shownRemoteSelections,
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

describe('shownRemoteSelections', () => {
  const byElement = new Map([['e1', [{ id: 'b', name: 'B', color: '#f00', holds: true }]]]);

  it('draws every remote selection while editing', () => {
    expect(shownRemoteSelections(byElement, false)).toBe(byElement);
  });

  it('draws none on a presented slide, the same empty map each time', () => {
    const shown = shownRemoteSelections(byElement, true);
    expect(shown.size).toBe(0);
    expect(shownRemoteSelections(byElement, true)).toBe(shown);
  });
});
