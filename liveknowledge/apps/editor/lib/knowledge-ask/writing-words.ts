// Insights' writing in words (docs/specs/030-knowledgebase/insights.md "Edits Over 14 Days", "Top Contributors and
// Pages With One Writer"; Work Tracker 1699, 1700): the edits' figures and lines, and how a writer is named. Pure.
import type {
  KnowledgeOverviewResponse,
  KnowledgeReadsDay,
  KnowledgeWriter,
} from '@liveknowledge/api-schema';
import { ACTIVITY_KEPT_DAYS, ACTIVITY_ROWS_MAX } from '@liveknowledge/api-schema';
import { dateFormat } from '@liveworkspace/ui/date-format';

const DAY = 86_400_000;
const count = (n: number) => n.toLocaleString('en');

export type EditsFigures = {
  /** The days drawn: the 14, or those from `keptSince` when the log holds fewer. */
  days: KnowledgeReadsDay[];
  people: number;
  agents: number;
  total: number;
  /** The agents' share of the edits, a whole percent; 0 with none. */
  share: number;
  keptSince?: string;
};

/** The edits' figures from the read's `edits`. */
export function editsFigures(edits: NonNullable<KnowledgeOverviewResponse['edits']>): EditsFigures {
  const { keptSince } = edits;
  const days = keptSince ? edits.days.filter((day) => day.day >= keptSince) : edits.days;
  const people = days.reduce((sum, day) => sum + day.people, 0);
  const agents = days.reduce((sum, day) => sum + day.agents, 0);
  const total = people + agents;
  const share = total === 0 ? 0 : Math.round((agents / total) * 100);
  return keptSince
    ? { days, people, agents, total, share, keptSince }
    : { days, people, agents, total, share };
}

const UTC_DAY = dateFormat({ day: 'numeric', month: 'short', timeZone: 'UTC' });

/** A UTC day, "2026-12-04", as "4 Dec". */
export function shortDay(day: string): string {
  return UTC_DAY.format(new Date(`${day}T00:00:00Z`));
}

/** The words after the figure: "edits in 14 days", "edit in 14 days", "edits since 4 Dec". */
export function editsCountWords(figures: EditsFigures): string {
  if (figures.keptSince)
    return `${figures.total === 1 ? 'edit' : 'edits'} since ${shortDay(figures.keptSince)}`;
  return `${figures.total === 1 ? 'edit' : 'edits'} in ${figures.days.length} days`;
}

/** What the log keeps, said where fewer than 14 days are drawn. */
export const EDITS_KEPT_SENTENCE = `Edits are kept ${ACTIVITY_KEPT_DAYS} days, and only the latest ${count(ACTIVITY_ROWS_MAX)}; older days are not drawn.`;

/** The line beside the share chip. */
export function editsSentence(figures: EditsFigures): string {
  if (figures.keptSince) return EDITS_KEPT_SENTENCE;
  if (figures.total === 1)
    return figures.people === 1 ? 'One page saved by a person.' : 'One page written by an agent.';
  return `Agents made ${count(figures.agents)} of the ${count(figures.total)} edits.`;
}

/** The bars' one spoken label. */
export function editsSparkLabel(figures: EditsFigures): string {
  const when = figures.keptSince
    ? `since ${shortDay(figures.keptSince)}`
    : `over the last ${figures.days.length} days`;
  return `Edits by day ${when}: ${count(figures.people)} by people, ${count(figures.agents)} by agents.`;
}

/** A writer's name in two parts: the strong one (a person's name, an agent's) and, for an agent, " for Priya Raman".
 *  A person with no name kept is "Former Member", never an id. */
export function writerName(writer: KnowledgeWriter): { strong: string; quiet: string } {
  if (writer.agent === undefined)
    return { strong: writer.person?.name || 'Former Member', quiet: '' };
  const person = writer.person?.name.trim();
  return { strong: writer.agent || 'Agent', quiet: person ? ` for ${person}` : '' };
}

/** "24 pages", "1 page". */
export const pagesText = (n: number): string => `${count(n)} ${n === 1 ? 'page' : 'pages'}`;

/** How long ago, in the words a person would use: "2 hours ago", "yesterday", "last week", "8 months ago". */
export function agoText(at: number, now: number): string {
  const ms = Math.max(0, now - at);
  const hours = Math.floor(ms / 3_600_000);
  const days = Math.floor(ms / DAY);
  if (hours < 1) return 'just now';
  if (hours < 24) return `${count(hours)} ${hours === 1 ? 'hour' : 'hours'} ago`;
  if (days === 1) return 'yesterday';
  if (days < 7) return `${count(days)} days ago`;
  if (days < 14) return 'last week';
  if (days < 60) return `${count(Math.floor(days / 7))} weeks ago`;
  if (days < 730) return `${count(Math.floor(days / 30))} months ago`;
  return `${count(Math.floor(days / 365))} years ago`;
}

/** Top Contributors' "Last edit 2 hours ago". */
export const lastEditText = (at: number, now: number): string => `Last edit ${agoText(at, now)}`;

/** Pages With One Writer's "Edited 8 months ago". */
export const editedAgoText = (at: number, now: number): string => `Edited ${agoText(at, now)}`;

/** A writer said whole, for a screen reader: "Priya Raman, 24 pages, last edit 2 hours ago". */
export function writerSpoken(writer: KnowledgeWriter, now: number): string {
  const { strong, quiet } = writerName(writer);
  return `${strong}${quiet}, ${pagesText(writer.pages)}, last edit ${agoText(writer.lastAt, now)}`;
}
