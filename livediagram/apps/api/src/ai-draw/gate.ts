// Draw with AI's quality gate (docs/specs/024-agents/ai-drawing.md "The quality gate"; blueprint ai-drawing.md "The
// gate"): the result tab's lint against the tab's lint before the change. A draft fails on what it brings in on an
// element it added or changed (an error, an unreadable label, an arrow through a box or on another) and on what the
// layout measure (measure.ts) finds that the tab did not have: a line crossing another, running along a frame's
// border, through a frame or shape it does not join, or merging into another line. What the tab already had is not
// the draft's. Pure.
import type { LintCode, LintFinding, LintReport } from '@livediagram/api-schema';
import { lintTab } from '@livediagram/diagram-lint';
import { isBoxed, resolveRef, type Element, type Tab } from '@livediagram/document';
import { buildViewModel } from '@livediagram/document-views';
import { EMPTY_MEASURE, measureAdded, measureLayout } from './measure';

/** The warnings that fail a draft when it brings them in on an element it touched. */
export const AI_DRAW_BLOCKING_WARNINGS: ReadonlySet<LintCode> = new Set([
  'label-overflow',
  'text-overflow',
  'label-collision',
  'arrow-behind-box',
  'edge-overlap',
]);

const quiet = () => {};

/** The tab's lint, quietly: the gate's own runs log nothing per run. */
export function lintOf(tab: Pick<Tab, 'elements' | 'layers' | 'theme'>): LintReport {
  return lintTab(tab, { log: quiet, coloured: new Set() });
}

// A finding's refs as element ids, by the tab's own refs (a ref printed on one tab can name another element on
// another, as prefixes lengthen).
type Refs = ReturnType<typeof buildViewModel>['refs'];
function idsOf(refs: Refs, finding: LintFinding): string[] {
  return finding.refs.flatMap((ref) => {
    const found = resolveRef(ref, refs);
    return found.kind === 'found' ? [found.id] : [];
  });
}

const keyOf = (code: string, ids: readonly string[]) => `${code}:${[...ids].sort().join(',')}`;

/** The findings that fail the draft: brought in by it, on what it touched (crossings: tab-wide). */
export function gateFindings(
  before: { tab: Tab; lint: LintReport } | null,
  after: { tab: Tab; lint: LintReport },
  touched: ReadonlySet<string>,
): LintFinding[] {
  // Each tab's refs built once: a finding names its elements by them.
  const beforeRefs = before?.lint.findings.length ? buildViewModel(before.tab).refs : null;
  const afterRefs = buildViewModel(after.tab).refs;
  const had = new Set(
    before && beforeRefs
      ? before.lint.findings.map((f) => keyOf(f.code, idsOf(beforeRefs, f)))
      : [],
  );
  const hadCrossings = before?.lint.findings.some((f) => f.code === 'edge-crossings') ?? false;
  const fromLint = after.lint.findings.filter((f) => {
    if (f.code === 'edge-crossings') return !hadCrossings;
    if (f.severity !== 'error' && !AI_DRAW_BLOCKING_WARNINGS.has(f.code)) return false;
    const ids = idsOf(afterRefs, f);
    if (!ids.some((id) => touched.has(id))) return false;
    return !had.has(keyOf(f.code, ids));
  });
  // The lint's own overlaps first; the AI's stricter check adds the pairs it did not name, and that the tab did not
  // already have.
  const named = new Set(
    fromLint
      .filter((f) => f.code === 'box-overlap')
      .map((f) => [...idsOf(afterRefs, f)].sort().join(',')),
  );
  const hadPairs = new Set(before ? overlapPairs(before.tab, touched) : []);
  const extra = overlapPairs(after.tab, touched)
    .filter((pair) => !named.has(pair) && !hadPairs.has(pair))
    .map((pair): LintFinding => {
      const [ra, rb] = pair.split(',').map((id) => afterRefs.refOf(id) ?? id) as [string, string];
      return {
        code: 'box-overlap',
        severity: 'error',
        refs: [ra, rb],
        message: `${ra} overlaps ${rb}`,
        fix: `move ${ra} clear of ${rb} with a placement (right-of, below) instead of coordinates`,
      };
    });
  return [...fromLint, ...extra, ...measureFindings(before?.tab ?? null, after.tab, afterRefs)];
}

/** The layout measure's findings the draft brings in, said as the lint says its own. */
function measureFindings(before: Tab | null, after: Tab, refs: Refs): LintFinding[] {
  const added = measureAdded(before ? measureLayout(before) : EMPTY_MEASURE, measureLayout(after));
  const ref = (id: string) => refs.refOf(id) ?? id;
  const pair = (key: string) => key.split('|').map(ref) as [string, string];
  const out: LintFinding[] = [];
  for (const key of added.crossings.keys()) {
    const [a, b] = pair(key);
    out.push({
      code: 'edge-crossings',
      severity: 'warning',
      refs: [a, b],
      message: `${a} crosses ${b}`,
      fix: `move one end of ${a} with a placement so the lines no longer cross, or set ${a} line=angled`,
    });
  }
  for (const key of added.merges) {
    const [a, b] = pair(key);
    out.push({
      code: 'edge-overlap',
      severity: 'warning',
      refs: [a, b],
      message: `${a} runs along ${b} and reads as one line with it`,
      fix: `bring ${a} into a different side of its box than ${b}`,
    });
  }
  for (const key of added.borderRuns) {
    const [a, f] = pair(key);
    out.push({
      code: 'edge-overlap',
      severity: 'warning',
      refs: [a, f],
      message: `${a} runs along the border of ${f}`,
      fix: `move the box ${a} joins that the change added with a placement, or set ${a} line=angled so it routes round`,
    });
  }
  for (const key of [...added.throughFrames, ...added.throughShapes]) {
    const [a, b] = pair(key);
    out.push({
      code: 'arrow-behind-box',
      severity: 'warning',
      refs: [a, b],
      message: `${a} passes through ${b}, which it does not join`,
      fix: `move the box ${a} joins that the change added with a placement on another side, or set ${a} line=angled so it routes round ${b}`,
    });
  }
  return out;
}

// How far two boxes must cut into each other to count, as the lint's own tolerance.
const OVERLAP_PX = 4;
const CONTAINER_SHAPES = new Set(['frame', 'lane', 'boundary']);

const isContainer = (el: Element) => el.type === 'shape' && CONTAINER_SHAPES.has(el.shape);

type Box = Extract<Element, { x: number }>;

// Whether box o holds box i wholly.
const holds = (o: Box, i: Box) =>
  i.x >= o.x && i.y >= o.y && i.x + i.width <= o.x + o.width && i.y + i.height <= o.y + o.height;

/** The pairs of boxes, one of them touched, that partly cover each other, by id ("a,b", sorted). The lint lets boxes no
 *  arrow connects overlap, as decoration a person placed; the AI places nothing as decoration, so here any partial
 *  overlap counts. A box wholly inside another (a badge on a card) and a frame or lane holding boxes do not. */
export function overlapPairs(tab: Pick<Tab, 'elements'>, touched: ReadonlySet<string>): string[] {
  const boxes = tab.elements.filter(isBoxed).filter((el) => !isContainer(el)) as Box[];
  const pairs = new Set<string>();
  for (const a of boxes) {
    if (!touched.has(a.id)) continue;
    for (const b of boxes) {
      if (a.id === b.id) continue;
      const dx = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
      const dy = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
      if (dx <= OVERLAP_PX || dy <= OVERLAP_PX || holds(a, b) || holds(b, a)) continue;
      pairs.add([a.id, b.id].sort().join(','));
    }
  }
  return [...pairs];
}

/** The findings said to the AI: one a line, refs first, each with its fix. */
export function findingsText(findings: readonly LintFinding[]): string {
  return [
    'The result failed the layout check:',
    ...findings.map((f) => `- ${f.code}: ${f.message} (fix: ${f.fix})`),
  ].join('\n');
}
