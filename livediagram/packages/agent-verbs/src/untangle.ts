// Crossings fixed on `tidy` (docs/specs/015-api/mcp-server.md §4.3 "Crossings fixed, or the next call named"; the CLI's
// --tidy, docs/specs/015-api/cli.md "Commands"): a graph tab is drawn again in every line style and direction, kept when
// it clearly crosses less, and raw elements try the server's own layout. Unasked, nothing is redrawn (the layout
// already picks its direction by drawn crossings). The MCP's create_document, add_tab and update_document and the
// CLI's writes share it.
import type { LintReport } from '@livediagram/api-schema';
import { buildTab, normaliseElements, type Element, type GraphInput } from '@livediagram/document';
import {
  canUntangle,
  lintTab,
  tangleOf,
  untangleGraph,
  type Untangled,
} from '@livediagram/diagram-lint';

const quiet = () => {};

/**
 * The variant to draw instead of `graph`, or null. `base` gives the lint of the graph as drawn, when the caller has
 * it; it is read only for a flow or tree.
 */
export function untangled(
  graph: GraphInput,
  tidy: boolean | undefined,
  base: () => LintReport | null,
): Untangled | null {
  if (tidy !== true || !canUntangle(graph)) return null;
  const report = base();
  return untangleGraph(graph, report ? { base: report } : {});
}

/** `Tab "Flow": untangled, drawn with curved lines: 25 crossings to 9.`; a tidy that turned it says its direction. */
export function untangledNote(tabName: string, u: Untangled): string {
  const counts =
    u.after.crossings < u.before.crossings
      ? `${u.before.crossings} crossings to ${u.after.crossings}`
      : `${u.before.tangle} crossed, hidden or doubled lines to ${u.after.tangle}`;
  const how = u.direction
    ? `laid out ${u.direction} with ${u.lines} lines`
    : `drawn with ${u.lines} lines`;
  return `Tab "${tabName}": untangled, ${how}: ${counts}.`;
}

/**
 * The layout `tidy` keeps for raw elements: the server's own when it tangles clearly less than the call's, else the
 * call's. Both are laid out here as the api lays them out, and linted.
 */
export function tidiedLayout(
  elements: Element[],
  layout: 'auto' | 'preserve' | undefined,
): { layout: 'auto' | 'preserve' | undefined; before: number; after: number } {
  if (layout === 'auto') return { layout, before: 0, after: 0 };
  const tangle = (l: 'auto' | 'preserve' | undefined) =>
    tangleOf(lintTab(buildTab('tidy', 'tidy', elements, l, undefined), { log: quiet }));
  const before = tangle(layout);
  if (before === 0) return { layout, before, after: before };
  const after = tangle('auto');
  return after < before ? { layout: 'auto', before, after } : { layout, before, after: before };
}

export type UntangleStep = {
  // The graph to send (untangled when that clearly helped), or undefined for a tab of elements.
  graph?: GraphInput;
  // The layout to send for elements.
  layout?: 'auto' | 'preserve';
  // Whether the layout was already untangled or tidied, so no `tidy` is suggested again.
  tidied: boolean;
  notes: string[];
};

/** The untangle for a changeset's replace: a graph laid out again when it clearly crosses less, or elements tidied. */
export function untangleStep(
  graph: GraphInput | null | undefined,
  elements: readonly unknown[] | null,
  args: { tidy?: boolean; layout?: 'auto' | 'preserve' },
  tabName: string,
): UntangleStep {
  if (graph) {
    const better = untangled(graph, args.tidy, () => null);
    // A direction the api turns is said by its answer (changesetNotes), not here.
    return better
      ? { graph: better.input, tidied: true, notes: [untangledNote(tabName, better)] }
      : { graph, tidied: args.tidy === true, notes: [] };
  }
  if (elements && args.tidy) {
    let tidied: ReturnType<typeof tidiedLayout>;
    try {
      tidied = tidiedLayout(normaliseElements([...elements]) as Element[], args.layout);
    } catch {
      // Elements the api will refuse anyway (an arrow end with no anchor, say): sent as given, for its own answer.
      return { ...(args.layout ? { layout: args.layout } : {}), tidied: false, notes: [] };
    }
    return {
      ...(tidied.layout ? { layout: tidied.layout } : {}),
      tidied: true,
      notes:
        tidied.layout !== args.layout ? [tidiedNote(tabName, tidied.before, tidied.after)] : [],
    };
  }
  return { ...(args.layout ? { layout: args.layout } : {}), tidied: false, notes: [] };
}

/** `Tab "Flow": tidied, laid out by the server: 12 crossed, hidden or doubled lines to 3.` */
export function tidiedNote(tabName: string, before: number, after: number): string {
  return `Tab "${tabName}": tidied, laid out by the server: ${before} crossed, hidden or doubled lines to ${after}.`;
}
