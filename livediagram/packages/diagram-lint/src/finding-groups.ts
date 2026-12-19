// Diagram Check's findings in groups (docs/specs/008-canvas/diagram-check.md "What it shows", "Fixes"): findings of
// one kind fold into one group with its count and a Fix All, ranked so the most important reads first. Pure.

import type { LintSeverity } from '@livediagram/api-schema';
import type { CheckFinding, CheckFixAction, CheckKind } from './explain';

/** How many of an open group's rows show before "Show N more". */
export const CHECK_GROUP_SHOWN = 8;

/** A group's title: what its findings are, in a few words. */
export const CHECK_KIND_TITLES: Readonly<Record<CheckKind, string>> = {
  'box-overlap': 'Boxes that overlap',
  'arrow-dangling': 'Arrows pointing at nothing',
  'arrow-behind-box': 'Arrows behind boxes',
  'edge-crossings': 'Arrows that cross',
  'edge-overlap': 'Arrows on top of each other',
  'label-collision': 'Labels that collide',
  'label-overflow': 'Text that does not fit',
  'node-isolated': 'Boxes with no arrows',
  'group-escape': 'Boxes outside their frame',
  'group-split-edges': 'Frames their arrows cross',
  'duplicate-label': 'Labels used more than once',
  'flow-backwards': 'Arrows against the flow',
  'aspect-extreme': 'A very wide or tall drawing',
  'colour-on-themed': 'Own colours, not the theme’s',
  'text-overflow': 'Text printed over text',
  'image-alt': 'Pictures with no alt text',
  'tab-description': 'No tab description',
};

export type CheckGroup = {
  /** Stable while the kind is on the tab: the kind itself. */
  key: CheckKind;
  kind: CheckKind;
  title: string;
  severity: LintSeverity;
  findings: CheckFinding[];
  /** The fix lines Fix All runs, in the list's order: every finding's one-press edit. */
  lines: string[];
  /** The actions those lines run, each once, in order (for the toast and telemetry). */
  actions: CheckFixAction[];
};

const RANK: Readonly<Record<LintSeverity, number>> = { error: 0, warning: 1, info: 2 };

/** The findings in groups, one a kind: errors, then warnings, then suggestions; within a severity the bigger group
 *  first; then the order the findings came in. Each group keeps its findings' order. */
export function groupFindings(findings: readonly CheckFinding[]): CheckGroup[] {
  const byKind = new Map<CheckKind, { group: CheckGroup; at: number }>();
  findings.forEach((f, at) => {
    let entry = byKind.get(f.kind);
    if (!entry) {
      entry = {
        at,
        group: {
          key: f.kind,
          kind: f.kind,
          title: CHECK_KIND_TITLES[f.kind],
          severity: f.severity,
          findings: [],
          lines: [],
          actions: [],
        },
      };
      byKind.set(f.kind, entry);
    }
    const { group } = entry;
    group.findings.push(f);
    if (RANK[f.severity] < RANK[group.severity]) group.severity = f.severity;
    if (f.fix?.kind === 'edit') {
      group.lines.push(f.fix.line);
      if (!group.actions.includes(f.fix.action)) group.actions.push(f.fix.action);
    }
  });
  return [...byKind.values()]
    .sort(
      (a, b) =>
        RANK[a.group.severity] - RANK[b.group.severity] ||
        b.group.findings.length - a.group.findings.length ||
        a.at - b.at,
    )
    .map((e) => e.group);
}

/** Whether a group offers Fix All: two or more of its findings have a one-press edit. */
export const canFixAll = (group: CheckGroup): boolean => group.lines.length >= 2;
