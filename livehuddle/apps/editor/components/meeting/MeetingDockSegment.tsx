'use client';

// The Call dock's Meeting segment (docs/specs/012-collaboration/meetings.md "Switching"): a grid glyph, named Meeting
// on a wide desktop, opening a menu of Switch to Meeting (the meeting group your feet decide: a Room's, or the tab's)
// and Invite to a Meeting… (the picker). Offered to every role in a call; a Viewer's menu has no invite (the room
// drops a Viewer's invites). A tab that opens as a Meeting has its Meeting before anyone is in the room with you (a Space
// not shared yet), so there it is offered without one, with no invite: Go to Space always has its way back.
import { useState, type ComponentProps } from 'react';
import { lucideLayoutGrid, lucideUsers } from '@liveworkspace/icons/lucide';
import { lucideGlyph } from '@livehuddle/ui';
import {
  MenuActionRow,
  PortalMenu,
} from '@liveworkspace/workbench/components/primitives/PortalMenu';
import type { TabOpensAs } from '@livehuddle/document';
import type { CallSignal } from '@/lib/calls/call-config';
import { useCallSelf } from '@/lib/calls/calls-store';
import { switchToMeeting } from '@/lib/meeting/meeting-actions';
import { sendInvites } from '@/lib/meeting/meeting-invites';
import { spaceZone } from '@/lib/meeting/meeting-store';
import { useMeetingRoster } from '@/lib/meeting/meeting-roster';
import { INVITE_TO_MEETING, MEETING_NAME, SWITCH_TO_MEETING } from '@/lib/meeting/meeting-words';
import { Segment } from '@/components/calls/CallSegment';
import { MeetingInviteDialog } from './MeetingInviteDialog';

const GridIcon = lucideGlyph(lucideLayoutGrid, 16);
const GridRowIcon = lucideGlyph(lucideLayoutGrid, 14);
const InviteIcon = lucideGlyph(lucideUsers, 14);

export const MEETING_SEGMENT_TEXT = {
  title: MEETING_NAME,
  description:
    'Talk in a plain video grid, everyone at full volume. Your character stays where it stands.',
} as const;

export function MeetingDockSegment({
  tabId,
  opensAs,
  send,
  canInvite,
}: {
  tabId: string;
  // The tab's Opens As: a Meeting has one, whatever Room you stand in.
  opensAs?: TabOpensAs;
  // Sends to the room; absent without one (no invites, and nothing to switch to but the tab's own Meeting).
  send?: (signal: CallSignal) => void;
  // An Editor or a Participant.
  canInvite: boolean;
}) {
  const self = useCallSelf();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [inviting, setInviting] = useState(false);
  const inRoom = self.available && !!send;
  if (!inRoom && opensAs !== 'meeting') return null;
  const close = () => setAnchor(null);
  return (
    <>
      <SegmentTrigger open={anchor !== null} onOpen={(el) => setAnchor(anchor ? null : el)} />
      {anchor ? (
        <PortalMenu anchor={anchor} placement="above" onClose={close}>
          <div className="min-w-52 py-1">
            <MenuActionRow
              plain
              icon={<GridRowIcon />}
              label={SWITCH_TO_MEETING}
              onClick={() => {
                close();
                switchToMeeting(tabId, spaceZone(), opensAs);
              }}
            />
            {canInvite && inRoom ? (
              <MenuActionRow
                plain
                icon={<InviteIcon />}
                label={`${INVITE_TO_MEETING}…`}
                onClick={() => {
                  close();
                  setInviting(true);
                }}
              />
            ) : null}
          </div>
        </PortalMenu>
      ) : null}
      {inviting && inRoom ? (
        <InvitePicker
          onClose={() => setInviting(false)}
          onSend={(ids) => {
            setInviting(false);
            sendInvites(ids, send);
          }}
        />
      ) : null}
    </>
  );
}

// Who may be asked, followed while the picker is open: someone who joins a meeting or leaves drops out of it.
function InvitePicker(props: Omit<ComponentProps<typeof MeetingInviteDialog>, 'people'>) {
  const { people } = useMeetingRoster();
  return (
    <MeetingInviteDialog people={people.filter((p) => !p.self && p.meeting === null)} {...props} />
  );
}

const NO_OP = () => {};

// The segment, its button handed to the menu as its anchor.
function SegmentTrigger({ open, onOpen }: { open: boolean; onOpen: (el: HTMLElement) => void }) {
  return (
    <span
      className="contents"
      onClickCapture={(e) => {
        const button = (e.target as HTMLElement).closest('button');
        if (button) onOpen(button);
      }}
    >
      <Segment
        label={MEETING_NAME}
        name={MEETING_NAME}
        title={MEETING_SEGMENT_TEXT.title}
        description={MEETING_SEGMENT_TEXT.description}
        icon={<GridIcon />}
        pressed={open}
        // The press itself is read above, where its button is known (the menu's anchor).
        onClick={NO_OP}
      />
    </span>
  );
}
