'use client';

// Into the walk for a Meeting (docs/specs/012-collaboration/meetings.md "Starting a Meeting"): a Meeting is a view of
// the call, and the call runs only while you walk, so a Meeting entered while you edit (Start a Meeting, a
// /new?as=meeting link) puts you on the walk once the tab's content is here. Once per Meeting entered, so leaving the
// walk afterwards (which leaves the Meeting) is yours to keep.
import { useEffect, useRef } from 'react';
import { useMeeting } from './meeting-store';

export function useWalkIntoMeeting({
  enabled,
  loaded,
  walking,
  enterWalking,
}: {
  // Off in an embed.
  enabled: boolean;
  // The tab's content has arrived, so the walk starts on its Avatar Pad.
  loaded: boolean;
  walking: boolean;
  enterWalking: () => void;
}): void {
  const meetingId = useMeeting()?.meetingId ?? null;
  const walked = useRef<string | null>(null);
  const enter = useRef(enterWalking);
  useEffect(() => {
    enter.current = enterWalking;
  });
  useEffect(() => {
    if (!meetingId) {
      walked.current = null;
      return;
    }
    if (!enabled || !loaded || walked.current === meetingId) return;
    walked.current = meetingId;
    if (!walking) enter.current();
  }, [meetingId, enabled, loaded, walking]);
}
