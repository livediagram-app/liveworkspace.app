import { parseStoredLevel, type AccessLevel } from '@liveworkspace/api-schema/access-levels';
import { relativeSince } from '@liveworkspace/ui/relative-time';

// The Collaborators modal's roster (docs/specs/012-collaboration/collaborator-enhancements.md): everyone in the item,
// grouped by the tab they are on. Built from the same `participantsByTab` map the tab bar's presence stacks render,
// so the modal and the stacks can never disagree about who is where. One copy for every editor
// (liveworkspace/docs/specs/011-workbench/peer-activity.md "One presence code"); each editor's
// lib/collaborator-roster.ts re-exports it beside its own row detail.

/** What the roster reads of a participant: each editor's own Participant has these and more. */
export type RosterParticipant = {
  id: string;
  name: string;
  status: 'online' | 'away' | 'offline';
  // A row standing for an agent: listed, never counted as a person.
  agent?: true;
  // Their server-verified role, when the room told us it.
  role?: string;
};

type RosterTab = { id: string; name: string };

export type RosterGroup<
  T extends RosterTab = RosterTab,
  P extends RosterParticipant = RosterParticipant,
> = {
  // null for people whose tab focus points at a tab that no longer exists (a peer can briefly sit on a tab someone
  // just deleted). Grouped rather than dropped so nobody vanishes from the list.
  tab: T | null;
  isActive: boolean;
  participants: P[];
};

export type CollaboratorRoster<
  T extends RosterTab = RosterTab,
  P extends RosterParticipant = RosterParticipant,
> = {
  groups: RosterGroup<T, P>[];
  // People only: an agent's row is listed but never counted (docs/specs/024-agents/agent-presence.md).
  peopleCount: number;
  // The tabs those people are on.
  peopleTabCount: number;
};

const STATUS_ORDER: Record<RosterParticipant['status'], number> = {
  online: 0,
  away: 1,
  offline: 2,
};

export function buildCollaboratorRoster<T extends RosterTab, P extends RosterParticipant>(input: {
  participantsByTab: Map<string, P[]>;
  tabs: T[];
  activeId: string;
  selfId: string;
}): CollaboratorRoster<T, P> {
  const { participantsByTab, tabs, activeId, selfId } = input;
  const order = (a: P, b: P) => {
    if (a.id === selfId) return -1;
    if (b.id === selfId) return 1;
    return STATUS_ORDER[a.status] - STATUS_ORDER[b.status] || a.name.localeCompare(b.name);
  };
  const groups: RosterGroup<T, P>[] = [];
  const known = new Set<string>();
  for (const tab of tabs) {
    known.add(tab.id);
    const people = participantsByTab.get(tab.id);
    if (!people || people.length === 0) continue;
    groups.push({
      tab,
      isActive: tab.id === activeId,
      participants: [...people].sort(order),
    });
  }
  const strays: P[] = [];
  for (const [tabId, people] of participantsByTab) {
    if (!known.has(tabId)) strays.push(...people);
  }
  if (strays.length > 0) {
    groups.push({ tab: null, isActive: false, participants: strays.sort(order) });
  }
  const people = groups.map((g) => g.participants.filter((row) => !row.agent));
  // Each person once: side by side puts one person on both tabs' rows, and counting rows called someone alone with
  // a split view open "2 people across 2 tabs".
  const peopleCount = new Set(people.flatMap((rows) => rows.map((row) => row.id))).size;
  const peopleTabCount = people.filter((rows) => rows.length > 0).length;
  return { groups, peopleCount, peopleTabCount };
}

// The badge each access level wears (docs/specs/013-workspace/share-roles.md).
const LEVEL_BADGE: Record<AccessLevel, string> = {
  edit: 'Editor',
  participate: 'Participant',
  view: 'Viewer',
};

// The chips beside a participant's name wherever they are listed (the presence-stack hover card and the
// Collaborators modal row): "You" plus your role, a peer's role when the room told us it, and "Following" for the
// person we follow (docs/specs/012-collaboration/follow-me-viewport.md).
export function participantBadges(
  p: RosterParticipant,
  selfId: string,
  selfRole: AccessLevel,
  followingId?: string | null,
  // Whether this person holds the facilitator baton (docs/specs/012-collaboration/facilitator.md), where the editor
  // has one. Passed in rather than read off the participant: the holder is a presence id, and your own row cannot be
  // recognised by one. `followerCount`: how many follow you (docs/specs/012-collaboration/follow-me-viewport.md "Who
  // follows whom"), named on your own row so you know to narrate.
  opts?: { isFacilitator?: boolean; followerCount?: number },
): string[] {
  const badges: string[] = [];
  // An agent's row says what it is before its level (docs/specs/024-agents/agent-presence.md "Presence").
  if (p.agent) badges.push('Agent');
  if (p.id === selfId) badges.push('You', LEVEL_BADGE[selfRole]);
  if (p.id === selfId && opts?.followerCount) badges.push(`${opts.followerCount} Following You`);
  else if (p.role) badges.push(LEVEL_BADGE[parseStoredLevel(p.role)]);
  if (opts?.isFacilitator) badges.push('Facilitating');
  if (followingId && followingId === p.id) badges.push('Following');
  return badges;
}

// "3 people across 2 tabs" / "Just you". The stray group counts as a tab: those people are somewhere, just not
// anywhere we can name.
export function rosterSummary(
  roster: Pick<CollaboratorRoster, 'peopleCount' | 'peopleTabCount'>,
): string {
  const { peopleCount, peopleTabCount: tabs } = roster;
  if (peopleCount <= 1) return 'Just you so far';
  return `${peopleCount} people across ${tabs} ${tabs === 1 ? 'tab' : 'tabs'}`;
}

const STATUS_LABEL: Record<RosterParticipant['status'], string> = {
  online: 'Online',
  away: 'Away',
  offline: 'Offline',
};

// What an agent's row says while it has no status line of its own; liveknowledge names a page.
export const AGENT_AT_WORK_ON_TAB = 'Working on this tab';

// A Collaborators row's second line: an agent row says what it is doing (or that it is at work), a person's row
// says their status and, for anyone but you, how long ago they were active
// (docs/specs/024-agents/blueprints/agent-presence.md "Presentation and UX").
export function collaboratorRowDetail(
  p: Pick<RosterParticipant, 'agent' | 'status'> & { statusLine?: string; lastActiveAt?: number },
  isSelf: boolean,
  now: number,
  atWork: string = AGENT_AT_WORK_ON_TAB,
): string {
  if (p.agent) return p.statusLine ?? atWork;
  const active =
    p.lastActiveAt !== undefined && !isSelf
      ? ` · Active ${relativeSince(p.lastActiveAt, now)}`
      : '';
  return `${STATUS_LABEL[p.status]}${active}`;
}
