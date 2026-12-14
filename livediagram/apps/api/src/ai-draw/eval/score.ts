// Draw with AI's eval (docs/specs/024-agents/ai-drawing.md "The eval"; blueprint ai-drawing.md "The eval"): every case
// runs through the very plan, repair and gate the api runs, its model answers taken from the recorded fixtures, and
// its result is written to the tab as the changeset route writes it, then scored. No model is called here. Pure apart
// from reading nothing: the caller hands in the cases.
import { AI_DRAW_MAX_TOKENS, AI_DRAW_VIEW_BUDGET, type AiDrawTurn } from '@livediagram/api-schema';
import { elementFingerprint, type Element, type Tab } from '@livediagram/document';
import { applyEditOperations, type EditOperation } from '@livediagram/edit-operations';
import { buildTemplate, isTemplateKind } from '@livediagram/templates';
import { lintOf } from '../gate';
import { measureLayout } from '../measure';
import { planAiDraw, type AiDrawAsker } from '../plan';

export const EVAL_FAMILIES = [
  'flowchart',
  'architecture',
  'sequence',
  'bpmn',
  'mindmap',
  'orgchart',
  'lanes',
  'c4',
  'class',
] as const;
export type EvalFamily = (typeof EVAL_FAMILIES)[number];

/** One case: a prompt on a starting tab, and the model's answers to each ask, in order. */
export type EvalCase = {
  id: string;
  family: EvalFamily;
  kind: 'create' | 'edit';
  prompt: string;
  /** The starting tab: `empty`, `frame` (one empty frame, selected), `template:<kind>` (templateTab), or an earlier
   *  case's result. */
  from: string;
  selection?: string[];
  turns?: AiDrawTurn[];
  /** Whether the case is meant to fail the gate every time (a refusal kept refusing). */
  refused?: boolean;
  answers: string[];
};

export type EvalFile = {
  /** Which model wrote the answers, and how. */
  recordedBy: string;
  recordedAt: string;
  cases: EvalCase[];
};

export type EvalScore = {
  /** A draft was produced (or the AI said there was nothing to change). */
  passed: boolean;
  failure: string | null;
  asks: number;
  elements: number;
  added: number;
  changed: number;
  removed: number;
  errors: number;
  warnings: number;
  overlaps: number;
  crossings: number;
  behind: number;
  /** The layout measure (measure.ts): every time two lines cross, lines along a frame's border, through a frame or a
   *  shape they do not join, and lines merging into another's path. */
  lineCrossings: number;
  borderRuns: number;
  throughFrames: number;
  throughShapes: number;
  merges: number;
  /** Elements of the starting tab still there under their own id. */
  keptIds: number;
  /** Elements of the starting tab gone without the draft saying it removed them. */
  lostIds: number;
  /** Elements the change moved or restyled that no operation named: make-room shifts, at most. */
  disturbed: number;
};

const EMPTY_TAB: Tab = { id: 'eval', name: 'Eval', elements: [] };
const FRAME_TAB: Tab = {
  id: 'eval',
  name: 'Eval',
  elements: [
    {
      id: 'checkout-frame',
      type: 'shape',
      shape: 'frame',
      x: 0,
      y: 0,
      width: 400,
      height: 300,
      label: 'Checkout',
    },
  ],
};

/** The asker that answers from a case's recorded answers; past the last, the provider "fails". */
export function recordedAsker(answers: readonly string[]): AiDrawAsker {
  let n = 0;
  return async () => answers[n++] ?? null;
}

/** A template as a person starts from it, built at a fixed centre, each id renamed `<kind>-<n>` in order so the outline's
 *  refs, and the recorded answers that name them, are the same on every run. */
export function templateTab(kind: string): Tab {
  if (!isTemplateKind(kind)) throw new Error(`no template ${kind}`);
  const elements = buildTemplate(kind, 800, 600);
  let json = JSON.stringify(elements);
  for (const [i, el] of elements.entries()) json = json.replaceAll(el.id, `${kind}-${i + 1}`);
  return { id: 'eval', name: 'Eval', elements: JSON.parse(json) as Element[] };
}

const TEMPLATE_FROM = 'template:';

/** The starting tab a case names. */
export function startOf(c: EvalCase, results: ReadonlyMap<string, Tab>): Tab {
  if (c.from === 'empty') return EMPTY_TAB;
  if (c.from === 'frame') return FRAME_TAB;
  if (c.from.startsWith(TEMPLATE_FROM)) return templateTab(c.from.slice(TEMPLATE_FROM.length));
  const tab = results.get(c.from);
  if (!tab)
    throw new Error(`eval case ${c.id} starts from ${c.from}, which has no result before it`);
  return tab;
}

/** Runs one case: its plan with the recorded answers, then the write, then the score. */
export async function runCase(
  c: EvalCase,
  start: Tab,
  ask: AiDrawAsker = recordedAsker(c.answers),
): Promise<{ score: EvalScore; tab: Tab }> {
  const planned = await planAiDraw(
    {
      tab: start,
      rev: 1,
      prompt: c.prompt,
      selection: c.selection ?? (c.from === 'frame' ? ['checkout-frame'] : []),
      turns: c.turns ?? [],
      maxTokens: AI_DRAW_MAX_TOKENS,
      viewBudget: AI_DRAW_VIEW_BUDGET,
    },
    ask,
  );
  const base = {
    asks: planned.asks,
    elements: start.elements.length,
    added: 0,
    changed: 0,
    removed: 0,
    keptIds: start.elements.length,
    lostIds: 0,
    disturbed: 0,
  };
  const lint = lintOf(start);
  const measured = (report: ReturnType<typeof lintOf>, tab: Tab) => {
    const m = measureLayout(tab);
    return {
      errors: report.counts.error,
      warnings: report.counts.warning,
      overlaps: report.measures.overlaps,
      crossings: report.measures.crossings ?? 0,
      behind: report.measures.behind,
      lineCrossings: [...m.crossings.values()].reduce((sum, n) => sum + n, 0),
      borderRuns: m.borderRuns.size,
      throughFrames: m.throughFrames.size,
      throughShapes: m.throughShapes.size,
      merges: m.merges.size,
    };
  };
  if (!planned.ok || !('draft' in planned))
    return {
      score: {
        passed: planned.ok,
        failure: planned.ok ? null : planned.error,
        ...base,
        ...measured(lint, start),
      },
      tab: start,
    };
  // Written as the apply route writes it: the draft's operations on the tab.
  const written = applyEditOperations(start, planned.draft.operations as EditOperation[], {
    selected: c.selection ?? [],
  });
  if ('errors' in written)
    return {
      score: { passed: false, failure: 'apply_refused', ...base, ...measured(lint, start) },
      tab: start,
    };
  const after = new Map(written.tab.elements.map((el) => [el.id, el]));
  const named = new Set([...written.targets, ...written.createdIds]);
  let changed = 0;
  let disturbed = 0;
  for (const op of written.elementOps) {
    if (op.kind !== 'update') continue;
    changed += 1;
    if (!named.has(op.element.id)) disturbed += 1;
  }
  const removed = written.elementOps.filter((op) => op.kind === 'remove').length;
  const kept = start.elements.filter((el: Element) => after.has(el.id)).length;
  return {
    tab: written.tab,
    score: {
      passed: true,
      failure: null,
      asks: planned.asks,
      elements: written.tab.elements.length,
      added: written.elementOps.filter((op) => op.kind === 'add').length,
      changed,
      removed,
      keptIds: kept,
      lostIds: start.elements.length - kept - removed,
      disturbed,
      ...measured(lintOf(written.tab), written.tab),
    },
  };
}

/** Runs every case in order, each edit on the result of the case it starts from. */
export async function runEval(file: EvalFile): Promise<Map<string, EvalScore>> {
  const results = new Map<string, Tab>();
  const scores = new Map<string, EvalScore>();
  for (const c of file.cases) {
    const { score, tab } = await runCase(c, startOf(c, results));
    results.set(c.id, tab);
    scores.set(c.id, score);
  }
  return scores;
}

/** What a score does worse than its baseline, in words; empty when it holds. */
export function regressions(id: string, now: EvalScore, was: EvalScore | undefined): string[] {
  if (!was) return [`${id}: no baseline (run the eval with AI_DRAW_EVAL_UPDATE=1)`];
  const out: string[] = [];
  if (was.passed && !now.passed) out.push(`${id}: no longer passes (${now.failure})`);
  if (now.lostIds > 0) out.push(`${id}: lost ${now.lostIds} element ids`);
  const worse = (key: keyof EvalScore, label: string) => {
    if ((now[key] as number) > (was[key] as number))
      out.push(`${id}: ${label} ${String(was[key])} → ${String(now[key])}`);
  };
  worse('errors', 'lint errors');
  worse('overlaps', 'overlaps');
  worse('crossings', 'crossings');
  worse('behind', 'arrows behind boxes');
  worse('disturbed', 'elements disturbed');
  worse('lineCrossings', 'line crossings');
  worse('borderRuns', 'lines along a frame border');
  worse('throughFrames', 'lines through a frame');
  worse('throughShapes', 'lines through a shape');
  worse('merges', 'merging lines');
  if (now.keptIds < was.keptIds) out.push(`${id}: kept ids ${was.keptIds} → ${now.keptIds}`);
  return out;
}

/** A tab's fingerprints by id, for a test to compare two results. */
export const fingerprints = (tab: Tab): Map<string, string> =>
  new Map(tab.elements.map((el) => [el.id, elementFingerprint(el)]));
