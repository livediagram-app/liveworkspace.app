// This browser's Meeting (docs/specs/012-collaboration/meetings.md; blueprint "The view"): which meeting group you are
// in, null in the Space, and the Meeting view's shown page for the call. Memory only: a meeting id never outlives the
// visit, and the call and the broadcast read it from here.
import { useSyncExternalStore } from 'react';
import { SPACE_MEETING_ID } from '@livehuddle/api-schema';
import { createListeners } from '@liveworkspace/workbench/lib/listeners';
import { debugLog } from '@liveworkspace/workbench/lib/debug-log';
import { holdWalk } from '@livehuddle/avatar/walk-guard';

/** How you came to be in a Meeting: the tab's own, a Room's, or a side meeting from an invite. */
export type MeetingKind = 'space' | 'room' | 'side';
// `name`: a Room's name, for a Room's Meeting's title.
export type MeetingState = {
  readonly meetingId: string;
  readonly kind: MeetingKind;
  readonly name?: string;
};
/** The Room your feet are in, as the Space's call zones it (null: the open floor), for Switch to Meeting. */
export type SpaceZone = { readonly id: string; readonly name: string };

/** Which kind of Meeting an id from an invite is: the tab's own, a Room's, else a side meeting. */
export function meetingKindOf(meetingId: string): MeetingKind {
  if (meetingId === SPACE_MEETING_ID) return 'space';
  return meetingId.startsWith('room-') ? 'room' : 'side';
}

let state: MeetingState | null = null;
const listeners = createListeners();
let page: readonly string[] = [];
const pageListeners = createListeners();

/** Your Meeting, or null in the Space. */
export const meetingState = (): MeetingState | null => state;

/** Whether the Meeting view is on show: the walk and the tours hold while it is. */
export const meetingViewOpen = (): boolean => state !== null;

/** Into a Meeting: a no-op for the one you are in. */
export function enterMeeting(meetingId: string, kind: MeetingKind, name?: string): void {
  if (state?.meetingId === meetingId) return;
  debugLog('[meeting] enter', meetingId, kind);
  state = name ? { meetingId, kind, name } : { meetingId, kind };
  // The Meeting view covers the canvas: no key, press or stick reaches the walk while it shows.
  holdWalk('meeting', true);
  listeners.notify();
}

/** Back to the Space. */
export function leaveMeeting(): void {
  if (!state) return;
  debugLog('[meeting] leave', state.meetingId);
  state = null;
  holdWalk('meeting', false);
  page = [];
  listeners.notify();
  pageListeners.notify();
}

/** Told whenever you enter or leave a Meeting; returns its unsubscribe. */
export const onMeeting = (listener: () => void): (() => void) => listeners.subscribe(listener);

export function useMeeting(): MeetingState | null {
  return useSyncExternalStore(listeners.subscribe, meetingState, () => null);
}

/** The Meeting view's shown page, by presence id, so the call receives those cameras first. */
export const meetingPage = (): readonly string[] => page;

export function setMeetingPage(ids: readonly string[]): void {
  if (ids.length === page.length && ids.every((id, i) => id === page[i])) return;
  page = ids;
  pageListeners.notify();
}

export const onMeetingPage = (listener: () => void): (() => void) =>
  pageListeners.subscribe(listener);

// The Meeting view is drawn, not only entered: what covers the Space, so the opening screen need not wait for it.
let shown = false;
const shownListeners = createListeners();

/** The Meeting view telling it is on screen, or has gone. */
export function setMeetingShown(next: boolean): void {
  if (shown === next) return;
  shown = next;
  shownListeners.notify();
}

/** Whether the Meeting view covers the Space now. */
export function useMeetingShown(): boolean {
  const covers = useSyncExternalStore(
    shownListeners.subscribe,
    () => shown,
    () => false,
  );
  return covers;
}

let zone: SpaceZone | null = null;

/** Where your feet are in the Space (the canvas's call sets it as you cross a wall). */
export const spaceZone = (): SpaceZone | null => zone;
export function setSpaceZone(next: SpaceZone | null): void {
  zone = next;
}

/** A test's reset. */
export function resetMeeting(): void {
  state = null;
  holdWalk('meeting', false);
  zone = null;
  page = [];
  shown = false;
  listeners.clear();
  pageListeners.clear();
  shownListeners.clear();
}
