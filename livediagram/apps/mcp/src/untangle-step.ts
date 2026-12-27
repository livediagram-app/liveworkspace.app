// The next call named (docs/specs/015-api/mcp-server.md §4.3 "Crossings fixed, or the next call named"): whatever
// still crosses or doubles up after a write names the exact call to make next. The untangle itself (`tidy`) is shared
// with the CLI (@livediagram/agent-verbs untangle.ts).
import type { LintReport } from '@livediagram/api-schema';
import type { Element } from '@livediagram/document';
import { lintTab } from '@livediagram/diagram-lint';

const quiet = () => {};

/** The lint of a tab the MCP built itself, for `untangled`'s base. */
export const builtLint = (tab: { elements: Element[] }) => lintTab(tab, { log: quiet });

const LEFT_FOR = { 'edge-crossings': 'crossings', 'edge-overlap': 'doubled lines' } as const;

/**
 * What still crosses or doubles up on a written tab, each with the exact call that fixes it: the lint finding's own
 * fix as update_document edits, and for a graph `tidy` when the call left variants untried.
 */
export function nextCallNotes(
  report: LintReport | null,
  where: { documentId: string; tabId: string; tabName: string; graph: boolean; tidied: boolean },
): string[] {
  if (!report) return [];
  const notes: string[] = [];
  for (const code of ['edge-crossings', 'edge-overlap'] as const) {
    const found = report.findings.filter((f) => f.code === code);
    if (!found.length) continue;
    const count =
      code === 'edge-crossings' ? (report.measures.crossings ?? found.length) : found.length;
    const fix = found[0]!.fix;
    // A fix in words ("move a box so ... crosses fewer lines") is advice, not edits to send as they stand.
    const advice = /^move a box\b/.test(fix);
    const call = advice
      ? `${fix}, as update_document mode "edits" ("move <box> by=dx,dy")`
      : `update_document ${JSON.stringify({ documentId: where.documentId, tabId: where.tabId, mode: 'edits', edits: fix })}`;
    const tidy =
      where.graph && !where.tidied
        ? ', or update_document mode "replace" with the same graph and "tidy": true'
        : '';
    notes.push(`Tab "${where.tabName}": ${count} ${LEFT_FOR[code]} left. Next: ${call}${tidy}.`);
  }
  return notes;
}

/**
 * What a changeset's answer says a replace drew other than as asked (a direction turned), each named by its tab. The
 * notes this server's own reading of the graph `said` are not told twice.
 */
export function changesetNotes(
  tabName: string,
  answer: { notes?: string[] },
  said: readonly string[] = [],
): string[] {
  return (answer.notes ?? [])
    .filter((note) => !said.includes(note))
    .map((note) => `Tab "${tabName}": ${note}`);
}
