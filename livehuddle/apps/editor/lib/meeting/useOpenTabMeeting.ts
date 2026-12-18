'use client';

// Opens As (docs/specs/012-collaboration/meetings.md "Opens As"): a tab that opens as a Meeting puts you in its Meeting
// the first time it is shown with its content in a visit, whatever mode you arrive in, as Start a Meeting does; the
// walk then follows (useWalkIntoMeeting). Judged only once the tab's content is here, as `opensAs` lives in it: a
// call's Space opened through its link (calls-from-items.md "A new-Meeting call", Work Tracker 1937) used to be judged
// on its placeholder and open as a Space. Not after Go to Space, nor after leaving the walk for Edit, this session.
import { useEffect, useRef } from 'react';
import type { TabOpensAs } from '@livehuddle/document';
import { track } from '@/lib/telemetry';
import { meetingState } from './meeting-store';
import { leftMeeting, openTabMeeting } from './meeting-actions';

export function useOpenTabMeeting({
  enabled,
  loaded,
  tabId,
  opensAs,
  keptEditing,
}: {
  // Off in an embed.
  enabled: boolean;
  // The tab's content has arrived: marked loaded, and holding its elements (a Meeting tab holds its Avatar Pad), so a
  // placeholder marked loaded a moment before its content is never judged.
  loaded: boolean;
  tabId: string;
  opensAs: TabOpensAs;
  // This browser tab left the walk for Edit on the tab this session.
  keptEditing: (tabId: string) => boolean;
}): void {
  const judged = useRef(new Set<string>());
  useEffect(() => {
    if (!enabled || !loaded || !tabId || judged.current.has(tabId)) return;
    judged.current.add(tabId);
    // Already in one (Start a Meeting got there first): nothing more to open or count.
    if (opensAs !== 'meeting' || leftMeeting(tabId) || keptEditing(tabId) || meetingState()) return;
    openTabMeeting(tabId);
    track('Canvas', 'Used', 'MeetingSwitch');
  }, [enabled, loaded, tabId, opensAs, keptEditing]);
}
