// Agent presence in the editor (each product's docs/specs/024-agents/agent-presence.md "In the editor", blueprint "Editor"): the
// room's `agents` read off a presence frame, folded into the per-tab presence rows the stacks and the Collaborators
// modal render, and the focus each agent names on the active tab. Pure: the clock is passed in.

import {
  AGENT_PRESENCE_FOCUS_MAX,
  cutAgentStatus,
  type AgentPresence,
} from '@liveworkspace/api-schema/agent-presence';
import { isAccessLevel } from '@liveworkspace/api-schema/access-levels';
import { cutParticipantName, MAX_COLOR_LEN } from '@liveworkspace/api-schema/participants';
import { isRecord } from '@liveworkspace/model-core/is-record';
import { AGENT_AT_WORK_ON_TAB, type RosterParticipant } from './collaborator-roster';
import { debugLog } from './debug-log';

/** A presence row as this module writes an agent's: an editor's own participant row takes these fields. */
type PresenceRow = RosterParticipant & {
  color: string;
  lastActiveAt?: number;
  statusLine?: string;
};

// The longest id an entry carries: element ids, presence ids and the room's entry ids are all under it.
const AGENT_ID_MAX = 128;

const clampedIds = (value: unknown, max: number): string[] | null =>
  Array.isArray(value) && value.every((id) => typeof id === 'string')
    ? value.slice(0, max).map((id: string) => id.slice(0, AGENT_ID_MAX))
    : null;

// One entry as the room sent it, or null when its shape is wrong. Strings are clamped to the room's own limits, so
// a frame from a misbehaving room cannot stretch a row.
function agentEntryOf(value: unknown): AgentPresence | null {
  if (!isRecord(value)) return null;
  const { id, name, color, role, tabId, status, focus, joins, self, person } = value;
  if (typeof id !== 'string' || typeof name !== 'string' || typeof color !== 'string') return null;
  if (!isAccessLevel(role)) return null;
  if (typeof tabId !== 'string' || typeof person !== 'number') return null;
  if (status !== undefined && typeof status !== 'string') return null;
  const focusIds = clampedIds(focus, AGENT_PRESENCE_FOCUS_MAX);
  const joinIds = clampedIds(joins, Number.MAX_SAFE_INTEGER);
  if (!focusIds || !joinIds) return null;
  return {
    id: id.slice(0, AGENT_ID_MAX),
    name: cutParticipantName(name),
    color: color.slice(0, MAX_COLOR_LEN),
    role,
    tabId: tabId.slice(0, AGENT_ID_MAX),
    ...(status ? { status: cutAgentStatus(status) } : {}),
    focus: focusIds,
    joins: joinIds,
    ...(self === true ? { self: true as const } : {}),
    person,
  };
}

// A presence frame's sessions and its agents, apart: nothing that reads `participants` ever sees an agent (PR14).
// A frame from a room older than `agents` carries none.
export function splitPresenceFrame<P>(frame: { participants: P[]; agents?: unknown }): {
  participants: P[];
  agents: AgentPresence[];
} {
  const raw = Array.isArray(frame.agents) ? frame.agents : [];
  const agents = raw.map(agentEntryOf).filter((entry): entry is AgentPresence => entry !== null);
  if (agents.length < raw.length)
    debugLog('[agent-presence] skipped entry', {
      reason: 'invalid_shape',
      count: raw.length - agents.length,
    });
  return { participants: frame.participants, agents };
}

// An agent row's second line, in its hover card and its Collaborators row: what it said it is doing, else that it is
// at work on the tab (`atWork`, in the editor's own word for one).
export function agentRowDetail(
  row: Pick<PresenceRow, 'statusLine'>,
  atWork: string = AGENT_AT_WORK_ON_TAB,
): string {
  return row.statusLine ?? atWork;
}

// The rows of a tab without its agent rows: what a head count, a roll call or the Collaborators count
// reads.
export function withoutAgentRows<P extends { agent?: true }>(rows: readonly P[]): P[] {
  return rows.filter((row) => !row.agent);
}

// What an agent's own row is called (docs/specs/024-agents/agent-presence.md "Presence"): "Webber's Agent".
export function agentRowName(ownerName: string): string {
  return `${ownerName}'s Agent`;
}

// Folds the agents into the per-tab rows. Every agent is a row of its own, "{owner}'s Agent" in its owner's colour,
// shown to everyone on the tab, its owner included, beside the owner's own row when both are there. Entries of one
// person on one tab are one row, the last set's status winning. Entries on tabs this editor does not know are skipped
// (PR16).
export function foldAgentPresence<P extends PresenceRow>(input: {
  participantsByTab: Map<string, P[]>;
  agents: readonly AgentPresence[];
  tabIds: readonly string[];
  now: number;
}): Map<string, P[]> {
  const { participantsByTab, agents, tabIds, now } = input;
  if (agents.length === 0) return participantsByTab;
  const known = new Set(tabIds);
  const groups = new Map<string, { first: AgentPresence; last: AgentPresence }>();
  for (const entry of agents) {
    if (!known.has(entry.tabId)) {
      debugLog('[agent-presence] skipped entry', { reason: 'unknown_tab' });
      continue;
    }
    const key = `${entry.person}\u0000${entry.tabId}`;
    const group = groups.get(key);
    if (group) group.last = entry;
    else groups.set(key, { first: entry, last: entry });
  }
  const out = new Map<string, P[]>();
  for (const [tabId, rows] of participantsByTab) out.set(tabId, [...rows]);
  for (const { first, last } of groups.values()) {
    const rows = out.get(first.tabId) ?? [];
    const row: PresenceRow = {
      id: first.id,
      name: agentRowName(first.name),
      color: first.color,
      role: first.role,
      status: 'online',
      lastActiveAt: now,
      ...(last.status ? { statusLine: last.status } : {}),
      agent: true,
    };
    rows.push(row as P);
    out.set(first.tabId, rows);
  }
  return out;
}

// Who each element on the active tab is in focus for, once per person, for the focus rings. Ids no longer on the
// tab draw nothing (E12). Kept apart from the remote selections: an agent never holds an element.
export function buildAgentFocusByElement(
  agents: readonly AgentPresence[],
  activeId: string,
  elementIds: ReadonlySet<string>,
): Map<string, { name: string; color: string }[]> {
  const out = new Map<string, { name: string; color: string }[]>();
  const seen = new Set<string>();
  for (const entry of agents) {
    if (entry.tabId !== activeId) continue;
    for (const elementId of entry.focus) {
      const key = `${entry.person}\u0000${elementId}`;
      if (!elementIds.has(elementId) || seen.has(key)) continue;
      seen.add(key);
      const list = out.get(elementId) ?? [];
      list.push({ name: entry.name, color: entry.color });
      out.set(elementId, list);
    }
  }
  return out;
}
