'use client';

// Side meetings' toasts (docs/specs/012-collaboration/meetings.md "Side meetings"): each invite to you as an action
// toast, "Sam invites you to a meeting" with Join and Decline, gone when it lapses (a minute) or is answered; an answer
// to yours as a toast ("Sam joined the meeting", "Sam can't join right now"). Someone on Do Not Disturb is shown no
// invite. Leaving the Meeting, or joining another, stops waiting on anyone. Mounted once by the canvas while walking.
import { useEffect, useRef } from 'react';
import { useToast } from '@/hooks/ui/useToast';
import type { CallSignal } from '@/lib/calls/call-config';
import {
  answerInvite,
  onMeetingAnswer,
  registerMeetingSender,
  stopAwaiting,
  usePendingInvites,
} from '@/lib/meeting/meeting-invites';
import { onMeeting } from '@/lib/meeting/meeting-store';
import { meetingRoster } from '@/lib/meeting/meeting-roster';
import { declinedText, inviteText, joinedText } from '@/lib/meeting/meeting-words';

const nameOf = (id: string): string | undefined =>
  meetingRoster().people.find((p) => p.id === id)?.name;

const toastKey = (from: string) => `meeting-invite:${from}`;

export function MeetingInvitesHost({
  send,
  doNotDisturb,
}: {
  send?: (signal: CallSignal) => void;
  doNotDisturb: boolean;
}) {
  const toast = useToast();
  const pending = usePendingInvites();
  const shown = useRef(new Map<string, string>());
  const latest = useRef({ send });
  useEffect(() => {
    latest.current = { send };
  });

  // Each pending invite as one action toast; a lapsed or answered one taken down.
  useEffect(() => {
    for (const [from, meetingId] of shown.current) {
      if (pending.get(from)?.meetingId === meetingId) continue;
      toast.dismissAction(toastKey(from));
      shown.current.delete(from);
    }
    if (doNotDisturb) return;
    for (const [from, invite] of pending) {
      if (shown.current.get(from) === invite.meetingId) continue;
      shown.current.set(from, invite.meetingId);
      const answer = (value: 'join' | 'decline') => {
        toast.dismissAction(toastKey(from));
        const s = latest.current.send;
        if (s) answerInvite(invite, value, s);
      };
      toast.action({
        key: toastKey(from),
        message: inviteText(nameOf(from)),
        // A person asking: shown with In-Editor Notifications off.
        important: true,
        actions: [
          { label: 'Join', onSelect: () => answer('join') },
          { label: 'Decline', onSelect: () => answer('decline') },
        ],
      });
    }
  }, [pending, doNotDisturb, toast]);

  useEffect(
    () =>
      onMeetingAnswer(({ from, answer }) => {
        const name = nameOf(from);
        toast.info(answer === 'join' ? joinedText(name) : declinedText(name));
      }),
    [toast],
  );

  // The Collaborators modal's row invites through this sender.
  useEffect(() => (send ? registerMeetingSender(send) : undefined), [send]);

  // Leaving the Meeting, or joining another: nobody is waited on any more (an invite's own Meeting is entered before
  // it is sent).
  useEffect(() => onMeeting(() => stopAwaiting()), []);
  return null;
}
