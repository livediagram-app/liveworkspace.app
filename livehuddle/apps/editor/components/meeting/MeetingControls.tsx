'use client';

// The Meeting view's control bar (docs/specs/012-collaboration/meetings.md "The Meeting view"): the call's own
// microphone, camera and Share Screen (the Call dock's group, the same functions and states), the Screen Share group
// while you share, People and the leave button. Share Screen reads "Sam is sharing", disabled, while another member
// shares (MeetingSharerName; the same spec's "One screen at a time").
import type { ReactNode } from 'react';
import { useIsMobileViewport } from '@liveworkspace/workbench/hooks/ui/useIsMobileViewport';
import { TOOLBAR_CARD } from '@/components/chrome/toolbar-surface';
import { CallNames, MeetingSharerName } from '@/components/calls/CallSegment';
import { CallStripGroup, callGroupShows } from '@/components/calls/CallStripGroup';
import { useCallActions, useCallSelf } from '@/lib/calls/calls-store';
import { ScreenShareStripGroup, useScreenSharing } from '@/components/calls/ScreenShareStripGroup';
import { Divider } from '@/components/palette/strip-rail-items';

export function MeetingControls({
  sharerName,
  doNotDisturb,
  people,
  leave,
}: {
  // Another member sharing, by name; null while nobody else does.
  sharerName: string | null;
  doNotDisturb: boolean;
  people: ReactNode;
  leave: ReactNode;
}) {
  const phone = useIsMobileViewport();
  const sharing = useScreenSharing();
  // The divider before People only while the call's group draws something, never a stray one on its own.
  const callShows = callGroupShows(useCallSelf(), useCallActions());
  return (
    <div
      role="toolbar"
      aria-label="Meeting controls"
      data-meeting-controls=""
      className={`${TOOLBAR_CARD} max-w-full gap-1 overflow-x-auto px-1.5`}
    >
      <CallNames.Provider value={!phone}>
        <MeetingSharerName.Provider value={sharerName}>
          <CallStripGroup doNotDisturb={doNotDisturb} after={sharing ? <Divider /> : null} />
          {sharing ? <ScreenShareStripGroup /> : null}
        </MeetingSharerName.Provider>
      </CallNames.Provider>
      {callShows ? <Divider /> : null}
      {people}
      {leave}
    </div>
  );
}
