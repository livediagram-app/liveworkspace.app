import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  inMeetingIds,
  meetingRoster,
  membersOf,
  publishMeetingRoster,
  resetMeetingRoster,
  useMeetingRoster,
} from './meeting-roster';

afterEach(resetMeetingRoster);

const config = { gender: 'm', hair: 'short', hairColour: 'brown' } as never;
const row = (id: string, x: number, avatar: Record<string, unknown> = {}) => ({
  id,
  name: id.toUpperCase(),
  color: '#123456',
  avatar: { x, y: 0, walking: false, config, ...avatar } as never,
});
const self = { name: 'You', color: '#000', config, meeting: 'space', muted: false };

// docs/specs/012-collaboration/blueprints/meetings.md "Performance and limits".
describe('the meeting roster', () => {
  it('publishes the people and their meetings, and nothing for a step', () => {
    expect(typeof useMeetingRoster).toBe('function');
    publishMeetingRoster({
      self,
      rows: [row('a', 1, { meeting: 'space', muted: true }), row('b', 1)],
    });
    const first = meetingRoster();
    expect(first.people.map((p) => [p.id, p.meeting, p.muted])).toEqual([
      ['', 'space', false],
      ['a', 'space', true],
      ['b', null, false],
    ]);
    publishMeetingRoster({
      self,
      rows: [row('a', 500, { meeting: 'space', muted: true }), row('b', 9)],
    });
    expect(meetingRoster()).toBe(first);
    expect(membersOf(first, 'space').map((p) => p.id)).toEqual(['', 'a']);
    expect([...inMeetingIds(first)]).toEqual(['a']);
  });

  it('reads a malformed meeting id as none, and muted only in a Meeting', () => {
    const told = vi.fn();
    publishMeetingRoster({ self: null, rows: [row('a', 1, { meeting: 'no way', muted: true })] });
    expect(meetingRoster().people).toEqual([
      expect.objectContaining({ id: 'a', meeting: null, muted: false }),
    ]);
    expect(told).not.toHaveBeenCalled();
  });
});
