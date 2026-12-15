'use client';

// Opens As (docs/specs/012-collaboration/meetings.md "Opens As"): walking into a tab that opens as a Meeting puts you
// in its Meeting, once per tab per visit, unless you went to the Space from it this browser tab's session. Leaving
// walking, changing tab or closing the Space leaves the Meeting, so a meeting id never outlives the call it is for.
import { useEffect, useRef } from 'react';
import type { TabOpensAs } from '@livehuddle/document';
import { track } from '@/lib/telemetry';
import { leaveMeeting, meetingState } from './meeting-store';
import { leftMeeting, openTabMeeting } from './meeting-actions';

export function useMeetingOpensAs({
  inMode,
  tabId,
  opensAs,
}: {
  // Walking: a Meeting is a view of the call, which only walking has.
  inMode: boolean;
  tabId: string;
  opensAs: TabOpensAs;
}): void {
  const judged = useRef(new Set<string>());
  useEffect(() => {
    if (!inMode || !tabId || judged.current.has(tabId)) return;
    judged.current.add(tabId);
    // Already in one (Start a Meeting got there first): nothing more to open or count.
    if (opensAs !== 'meeting' || leftMeeting(tabId) || meetingState()) return;
    openTabMeeting(tabId);
    track('Canvas', 'Used', 'MeetingSwitch');
  }, [inMode, tabId, opensAs]);
  // A tab judged as a Space whose Opens As turns to Meeting: only the next visit opens it (it moves nobody now).
  // Leaving walking leaves the Meeting; a Meeting started before walking opened (Start a Meeting, /new?as=meeting)
  // waits for it.
  const wasInMode = useRef(inMode);
  useEffect(() => {
    if (wasInMode.current && !inMode) leaveMeeting();
    wasInMode.current = inMode;
  }, [inMode]);
  useEffect(() => () => leaveMeeting(), [tabId]);
}
