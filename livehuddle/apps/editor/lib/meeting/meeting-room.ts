// The room behind a Meeting started in livehuddle itself (docs/specs/012-collaboration/meetings.md "The room behind it",
// Work Tracker 2073): the person's choice in Settings › Calls, the same one a call from any other app uses, Team Pod
// until they choose. Whatever is stored, a Meeting always has a room to open over.
import { CALL_ROOM_FALLBACK, readCallRoom } from '@liveworkspace/index-client';
import { templateKindOf, type TemplateKind } from '@livehuddle/templates';
import { fetchUserPreferences, readUserPreferences } from '@/lib/user-preferences';

/** How long a new Meeting waits for the account's settings before it goes by this browser's copy of them. */
export const MEETING_ROOM_WAIT_MS = 400;

/** The room this browser's copy of the settings names. */
export const meetingRoom = (): TemplateKind =>
  templateKindOf(readCallRoom(readUserPreferences())) ?? CALL_ROOM_FALLBACK;

/**
 * The room for a Meeting a link starts, where nothing has read the account's settings yet: a choice made in another app
 * or on another device counts, and an account that can't be read, or is slow, holds nothing up. The read is the page's
 * one (user-preferences.ts), so the editor that opens next doesn't ask again.
 */
export async function accountMeetingRoom(
  accountUserId: string | null | undefined,
): Promise<TemplateKind> {
  if (accountUserId) {
    let timer: ReturnType<typeof setTimeout> | undefined;
    await Promise.race([
      fetchUserPreferences(accountUserId).catch(() => null),
      new Promise((done) => {
        timer = setTimeout(done, MEETING_ROOM_WAIT_MS);
      }),
    ]);
    clearTimeout(timer);
  }
  return meetingRoom();
}
