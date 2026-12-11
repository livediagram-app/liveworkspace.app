// Insights' figures band and Needs Attention (docs/specs/030-knowledgebase/insights.md "The view, as
// built"): every figure from the one overview read, and the waiting work in the order it is shown. Pure.
import type {
  KnowledgeConflict,
  KnowledgeOpenThread,
  KnowledgeOverviewResponse,
  KnowledgeQuestion,
  KnowledgeReadsDay,
  KnowledgeSuggestion,
  KnowledgeWaitingApproval,
} from '@liveknowledge/api-schema';

type DashboardFigures = {
  /** Reads in the last 7 days. */
  readsWeek: { people: number; agents: number; total: number };
  agents: number;
  /** Agents that may write. */
  writers: number;
  /** Agents that only read: a read-only token, or one known only by its reads (no scopes). */
  readers: number;
  questions: number;
  /** Every ask of the open questions. */
  asks: number;
  conflicts: number;
  suggestions: number;
  /** Open comment threads and pages waiting for approval (Work Tracker 1701); 0 from an older api. */
  comments: number;
  approvals: number;
  /** The verified share of the pages, a whole percent rounded down; null with no pages. */
  verifiedShare: number | null;
  reviewDue: number;
  neverVerified: number;
  /** The average Health Score; undefined with no pages, or from an older api. */
  averageHealth: number | undefined;
  /** How many pages the knowledgebase has. */
  pages: number;
  /** False under a Review Period of Never: the band shows Average Health, not Verified (verification.md). */
  verificationOn: boolean;
};

export function dashboardFigures(overview: KnowledgeOverviewResponse): DashboardFigures {
  const week = overview.reads.days.slice(-7);
  const people = week.reduce((sum, day) => sum + day.people, 0);
  const agents = week.reduce((sum, day) => sum + day.agents, 0);
  const { health } = overview;
  return {
    readsWeek: { people, agents, total: people + agents },
    agents: overview.agents.length,
    writers: overview.agents.filter((agent) => agent.scopes?.includes('write')).length,
    readers: overview.agents.filter((agent) => !agent.scopes?.includes('suggest')).length,
    questions: overview.questions.length,
    asks: overview.questions.reduce((sum, question) => sum + question.asked, 0),
    conflicts: overview.conflicts.length,
    suggestions: overview.suggestions.length,
    comments: overview.openComments?.total ?? 0,
    approvals: overview.approvals?.total ?? 0,
    // Rounded down, so one page unverified never reads as 100%.
    verifiedShare: health.total === 0 ? null : Math.floor((health.verified / health.total) * 100),
    reviewDue: health.reviewDue,
    neverVerified: health.neverVerified,
    averageHealth: health.average,
    pages: health.total,
    verificationOn: overview.reviewEvery !== 'never',
  };
}

const count = (n: number) => n.toLocaleString('en');

/** The Connected Agents tile's line: how many may write and how many only read, so "all read and suggest" is said
 *  only when every agent does. */
export function agentsLine(
  figures: Pick<DashboardFigures, 'agents' | 'writers' | 'readers'>,
): string {
  const { agents, writers, readers } = figures;
  if (agents === 0) return 'No agents connected yet';
  const parts: string[] = [];
  if (writers > 0) parts.push(`${count(writers)} may write`);
  if (readers > 0) parts.push(readers === agents ? 'all read only' : `${count(readers)} read only`);
  return `connected in 30 days, ${parts.length > 0 ? parts.join(', ') : 'all read and suggest'}`;
}

/** The sparkline's one spoken label. */
export function readsSparkLabel(days: readonly KnowledgeReadsDay[]): string {
  const people = days.reduce((sum, day) => sum + day.people, 0);
  const agents = days.reduce((sum, day) => sum + day.agents, 0);
  return `Reads by day over the last ${days.length} days: ${count(people)} by people, ${count(agents)} by agents.`;
}

/** "12 reads by people, 4 by agents", "1 read by people, 0 by agents": reads, never readers (no reader's
 *  identity is kept, insights.md "Reads"). */
export const readersText = (people: number, agents: number): string =>
  `${count(people)} ${people === 1 ? 'read' : 'reads'} by people, ${count(agents)} by agents`;

export type AttentionFilter =
  'all' | 'questions' | 'conflicts' | 'suggestions' | 'comments' | 'approvals';

export type AttentionItem =
  | { kind: 'conflict'; id: string; conflict: KnowledgeConflict }
  | { kind: 'approval'; id: string; approval: KnowledgeWaitingApproval }
  | { kind: 'suggestion'; id: string; suggestion: KnowledgeSuggestion }
  | { kind: 'comment'; id: string; thread: KnowledgeOpenThread }
  | { kind: 'question'; id: string; question: KnowledgeQuestion };

/** What Needs Attention reads: the three kinds it always had, and the two an older api leaves out. */
export type AttentionSource = Pick<
  KnowledgeOverviewResponse,
  'conflicts' | 'suggestions' | 'questions' | 'openComments' | 'approvals'
>;

/** The waiting work, most urgent first, a block a kind: pages that disagree (a wrong answer is being given now), then
 *  pages waiting for approval (a person waits on a decision), the longest waiting first, then agents' suggested edits
 *  (an agent waits), then open comment threads, the oldest first, then questions nobody could answer, the most asked
 *  first. */
export function attentionItems(
  overview: AttentionSource,
  filter: AttentionFilter,
): AttentionItem[] {
  const items: AttentionItem[] = [];
  if (filter === 'all' || filter === 'conflicts')
    for (const conflict of [...overview.conflicts].sort((a, b) => b.foundAt - a.foundAt))
      items.push({ kind: 'conflict', id: `conflict:${conflict.id}`, conflict });
  if (filter === 'all' || filter === 'approvals')
    for (const approval of [...(overview.approvals?.pages ?? [])].sort(
      (a, b) => a.requestedAt - b.requestedAt,
    ))
      items.push({ kind: 'approval', id: `approval:${approval.tab}`, approval });
  if (filter === 'all' || filter === 'suggestions')
    for (const suggestion of [...overview.suggestions].sort((a, b) => b.createdAt - a.createdAt))
      items.push({ kind: 'suggestion', id: `suggestion:${suggestion.id}`, suggestion });
  if (filter === 'all' || filter === 'comments')
    for (const thread of [...(overview.openComments?.threads ?? [])].sort(
      (a, b) => a.createdAt - b.createdAt,
    ))
      items.push({ kind: 'comment', id: `comment:${thread.tab}:${thread.id}`, thread });
  if (filter === 'all' || filter === 'questions')
    for (const question of [...overview.questions].sort(
      (a, b) => b.asked - a.asked || b.lastAt - a.lastAt,
    ))
      items.push({ kind: 'question', id: `question:${question.key}`, question });
  return items;
}
