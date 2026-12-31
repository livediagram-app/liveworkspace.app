// The item a call is about, for the Meeting view (docs/specs/012-collaboration/calls-from-items.md "The item in a
// Meeting", Work Tracker 1937): the editor's call read hands it here, and the view pins it as its large tile. Memory
// only, one Space at a time, as the meeting store is; null in a Space that is no call.
import { useEffect, useSyncExternalStore } from 'react';
import type { SpaceCall } from '@liveworkspace/index-client';
import type { LiveItem } from '@livehuddle/document';
import { createListeners } from '@liveworkspace/workbench/lib/listeners';

/** The call's item as the Meeting view shows it: the live embed's link, its name and the call's, for Open Item. */
export type MeetingItem = {
  readonly live: LiveItem;
  readonly title: string;
  readonly call: Pick<SpaceCall, 'item'>;
};

let item: MeetingItem | null = null;
const listeners = createListeners();

/** The call's item, or null: a Space that is no call, or an item no live embed shows (a Space is never one,
 *  nor a person, whose file is private, nor, until live embeds reach it, a site). */
export function meetingItemOf(call: Pick<SpaceCall, 'item'> | null): MeetingItem | null {
  if (!call) return null;
  const { app, id } = call.item;
  if (app === 'livehuddle' || app === 'livesites' || app === 'livepeople') return null;
  return {
    live: { app, itemId: id },
    title: call.item.title.trim() || 'Untitled',
    call: { item: call.item },
  };
}

const same = (a: MeetingItem | null, b: MeetingItem | null): boolean =>
  a === b ||
  (!!a &&
    !!b &&
    a.live.app === b.live.app &&
    a.live.itemId === b.live.itemId &&
    a.title === b.title &&
    a.call.item.link === b.call.item.link);

/** Sets the call's item (the editor's call read); a read that names the same item changes nothing. */
export function setMeetingItem(next: MeetingItem | null): void {
  if (same(item, next)) return;
  item = next;
  listeners.notify();
}

export const meetingItem = (): MeetingItem | null => item;

export function useMeetingItem(): MeetingItem | null {
  return useSyncExternalStore(listeners.subscribe, meetingItem, () => null);
}

/** Hands the editor's call read to the Meeting view while the Space is open; nothing once it closes. */
export function useHandMeetingItem(call: Pick<SpaceCall, 'item'> | null): void {
  useEffect(() => setMeetingItem(meetingItemOf(call)), [call]);
  useEffect(() => () => setMeetingItem(null), []);
}
