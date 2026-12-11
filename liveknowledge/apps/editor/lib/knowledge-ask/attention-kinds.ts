// Needs Attention's containers (docs/specs/030-knowledgebase/insights.md "A topic's page", "The cards"; Work Tracker
// 1703): a card a kind, in urgency order, each with its words, and how many of each wait. Pure.
import type { AttentionFilter, AttentionSource } from './dashboard-figures';

export type AttentionKind = Exclude<AttentionFilter, 'all'>;

export type AttentionKindWords = {
  kind: AttentionKind;
  title: string;
  about: string;
  /** What lands here, said when none waits. */
  emptyLine: string;
  /** The phone strip's word. */
  short: string;
};

/** The kinds, most urgent first: a wrong answer is being given now; a person waits on a decision; an agent waits; a
 *  comment waits; a question waits. */
export const ATTENTION_KINDS: readonly AttentionKindWords[] = [
  {
    kind: 'conflicts',
    title: 'Pages That Disagree',
    about:
      'Pairs of pages that state opposite facts. Settle them first: a wrong answer is being given now.',
    emptyLine:
      'Pages are compared when one is verified or saved. A pair that states opposite facts shows here to settle.',
    short: 'Disagree',
  },
  {
    kind: 'approvals',
    title: 'Waiting for Approval',
    about: 'Pages sent for approval, the longest waiting first.',
    emptyLine: 'A page sent for approval shows here until it is decided.',
    short: 'Approvals',
  },
  {
    kind: 'suggestions',
    title: 'Suggested Edits',
    about: 'Edits agents suggested, waiting to be accepted or dismissed.',
    emptyLine:
      'An agent allowed to suggest edits sends its change here with its reason, to accept or dismiss.',
    short: 'Edits',
  },
  {
    kind: 'comments',
    title: 'Open Comments',
    about: 'Comment threads nobody has resolved, the oldest first.',
    emptyLine: 'A comment thread at a page’s foot shows here until it is resolved.',
    short: 'Comments',
  },
  {
    kind: 'questions',
    title: 'Open Questions',
    about: 'Questions no page could answer, the most asked first.',
    emptyLine:
      'One is logged when Ask finds no page that answers, an agent’s search comes back empty, or an agent reports a gap.',
    short: 'Questions',
  },
];

/** The address's `show` as a kind to go to; null for All (the page starts at its top). */
export const attentionKindOf = (show: AttentionFilter): AttentionKind | null =>
  show === 'all' ? null : show;

/** How many of a kind wait: every one, where the read carries only the first 50 of comments and approvals. */
export function attentionKindTotal(overview: AttentionSource, kind: AttentionKind): number {
  switch (kind) {
    case 'conflicts':
      return overview.conflicts.length;
    case 'approvals':
      return overview.approvals?.total ?? 0;
    case 'suggestions':
      return overview.suggestions.length;
    case 'comments':
      return overview.openComments?.total ?? 0;
    case 'questions':
      return overview.questions.length;
  }
}

/** The kinds whose waiting asks for someone most (the phone strip's amber mark): a wrong answer, a person waiting. */
export const URGENT_KINDS: ReadonlySet<AttentionKind> = new Set(['conflicts', 'approvals']);
