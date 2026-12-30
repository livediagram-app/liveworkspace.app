import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CALL_ROOMS } from '@liveworkspace/index-client';
import { TEMPLATES, templateFloors } from '@livehuddle/templates';
import { TemplatePreview } from '@livehuddle/template-previews';
import { buildTemplate } from '@/lib/template-builders';

// docs/specs/012-collaboration/meetings.md "The room behind it" and liveworkspace/docs/specs/004-index/item-calls.md
// "The room behind a new Meeting" (Work Tracker 2073).

const prefs = vi.hoisted(() => ({
  stored: {} as Record<string, unknown>,
  fetch: vi.fn<(owner: string) => Promise<unknown>>(),
}));
vi.mock('@/lib/user-preferences', () => ({
  readUserPreferences: () => prefs.stored,
  fetchUserPreferences: prefs.fetch,
}));

import { accountMeetingRoom, MEETING_ROOM_WAIT_MS, meetingRoom } from './meeting-room';

beforeEach(() => {
  prefs.stored = {};
  prefs.fetch.mockReset().mockResolvedValue(null);
});
afterEach(() => vi.useRealTimers());

describe('the rooms offered', () => {
  it.each(CALL_ROOMS.map((room) => [room.kind, room] as const))(
    '%s is a template of one floor, under its own title, with a picture',
    (kind, room) => {
      const template = TEMPLATES.find((t) => t.kind === kind);
      expect(template?.title).toBe(room.name);
      expect(template?.hidden).toBeFalsy();
      // One tab opens as the Meeting; another floor would open as a second one.
      expect(templateFloors(kind)).toEqual([]);
      expect(TemplatePreview({ kind })).not.toBeNull();
    },
  );

  it('says which have a Screen as their templates do', () => {
    for (const room of CALL_ROOMS) {
      const screens = buildTemplate(room.kind, 0, 0).filter(
        (el) => el.type === 'shape' && el.shape === 'screen',
      );
      expect([room.kind, screens.length > 0]).toEqual([room.kind, room.screen]);
    }
  });
});

describe('a Meeting’s room', () => {
  it('is Team Pod until another is chosen, and for one that has gone', () => {
    expect(meetingRoom()).toBe('team-pod');
    prefs.stored = { callRoom: 'cafe' };
    expect(meetingRoom()).toBe('cafe');
    prefs.stored = { callRoom: 'war-room' };
    expect(meetingRoom()).toBe('team-pod');
  });

  it('is the account’s choice, made in another app since', async () => {
    prefs.stored = { callRoom: 'cafe' };
    prefs.fetch.mockImplementation(async () => (prefs.stored = { callRoom: 'document-room' }));
    expect(await accountMeetingRoom('user_ada')).toBe('document-room');
    expect(prefs.fetch).toHaveBeenCalledWith('user_ada');
  });

  it('goes by this browser’s copy when the account can’t be read or is slow, and for a guest', async () => {
    prefs.stored = { callRoom: 'cafe' };
    prefs.fetch.mockRejectedValueOnce(new Error('offline'));
    expect(await accountMeetingRoom('user_ada')).toBe('cafe');
    expect(await accountMeetingRoom(null)).toBe('cafe');
    expect(prefs.fetch).toHaveBeenCalledTimes(1);
    vi.useFakeTimers();
    prefs.fetch.mockReturnValueOnce(new Promise(() => undefined));
    const slow = accountMeetingRoom('user_ada');
    await vi.advanceTimersByTimeAsync(MEETING_ROOM_WAIT_MS);
    expect(await slow).toBe('cafe');
  });
});
