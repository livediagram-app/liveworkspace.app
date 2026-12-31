import { describePresenceRows } from '@liveworkspace/editor-suites/presence-rows-suite';
import { describe, expect, it } from 'vitest';
import type { Participant } from './identity';
import {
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
