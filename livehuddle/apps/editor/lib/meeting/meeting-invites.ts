// Side meetings (docs/specs/012-collaboration/meetings.md "Side meetings"; blueprint "Side meetings"): invites sent and
// the people still being waited on, invites received and their answers. Memory only: an invite is a moment.
import { useSyncExternalStore } from 'react';
import {
  parseMeetingInvite,
  parseMeetingInviteAnswer,
  sideMeetingId,
  type MeetingInviteAnswer,
} from '@livehuddle/api-schema';
import { createListeners } from '@liveworkspace/workbench/lib/listeners';
import { debugLog } from '@liveworkspace/workbench/lib/debug-log';
import type { CallSignal } from '@/lib/calls/call-config';
import { track } from '@/lib/telemetry';
import { enterMeeting, meetingKindOf, meetingState } from './meeting-store';

/** An invite lapses after this (as a decline said to nobody). */
export const MEETING_INVITE_TTL_MS = 60_000;

/** An invite to you: who sent it (presence id), into which meeting, and when it lapses. */
export type MeetingInvite = { from: string; meetingId: string; expiresAt: number };
/** An answer to one of yours. */
export type MeetingAnswerEvent = { from: string; answer: MeetingInviteAnswer };

type Send = (signal: CallSignal) => void;

let pending: ReadonlyMap<string, MeetingInvite> = new Map();
const pendingListeners = createListeners();
let awaiting: ReadonlySet<string> = new Set();
const awaitingListeners = createListeners();
const answerListeners = new Set<(event: MeetingAnswerEvent) => void>();
const timers = new Map<string, ReturnType<typeof setTimeout>>();
const awaitTimers = new Map<string, ReturnType<typeof setTimeout>>();

const now = () => Date.now();

function setPending(next: ReadonlyMap<string, MeetingInvite>): void {
  pending = next;
  pendingListeners.notify();
}

function setAwaiting(next: ReadonlySet<string>): void {
  awaiting = next;
  for (const [id, timer] of awaitTimers) {
    if (next.has(id)) continue;
    clearTimeout(timer);
    awaitTimers.delete(id);
  }
  awaitingListeners.notify();
}

function dropInvite(from: string): void {
  const t = timers.get(from);
  if (t) clearTimeout(t);
  timers.delete(from);
  if (!pending.has(from)) return;
  const next = new Map(pending);
  next.delete(from);
  setPending(next);
}

/**
 * Invite `targets` (presence ids) into your Meeting: the one you are in, else a new side meeting you enter at once.
 * One invite each; the grid waits on them until they answer.
 */
export function sendInvites(targets: readonly string[], send: Send): string | null {
  if (targets.length === 0) return null;
  const current = meetingState();
  const meetingId = current?.meetingId ?? sideMeetingId();
  if (!current) enterMeeting(meetingId, 'side');
  for (const targetId of targets) send({ kind: 'meeting-invite', targetId, meetingId });
  setAwaiting(new Set([...awaiting, ...targets]));
  // An invite lapses for its sender too, said to nobody: nothing is waited on past it.
  for (const id of targets) {
    clearTimeout(awaitTimers.get(id));
    awaitTimers.set(
      id,
      setTimeout(() => stopAwaiting([id]), MEETING_INVITE_TTL_MS),
    );
  }
  track('Canvas', 'Used', 'MeetingInvite');
  debugLog('[meeting] invited', targets.length);
  return meetingId;
}

// The room's sender while walking (MeetingInvitesHost registers it), so the Collaborators modal's row can send one invite
// without a line to the canvas.
let sender: Send | null = null;
const senderListeners = createListeners();

/** Register the room's sender; returns its removal. */
export function registerMeetingSender(send: Send): () => void {
  sender = send;
  senderListeners.notify();
  return () => {
    if (sender !== send) return;
    sender = null;
    senderListeners.notify();
  };
}

const canSend = () => sender !== null;
/** Whether an invite can go now: you are walking, in a call's room. */
export function useCanSendInvites(): boolean {
  return useSyncExternalStore(senderListeners.subscribe, canSend, () => false);
}

/** The Collaborators modal's Invite to a Meeting: one invite at once, through the registered sender. */
export function inviteOne(targetId: string): string | null {
  return sender ? sendInvites([targetId], sender) : null;
}

/** A `meeting-invite` or `meeting-invite-answer` from `from` (the room addressed it to us); anything else dropped. */
export function receiveMeetingOp(from: string, raw: unknown): void {
  const invite = parseMeetingInvite(raw);
  if (invite) {
    // A second invite from the same person replaces the first.
    dropInvite(from);
    const entry = { from, meetingId: invite.meetingId, expiresAt: now() + MEETING_INVITE_TTL_MS };
    setPending(new Map(pending).set(from, entry));
    timers.set(
      from,
      setTimeout(() => dropInvite(from), MEETING_INVITE_TTL_MS),
    );
    return;
  }
  const answer = parseMeetingInviteAnswer(raw);
  if (!answer) return;
  if (awaiting.has(from)) {
    const next = new Set(awaiting);
    next.delete(from);
    setAwaiting(next);
  }
  for (const l of answerListeners) l({ from, answer: answer.answer });
}

/** Answer an invite: Join puts you in its Meeting (the tab's or a Room's, invited from there); the inviter is told either way. */
export function answerInvite(invite: MeetingInvite, answer: MeetingInviteAnswer, send: Send): void {
  dropInvite(invite.from);
  send({
    kind: 'meeting-invite-answer',
    targetId: invite.from,
    meetingId: invite.meetingId,
    answer,
  });
  if (answer === 'join') enterMeeting(invite.meetingId, meetingKindOf(invite.meetingId));
  track('Canvas', 'Used', answer === 'join' ? 'MeetingInviteJoin' : 'MeetingInviteDecline');
  debugLog('[meeting] answered', answer);
}

/** Changing tab: an invite is to a Meeting on the tab it reached you on, so none follows you to another. */
export function dropInvites(): void {
  for (const from of [...pending.keys()]) dropInvite(from);
}

/** Forget whom you wait on (leaving the Meeting), and someone who left the Space. */
export function stopAwaiting(ids?: Iterable<string>): void {
  if (!ids) {
    if (awaiting.size > 0) setAwaiting(new Set());
    return;
  }
  const next = new Set(awaiting);
  for (const id of ids) next.delete(id);
  if (next.size !== awaiting.size) setAwaiting(next);
}

export const pendingInvites = (): ReadonlyMap<string, MeetingInvite> => pending;
export const awaitingAnswers = (): ReadonlySet<string> => awaiting;

export function onMeetingAnswer(listener: (event: MeetingAnswerEvent) => void): () => void {
  answerListeners.add(listener);
  return () => answerListeners.delete(listener);
}

export function usePendingInvites(): ReadonlyMap<string, MeetingInvite> {
  return useSyncExternalStore(pendingListeners.subscribe, pendingInvites, pendingInvites);
}

export function useAwaitingAnswers(): ReadonlySet<string> {
  return useSyncExternalStore(awaitingListeners.subscribe, awaitingAnswers, awaitingAnswers);
}

/** A test's reset. */
export function resetMeetingInvites(): void {
  sender = null;
  senderListeners.clear();
  for (const t of timers.values()) clearTimeout(t);
  timers.clear();
  for (const t of awaitTimers.values()) clearTimeout(t);
  awaitTimers.clear();
  pending = new Map();
  awaiting = new Set();
  answerListeners.clear();
}
