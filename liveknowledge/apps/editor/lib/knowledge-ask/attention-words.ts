// The words of Needs Attention's open comments and waiting approvals (docs/specs/030-knowledgebase/insights.md "The
// cards", Work Tracker 1701). Pure.
import type { KnowledgeOpenThread, KnowledgeWaitingApproval } from '@liveknowledge/api-schema';
import { AN_AGENT, agentForPerson } from '@liveworkspace/ui/agent-for-person';

const DAY_MS = 86_400_000;
const count = (n: number) => n.toLocaleString('en');

/** Whole days from `at` to `now`, never below 0. */
const daysSince = (at: number, now: number) => Math.max(0, Math.floor((now - at) / DAY_MS));

/** "Waiting since today", "Waiting 1 day", "Waiting 12 days". */
export function waitingText(at: number, now: number): string {
  const days = daysSince(at, now);
  return days === 0
    ? 'Waiting since today'
    : `Waiting ${count(days)} ${days === 1 ? 'day' : 'days'}`;
}

/** A suggested edit's wait, on its row's chip: "Since today", "Waiting 1 day", "Waiting 9 days". */
export function suggestionWaitText(at: number, now: number): string {
  return daysSince(at, now) === 0 ? 'Since today' : waitingText(at, now);
}

/** A week or more waited: amber, as on Needs Attention's tiles. */
export const waitedAWeek = (at: number, now: number): boolean => daysSince(at, now) >= 7;

/** When a pair of pages that disagree was found: "Found today", "Found yesterday", "Found 9 days ago". */
export function foundText(at: number, now: number): string {
  const days = daysSince(at, now);
  if (days === 0) return 'Found today';
  return days === 1 ? 'Found yesterday' : `Found ${count(days)} days ago`;
}

/** "Opened today", "Opened yesterday", "Opened 5 days ago". */
export function openedText(at: number, now: number): string {
  const days = daysSince(at, now);
  if (days === 0) return 'Opened today';
  return days === 1 ? 'Opened yesterday' : `Opened ${count(days)} days ago`;
}

/** "No replies", "1 reply", "3 replies". */
export const repliesText = (replies: number): string =>
  replies === 0 ? 'No replies' : `${count(replies)} ${replies === 1 ? 'reply' : 'replies'}`;

/** Who wrote a thread's first comment: the person, or an agent's as "Claude for Thomas". */
export const threadWriter = (thread: KnowledgeOpenThread): string =>
  thread.ai ? agentForPerson(thread.agent, thread.author) : thread.author;

/** Who asked for an approval: the person, an agent's as "Claude for Thomas", "Someone" with no name kept. */
export function approvalAsker(approval: KnowledgeWaitingApproval): string {
  if (approval.agent) return agentForPerson(approval.agent || AN_AGENT, approval.by?.name);
  return approval.by?.name ?? 'Someone';
}
