'use client';

// The characters layer's side of the meeting roster (lib/meeting/meeting-roster.ts): everyone on your tab from the
// coarse copy, and you while walking, with your Meeting and whether your microphone is live. Published after each
// render; the roster's key makes a step a no-op.
import { useEffect } from 'react';
import type { AvatarConfig } from '@livehuddle/avatar/config';
import { useMicOn } from '@/lib/calls/calls-store';
import { useMeeting } from '@/lib/meeting/meeting-store';
import { publishMeetingRoster, type RosterInput } from '@/lib/meeting/meeting-roster';

export function useMeetingRosterPublisher({
  rows,
  self,
  canSpeak,
}: {
  rows: RosterInput['rows'];
  self: { name: string; color: string; config: AvatarConfig } | null;
  // A Participant or an Editor: a Viewer's microphone is never live.
  canSpeak: boolean;
}): void {
  const meeting = useMeeting()?.meetingId ?? null;
  // Re-renders only when the microphone flips, never on a level tick (the characters layer is heavy).
  const live = useMicOn() && canSpeak;
  const name = self?.name;
  const color = self?.color;
  const config = self?.config;
  useEffect(() => {
    publishMeetingRoster({
      rows,
      self:
        name !== undefined && color !== undefined && config
          ? { name, color, config, meeting, muted: !live }
          : null,
    });
  }, [rows, name, color, config, meeting, live]);
}
