// The agents at work under a closed page (docs/specs/030-knowledgebase/knowledgebases-and-pages.md "The page tree",
// "An agent working under a closed page shows on that page's row"; owner 2026-12-16, Work Tracker 1883). An agent's
// face sits in the row of the page it is on; while that page is folded away under a closed page, the closed page's row
// carries it instead, with who and where in words. Pure, and worked out once per change of the tree, of what is
// opened or of the room's presence, never per row.

/** What the roll-up reads of a presence row: an agent's row carries `agent: true`. */
export type BeneathParticipant = { id: string; name: string; agent?: true | undefined };

/** The closed page's mark: each agent once, the first one met first, and the sentence that names them and where. */
export type AgentsBeneath<P extends BeneathParticipant> = { agents: P[]; label: string };

/** "a", "a and b", "a, b and c". */
export function listOf(items: readonly string[]): string {
  if (items.length <= 1) return items[0] ?? '';
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

/** The tree's order and parents, once per change of the pages. */
export type TreeShape = {
  parents: ReadonlyMap<string, string | undefined>;
  order: ReadonlyMap<string, number>;
  names: ReadonlyMap<string, string>;
};

/**
 * The closed page each agent is folded under, by that page: the highest page above the agent's that is not opened (the
 * one whose row shows), or none while every page above it is open. An agent already on the closed page's own row is
 * not repeated. Only the pages that hold someone are walked, each up its parents (8 levels at most), so a large
 * knowledgebase pays for its agents, not its pages.
 */
export function agentsBeneathClosed<P extends BeneathParticipant>(
  shape: TreeShape,
  opened: ReadonlySet<string>,
  participantsByTab: ReadonlyMap<string, readonly P[]>,
): Map<string, AgentsBeneath<P>> {
  // The closed page, then each agent under it, with the pages it is on.
  const found = new Map<string, Map<string, { agent: P; pages: string[] }>>();
  for (const [tab, here] of participantsByTab) {
    if (!shape.parents.has(tab)) continue;
    const agents = here.filter((p) => p.agent);
    if (agents.length === 0) continue;
    let closed: string | undefined;
    // Up the parents (pageParents has cut any cycle; the bound is a guard all the same).
    let at = shape.parents.get(tab);
    for (let steps = 0; at !== undefined && steps <= shape.parents.size; steps++) {
      if (!opened.has(at)) closed = at;
      at = shape.parents.get(at);
    }
    if (closed === undefined) continue;
    const own = new Set((participantsByTab.get(closed) ?? []).map((p) => p.id));
    let under = found.get(closed);
    for (const agent of agents) {
      if (own.has(agent.id)) continue;
      if (!under) found.set(closed, (under = new Map<string, { agent: P; pages: string[] }>()));
      const held = under.get(agent.id);
      if (held) held.pages.push(tab);
      else under.set(agent.id, { agent, pages: [tab] });
    }
  }
  const out = new Map<string, AgentsBeneath<P>>();
  const at = (tab: string) => shape.order.get(tab) ?? Number.MAX_SAFE_INTEGER;
  for (const [closed, under] of found) {
    // In the tree's order: each agent by the first page it is on, and its pages top to bottom.
    const rows = [...under.values()];
    for (const row of rows) row.pages.sort((a, b) => at(a) - at(b));
    rows.sort((a, b) => at(a.pages[0]!) - at(b.pages[0]!));
    const named = rows.map(
      (r) =>
        `${r.agent.name} on ${listOf(r.pages.map((p) => shape.names.get(p)?.trim() || 'Untitled Page'))}`,
    );
    out.set(closed, {
      agents: rows.map((r) => r.agent),
      label: `Working beneath: ${named.join('; ')}`,
    });
  }
  return out;
}
