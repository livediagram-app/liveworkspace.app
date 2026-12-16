// Recent's rows in words (docs/specs/030-knowledgebase/sidebar-views.md "Recent"): what happened, when in a few
// characters, the day groups, and the filters. Pure.
import type { ActivityEntry } from '@liveknowledge/api-schema';
import { presenceColourOf } from '@liveworkspace/settings/presence';
import { agentForPerson } from '@liveworkspace/ui/agent-for-person';
import type { RecentFilter } from './sidebar-view-store';

const DAY_MS = 24 * 60 * 60 * 1000;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** "Edited", "Edited 4 times", "Verified", "Suggested 2 edits", "Moved to the Trash"... */
export function activityLine(e: Pick<ActivityEntry, 'kind' | 'count'>): string {
  switch (e.kind) {
    case 'saved':
      return e.count > 1 ? `Edited ${e.count} times` : 'Edited';
    case 'verified':
      return 'Verified';
    case 'suggested':
      return e.count > 1 ? `Suggested ${e.count} edits` : 'Suggested an edit';
    case 'approved':
      return 'Approved';
    case 'rejected':
      return 'Rejected';
    case 'moved':
      return 'Moved';
    case 'deleted':
      return 'Moved to the Trash';
  }
}

// The start of the day `back` calendar days before `at`'s (0: its own), in the reader's zone. Counted in days, never
// in 24-hour steps, since a day a clock change touches is 23 or 25 hours long.
const startOfDay = (at: number, back = 0) => {
  const d = new Date(at);
  d.setHours(0, 0, 0, 0);
  if (back) d.setDate(d.getDate() - back);
  return d.getTime();
};

/** "now", "10m", "3h" today; "Mon" this week; "4 Nov" before; with the year past a year. */
export function shortWhen(at: number, now: number): string {
  const ago = Math.max(0, now - at);
  if (ago < 60_000) return 'now';
  if (at >= startOfDay(now)) {
    if (ago < 3_600_000) return `${Math.floor(ago / 60_000)}m`;
    return `${Math.floor(ago / 3_600_000)}h`;
  }
  const d = new Date(at);
  if (at >= startOfDay(now, 6)) return DAYS[d.getDay()]!;
  const day = `${d.getDate()} ${MONTHS[d.getMonth()]}`;
  return now - at > 330 * DAY_MS ? `${day} ${d.getFullYear()}` : day;
}

/** The whole moment, for the time's tooltip: "Tuesday 9 December, 14:05". */
export function longWhen(at: number): string {
  return new Date(at).toLocaleString(undefined, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export type RecentDay = 'Today' | 'Yesterday' | 'This Week' | 'Earlier';

/** The rows under their day's heading, in order, the empty groups left out. */
export function recentGroups(
  entries: readonly ActivityEntry[],
  now: number,
): { day: RecentDay; entries: ActivityEntry[] }[] {
  const today = startOfDay(now);
  const yesterday = startOfDay(now, 1);
  const week = startOfDay(now, 6);
  const dayOf = (at: number): RecentDay =>
    at >= today ? 'Today' : at >= yesterday ? 'Yesterday' : at >= week ? 'This Week' : 'Earlier';
  const groups: { day: RecentDay; entries: ActivityEntry[] }[] = [];
  for (const entry of entries) {
    const day = dayOf(entry.at);
    const last = groups[groups.length - 1];
    if (last?.day === day) last.entries.push(entry);
    else groups.push({ day, entries: [entry] });
  }
  return groups;
}

export const recentFilterKeeps = (filter: RecentFilter, e: ActivityEntry): boolean =>
  filter === 'everyone' ||
  (filter === 'people' && !e.actor.agent) ||
  (filter === 'agents' && e.actor.agent) ||
  (filter === 'me' && e.mine);

/** What an empty Recent says, under its filter. */
export function recentEmptyLine(filter: RecentFilter): string {
  switch (filter) {
    case 'everyone':
      return 'Nothing has changed here in the last 30 days.';
    case 'people':
      return 'Nothing from people in the last 30 days.';
    case 'agents':
      return 'Nothing from agents in the last 30 days.';
    case 'me':
      return 'Nothing from you in the last 30 days.';
  }
}

/** Who a row names, as the page header's makers name them (page-surface.md "Who made the page", Work Tracker 1900):
 *  `label` is what the row says ("You" for the caller's own), `name` the disc's; a person on their colour (their own,
 *  else the one Automatic picks from their name), an agent "Claude for Ada" on its owner's, and an agent whose owner
 *  nobody can name by its own name with no colour, so the disc keeps the brand tint. */
export function recentWho(e: Pick<ActivityEntry, 'actor' | 'mine'>): {
  label: string;
  name: string;
  ai: boolean;
  color?: string;
} {
  const { actor } = e;
  if (actor.agent) {
    const name = agentForPerson(actor.name, actor.owner, 'An Agent');
    return {
      label: name,
      name,
      ai: true,
      ...(actor.owner ? { color: presenceColourOf(actor.owner, actor.color) } : {}),
    };
  }
  return {
    label: e.mine ? 'You' : actor.name,
    name: actor.name,
    ai: false,
    color: presenceColourOf(actor.name, actor.color),
  };
}

/** The rows of a newer read and the rows already held, one each, newest first: a refresh adds to the top. */
export function mergeActivity(
  fresh: readonly ActivityEntry[],
  held: readonly ActivityEntry[],
): ActivityEntry[] {
  const byId = new Map<string, ActivityEntry>();
  for (const e of held) byId.set(e.id, e);
  // A row folded since (a count gone up) is replaced by its newer self.
  for (const e of fresh) byId.set(e.id, e);
  return [...byId.values()].sort((a, b) => b.at - a.at || Number(b.id) - Number(a.id));
}
