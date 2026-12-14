// The figures band's pictures (docs/specs/030-knowledgebase/insights.md "Every tile draws a picture"): what each
// tile but Reads draws, and its words, from the one overview read. Pure.
import type {
  KnowledgeAgent,
  KnowledgeConflict,
  KnowledgeHealthCounts,
  KnowledgeQuestion,
  KnowledgeSuggestion,
} from '@liveknowledge/api-schema';
import { agentForPerson } from '@liveworkspace/ui/agent-for-person';

const DAY = 24 * 60 * 60 * 1000;
const count = (n: number) => n.toLocaleString('en');
const plural = (n: number, one: string, many: string) => `${count(n)} ${n === 1 ? one : many}`;

/** How many agents the Connected Agents bar names before the rest become "others". */
const AGENTS_SHOWN = 4;
/** A wait, or a pair open, this many days or longer is amber. */
export const OLD_WAIT_DAYS = 7;

/** `person`: whose agent it is, where every connection of that name acts for the same named person. */
export type AgentShare = { name: string; reads: number; share: number; person?: string };

/** The agents reading most this week (AGENTS_SHOWN at most), then one "Others" piece for the rest, as shares of the
 *  week's agent reads; empty with no agent reads. Reads are counted under an agent's name alone (insights.md
 *  "Reads"), so two connections of one name from two people are one piece, counted once. */
export function agentShares(agents: readonly KnowledgeAgent[]): AgentShare[] {
  const byName = new Map<
    string,
    { name: string; reads: number; people: Set<string | undefined> }
  >();
  for (const agent of agents) {
    if (agent.readsThisWeek <= 0) continue;
    const held = byName.get(agent.name);
    if (held) held.people.add(agent.person?.name);
    else
      byName.set(agent.name, {
        name: agent.name,
        reads: agent.readsThisWeek,
        people: new Set([agent.person?.name]),
      });
  }
  const reading = [...byName.values()].sort(
    (a, b) => b.reads - a.reads || a.name.localeCompare(b.name),
  );
  const total = reading.reduce((sum, agent) => sum + agent.reads, 0);
  if (total === 0) return [];
  const shown = reading.slice(0, AGENTS_SHOWN).map((agent) => {
    const [person] = agent.people;
    const share = { name: agent.name, reads: agent.reads, share: agent.reads / total };
    return agent.people.size === 1 && person ? { ...share, person } : share;
  });
  const rest = reading.slice(AGENTS_SHOWN).reduce((sum, agent) => sum + agent.reads, 0);
  return rest > 0 ? [...shown, { name: 'Others', reads: rest, share: rest / total }] : shown;
}

/** The Connected Agents caption: who reads most, or why the bar is empty. */
export function agentsCaption(
  agents: readonly KnowledgeAgent[],
  shares: readonly AgentShare[],
): string {
  if (agents.length === 0) return 'Connect one to start';
  const top = shares[0];
  if (!top) return 'No reads this week';
  // Whose agent it is where one person's agent holds the name (Work Tracker 1697).
  const who = agentForPerson(top.name, top.person);
  if (shares.length === 1) return `Only ${who} reads`;
  return `${who}, ${Math.round(top.share * 100)}% of reads`;
}

/** How many rows each of Needs Attention's figure tiles names (Work Tracker 1704). */
export const TILE_ROWS = 3;
/** A conflict's bar is full at this many days open. */
export const CONFLICT_BAR_DAYS = 14;

export type QuestionRow = {
  key: string;
  question: string;
  people: number;
  agents: number;
  asked: number;
};

/** The Open Questions tile's rows: the TILE_ROWS most asked (a tie the latest asked), each its asks by people and by
 *  agents, the most asked's asks to scale the bars, and how many more are open. */
export function questionRows(questions: readonly KnowledgeQuestion[]): {
  rows: QuestionRow[];
  most: number;
  more: number;
} {
  const rows = [...questions]
    .sort((a, b) => b.asked - a.asked || b.lastAt - a.lastAt)
    .slice(0, TILE_ROWS)
    .map((question) => {
      const people = Math.min(question.byPeople, question.asked);
      return {
        key: question.key,
        question: question.question,
        people,
        agents: question.asked - people,
        asked: question.asked,
      };
    });
  return {
    rows,
    most: Math.max(1, rows[0]?.asked ?? 0),
    more: Math.max(0, questions.length - rows.length),
  };
}

/** The Open Questions line: the asks and how many were agents'. */
export function questionsLine(questions: readonly KnowledgeQuestion[]): string {
  if (questions.length === 0) return 'Every question answered';
  const asks = questions.reduce((sum, question) => sum + question.asked, 0);
  const byPeople = questions.reduce(
    (sum, question) => sum + Math.min(question.byPeople, question.asked),
    0,
  );
  const byAgents = asks - byPeople;
  const asked = asks === 1 ? 'Asked once' : `Asked ${count(asks)} times`;
  if (byAgents === 0) return `${asked}, all by people`;
  if (byAgents === asks) return `${asked}, all by agents`;
  return `${asked}, ${count(byAgents)} by agents`;
}

/** The Open Questions rows' words: "Most asked: Who approves a refund?, 9 asks; How many days?, 7; and 3 more." */
export function questionsSpoken(rows: readonly QuestionRow[], more: number): string {
  if (rows.length === 0) return '';
  const said = rows.map((row, at) =>
    at === 0
      ? `${row.question}, ${plural(row.asked, 'ask', 'asks')}`
      : `${row.question}, ${count(row.asked)}`,
  );
  return `Most asked: ${said.join('; ')}${more > 0 ? `; and ${count(more)} more` : ''}.`;
}

/** Whole days from `at` to `now`, never below 0. */
const daysAgo = (at: number, now: number) => Math.max(0, Math.floor((now - at) / DAY));

/** "today", "yesterday", "3 days ago". */
const agoText = (days: number) =>
  days === 0 ? 'today' : days === 1 ? 'yesterday' : `${count(days)} days ago`;

export type ConflictTileRow = { id: string; a: string; b: string; days: number; old: boolean };

/** The Pages That Disagree tile's rows: the TILE_ROWS open longest, each its two pages and days open, `old` from a
 *  week, and how many more are open. */
export function conflictRows(
  conflicts: readonly KnowledgeConflict[],
  now: number,
): { rows: ConflictTileRow[]; more: number } {
  const rows = [...conflicts]
    .sort((a, b) => a.foundAt - b.foundAt)
    .slice(0, TILE_ROWS)
    .map((conflict) => {
      const days = daysAgo(conflict.foundAt, now);
      return {
        id: conflict.id,
        a: conflict.a.title || 'Untitled Page',
        b: conflict.b.title || 'Untitled Page',
        days,
        old: days >= OLD_WAIT_DAYS,
      };
    });
  return { rows, more: Math.max(0, conflicts.length - rows.length) };
}

/** "9 days", "1 day", "Today": how long a pair has been open. */
export const daysOpenText = (days: number): string =>
  days === 0 ? 'Today' : plural(days, 'day', 'days');

/** The Pages That Disagree line: how long the oldest has been open. */
export function conflictsLine(conflicts: readonly KnowledgeConflict[], now: number): string {
  if (conflicts.length === 0) return 'None found';
  const oldest = Math.min(...conflicts.map((conflict) => conflict.foundAt));
  const days = daysAgo(oldest, now);
  if (conflicts.length === 1) return `Found ${agoText(days)}`;
  return days === 0 ? 'Oldest found today' : `Oldest open ${plural(days, 'day', 'days')}`;
}

/** The Pages That Disagree rows' words. */
export function conflictsSpoken(rows: readonly ConflictTileRow[], more: number): string {
  if (rows.length === 0) return '';
  const said = rows.map((row) => `${row.a} and ${row.b}, ${daysOpenText(row.days).toLowerCase()}`);
  return `Open longest: ${said.join('; ')}${more > 0 ? `; and ${count(more)} more` : ''}.`;
}

/** The Suggested Edits tile's three rows: how many edits have waited since today, 1 to 6 days, and a week or more. */
export type WaitBuckets = { today: number; week: number; older: number };

export function waitBuckets(suggestions: readonly KnowledgeSuggestion[], now: number): WaitBuckets {
  const buckets: WaitBuckets = { today: 0, week: 0, older: 0 };
  for (const suggestion of suggestions) {
    const waited = daysAgo(suggestion.createdAt, now);
    if (waited === 0) buckets.today += 1;
    else if (waited < OLD_WAIT_DAYS) buckets.week += 1;
    else buckets.older += 1;
  }
  return buckets;
}

/** The Suggested Edits line: the oldest wait. */
export function suggestionsLine(suggestions: readonly KnowledgeSuggestion[], now: number): string {
  if (suggestions.length === 0) return 'None waiting';
  const oldest = Math.min(...suggestions.map((suggestion) => suggestion.createdAt));
  const days = daysAgo(oldest, now);
  const subject = suggestions.length === 1 ? 'Waiting' : 'Oldest waits';
  return days === 0 ? `${subject} since today` : `${subject} ${plural(days, 'day', 'days')}`;
}

/** The Suggested Edits rows' words. */
export function suggestionsSpoken(buckets: WaitBuckets): string {
  if (buckets.today + buckets.week + buckets.older === 0) return '';
  return `Waiting today: ${count(buckets.today)}; this week: ${count(buckets.week)}; a week or more: ${count(buckets.older)}.`;
}

export type VerifiedParts = { verified: number; due: number; never: number; total: number };

/** Every page in three parts: verified, Review Due and never verified. */
export function verifiedParts(health: KnowledgeHealthCounts): VerifiedParts {
  return {
    verified: health.verified,
    due: health.reviewDue,
    never: health.neverVerified,
    total: health.total,
  };
}

/** The Verified bar's legend: "9 verified, 3 due, 2 never", leaving out the parts that are 0. */
export function verifiedCaption(parts: VerifiedParts): string {
  if (parts.total === 0) return 'No pages yet';
  const words = [
    parts.verified > 0 ? `${count(parts.verified)} verified` : '',
    parts.due > 0 ? `${count(parts.due)} due` : '',
    parts.never > 0 ? `${count(parts.never)} never` : '',
  ].filter(Boolean);
  return words.length > 0 ? words.join(', ') : 'No pages yet';
}
