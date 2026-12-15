// Who is in which Meeting, as the Meeting view, the badges and the people list read it (docs/specs/012-collaboration/
// meetings.md "The Meeting view", "Staying in the Space"): the characters layer publishes everyone on your tab from the
// coarse copy, keyed by value, so a step publishes nothing and the view re-renders only when a fact it shows changes.
import { useSyncExternalStore } from 'react';
import { parseMeetingId } from '@livehuddle/api-schema';
import { peerAvatarConfig, type AvatarConfig } from '@livehuddle/avatar/config';
import { createListeners } from '@liveworkspace/workbench/lib/listeners';
import type { RemoteAvatarRow } from '@/lib/presence-rows';

/** A person as a tile shows them: no position, so walking changes none of it. */
export type MeetingPerson = {
  id: string;
  name: string;
  color: string;
  config: AvatarConfig;
  // Their meeting id, null in the Space.
  meeting: string | null;
  // In a Meeting, their microphone is not live.
  muted: boolean;
  self: boolean;
};

export type MeetingRoster = { readonly people: readonly MeetingPerson[] };

/** Your own tile's id: no presence id is empty. */
export const MEETING_SELF_ID = '';

const EMPTY: MeetingRoster = { people: [] };
let roster: MeetingRoster = EMPTY;
let rosterKey = '';
const listeners = createListeners();

export type RosterInput = {
  self: {
    name: string;
    color: string;
    config: AvatarConfig;
    meeting: string | null;
    muted: boolean;
  } | null;
  rows: readonly Pick<RemoteAvatarRow, 'id' | 'name' | 'color' | 'avatar'>[];
};

function keyOf(input: RosterInput): string {
  const s = input.self;
  const c = s?.config;
  let key = s
    ? `${s.name}|${s.color}|${c?.gender}|${c?.hair}|${c?.hairColour}|${c?.skin ?? ''}|${s.meeting ?? ''}|${s.muted}#`
    : '#';
  for (const row of input.rows) {
    const config = peerAvatarConfig(row.avatar.config);
    key += `${row.id}|${row.name}|${row.color}|${config.gender}|${config.hair}|${config.hairColour}|${config.skin ?? ''}|${
      parseMeetingId(row.avatar.meeting) ?? ''
    }|${row.avatar.muted === true};`;
  }
  return key;
}

function build(input: RosterInput): MeetingRoster {
  const people: MeetingPerson[] = [];
  if (input.self)
    people.push({
      id: MEETING_SELF_ID,
      name: input.self.name,
      color: input.self.color,
      config: input.self.config,
      meeting: input.self.meeting,
      muted: input.self.muted,
      self: true,
    });
  for (const row of input.rows) {
    const meeting = parseMeetingId(row.avatar.meeting);
    people.push({
      id: row.id,
      name: row.name,
      color: row.color,
      config: peerAvatarConfig(row.avatar.config),
      meeting,
      muted: meeting !== null && row.avatar.muted === true,
      self: false,
    });
  }
  return { people };
}

/** Publish the roster; nothing changes (and nobody re-renders) unless a fact it shows did. */
export function publishMeetingRoster(input: RosterInput): void {
  const key = keyOf(input);
  if (key === rosterKey) return;
  rosterKey = key;
  roster = build(input);
  listeners.notify();
}

export const meetingRoster = (): MeetingRoster => roster;

export function useMeetingRoster(): MeetingRoster {
  return useSyncExternalStore(listeners.subscribe, meetingRoster, meetingRoster);
}

/** The ids of everyone (but you) in a Meeting now: the people list's chips. */
export function inMeetingIds(r: MeetingRoster): ReadonlySet<string> {
  const ids = new Set<string>();
  for (const p of r.people) if (p.meeting && !p.self) ids.add(p.id);
  return ids;
}

/** Everyone in `meetingId`, you included. */
export const membersOf = (r: MeetingRoster, meetingId: string): MeetingPerson[] =>
  r.people.filter((p) => p.meeting === meetingId);

/** A test's reset. */
export function resetMeetingRoster(): void {
  roster = EMPTY;
  rosterKey = '';
  listeners.clear();
}
