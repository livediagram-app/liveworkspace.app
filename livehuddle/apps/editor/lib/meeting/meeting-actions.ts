// Switching between the Space and a Meeting (docs/specs/012-collaboration/meetings.md "Switching", "Opens As"): which
// meeting group a switch joins, leaving one, and the browser tab's memory of having gone to the Space on a tab that
// opens as a Meeting. Each is one hearing step on the same call: nothing rejoins.
import { roomMeetingId, SPACE_MEETING_ID } from '@livehuddle/api-schema';
import type { TabOpensAs } from '@livehuddle/document';
import { track } from '@/lib/telemetry';
import { enterMeeting, leaveMeeting, meetingState, type SpaceZone } from './meeting-store';

const LEFT_KEY = 'livehuddle:v1:left-meeting:';

/** This browser tab went to the Space from `tabId`'s Meeting this session. Storage can be blocked: then never. */
export function leftMeeting(tabId: string): boolean {
  try {
    return sessionStorage.getItem(LEFT_KEY + tabId) !== null;
  } catch {
    return false;
  }
}

function markLeft(tabId: string, left: boolean): void {
  try {
    if (left) sessionStorage.setItem(LEFT_KEY + tabId, '1');
    else sessionStorage.removeItem(LEFT_KEY + tabId);
  } catch {
    // Blocked storage: a reload opens the Meeting again, which is the tab's own default.
  }
}

/**
 * Switch to Meeting from the Space: inside a Room its Meeting, on the open floor the tab's. `zone` is the Room your
 * feet are in, null on the open floor. A tab that opens as a Meeting has one Meeting, wherever you stand: the furniture
 * behind a call is often one Room, and going back must never put you in another Meeting than the people you left.
 */
export function switchToMeeting(
  tabId: string,
  zone: SpaceZone | null,
  opensAs: TabOpensAs = 'space',
): void {
  const room = zone && opensAs !== 'meeting' ? roomMeetingId(zone.id) : null;
  if (room) enterMeeting(room, 'room', zone?.name);
  else enterMeeting(SPACE_MEETING_ID, 'space');
  markLeft(tabId, false);
  track('Canvas', 'Used', 'MeetingSwitch');
}

/** The tab's own Meeting, as Opens As or Start a Meeting enter it. */
export function openTabMeeting(tabId: string): void {
  enterMeeting(SPACE_MEETING_ID, 'space');
  markLeft(tabId, false);
}

/** Start a Meeting (the start screen, `/new?as=meeting`): the tab's own Meeting, counted as a Meeting start. */
export function startMeeting(tabId: string): void {
  openTabMeeting(tabId);
  track('Canvas', 'Used', 'MeetingStart');
}

/** Go to Space (or Leave Meeting): back where your character stands, remembered for this tab. */
export function goToSpace(tabId: string): void {
  if (!meetingState()) return;
  leaveMeeting();
  markLeft(tabId, true);
  track('Canvas', 'Used', 'SpaceSwitch');
}
