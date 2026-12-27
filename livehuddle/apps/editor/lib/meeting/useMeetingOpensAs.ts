'use client';

// A Meeting's lifetime on the canvas (docs/specs/012-collaboration/meetings.md "Opens As"): leaving walking, changing tab
// or closing the Space leaves the Meeting, so a meeting id never outlives the call it is for. Opening a tab's Meeting
// is useOpenTabMeeting's, judged once the tab's content is here.
import { useEffect, useRef } from 'react';
import { dropInvites } from './meeting-invites';
import { leaveMeeting } from './meeting-store';

export function useMeetingOpensAs({
  inMode,
  tabId,
}: {
  // Walking: a Meeting is a view of the call, which only walking has.
  inMode: boolean;
  tabId: string;
}): void {
  // Changing tab leaves the Meeting, and lets go of the invites to that tab's. Closing the Space does too, but a remount of the same tab (Strict Mode's, or the
  // canvas laid again) must not: the leave waits a microtask (a remount mounts again in the same commit) and is dropped if the hook mounted again meanwhile, so a
  // Meeting started before the canvas mounted (Start a Meeting, /new?as=meeting) survives it.
  const lastTab = useRef(tabId);
  useEffect(() => {
    if (lastTab.current !== tabId) {
      leaveMeeting();
      dropInvites();
    }
    lastTab.current = tabId;
  }, [tabId]);
  // Leaving walking leaves the Meeting; a Meeting started before walking opened (Start a Meeting, /new?as=meeting)
  // waits for it.
  const wasInMode = useRef(inMode);
  useEffect(() => {
    if (wasInMode.current && !inMode) leaveMeeting();
    wasInMode.current = inMode;
  }, [inMode]);
  useEffect(() => {
    mounted += 1;
    return () => {
      mounted -= 1;
      queueMicrotask(() => {
        if (mounted === 0) leaveMeeting();
      });
    };
  }, []);
}

// Live mounts of the hook: one canvas, so 0 or 1, briefly 2 across a remount.
let mounted = 0;
