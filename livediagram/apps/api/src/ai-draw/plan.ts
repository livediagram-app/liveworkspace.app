// Draw with AI's plan (docs/specs/024-agents/ai-drawing.md "Create", "Edit", "The quality gate"; blueprint
// ai-drawing.md "The plan"): ask, read, place or compile, apply to a copy of the tab, refuse a redraw, gate on the
// lint, repair (the graph untangled first, then one ask again with what was wrong), and hand back a draft the editor
// previews or applies. Nothing here writes: the draft is written later, as a changeset, by the apply route. The ask
// is injected, so the eval drives this exact code with recorded answers. Pure apart from the ask.
import type { ModelRequest } from '@liveworkspace/ai';
import {
  AI_DRAW_ASKS_MAX,
  AI_DRAW_PREVIEW_MIN_CHANGES,
  AI_DRAW_REDRAW_MIN_ELEMENTS,
  AI_DRAW_REDRAW_SHARE,
  type AiDrawDraft,
  type AiDrawTurn,
  type LintFinding,
} from '@livediagram/api-schema';
import { untangleGraph } from '@livediagram/diagram-lint';
import { elementFingerprint, type GraphInput, type Tab } from '@livediagram/document';
import { buildViewModel, renderView } from '@livediagram/document-views';
import {
  applyEditOperations,
  formatRejections,
  type ApplySuccess,
  type EditOperation,
} from '@livediagram/edit-operations';
import { aiDrawRequest, type AiDrawAsk, type AiDrawPrevious } from './ask';
import { findingsText, gateFindings, lintOf } from './gate';
import { changeLines } from './lines';
import { emptyFrameOf, placeGraph } from './place';
import { rerouteOperations } from './reroute';
import { readAiDrawReply } from './reader';
import { drawingTitle } from './title';

/** One ask of the model: its text, or null when the provider failed (refused, timed out, errored). */
export type AiDrawAsker = (request: ModelRequest) => Promise<string | null>;

export type AiDrawPlanInput = {
  tab: Tab;
  rev: number;
  prompt: string;
  /** Element ids the person selected; empty for the whole tab. */
  selection: readonly string[];
  turns: readonly AiDrawTurn[];
  maxTokens: number;
  /** The outline's size, in characters. */
  viewBudget: number;
};

export type AiDrawFailure =
  'ai_draw_failed' | 'ai_draw_unreadable' | 'ai_draw_unclean' | 'ai_draw_redraw';

export type AiDrawPlanned =
  | { ok: true; draft: AiDrawDraft; asks: number; repaired: boolean; ops: EditOperation[] }
  | { ok: true; nothing: string; asks: number }
  | { ok: false; error: AiDrawFailure; asks: number; findings?: LintFinding[] };

const quiet = () => {};

/** The tab as the AI reads it: the outline view, styles shown, within the budget. */
export function outlineOf(tab: Tab, rev: number, budget: number): string {
  const view = renderView({ view: 'outline', budget, style: true }, tab, {
    rev,
    tabIds: [tab.id],
    selected: null,
  });
  return view.ok ? view.text : '';
}

// The refs the outline prints for the ids: what the AI is told the selection is, as it reads the tab.
function refsOf(tab: Tab, ids: readonly string[]): string[] {
  if (ids.length === 0) return [];
  const refs = buildViewModel(tab).refs;
  return ids.map((id) => refs.refOf(id) ?? id);
}

/** What applying the operations to the tab gives, or the engine's rejection said as text. */
function compile(
  tab: Tab,
  operations: readonly EditOperation[],
  selection: readonly string[],
): ApplySuccess | { problem: string } {
  const applied = applyEditOperations(tab, operations, { selected: selection, log: quiet });
  return 'errors' in applied ? { problem: formatRejections(applied.errors).join('\n') } : applied;
}

/** The elements a result added or changed: what the gate and the preview look at. */
export function touchedOf(applied: Pick<ApplySuccess, 'elementOps'>): Set<string> {
  const ids = new Set<string>();
  for (const op of applied.elementOps)
    if (op.kind === 'add' || op.kind === 'update') ids.add(op.element.id);
  return ids;
}

/** A result that removes at least half of a tab of four or more is a redraw, never an edit. */
export function isRedraw(
  tab: Pick<Tab, 'elements'>,
  applied: Pick<ApplySuccess, 'elementOps'>,
): boolean {
  if (tab.elements.length < AI_DRAW_REDRAW_MIN_ELEMENTS) return false;
  const removed = applied.elementOps.filter((op) => op.kind === 'remove').length;
  return removed >= tab.elements.length * AI_DRAW_REDRAW_SHARE;
}

const REDRAW_PROBLEM =
  'That removes most of the diagram. Change only what the request asks for with targeted operations (set, rm, add, connect, insert, move); never rebuild it.';

/** Plan a turn: ask until a result passes the gate, at most AI_DRAW_ASKS_MAX times. */
export async function planAiDraw(input: AiDrawPlanInput, ask: AiDrawAsker): Promise<AiDrawPlanned> {
  const { tab, selection } = input;
  const empty = tab.elements.length === 0;
  const frame = empty ? null : emptyFrameOf(tab, selection);
  const before = empty ? null : { tab, lint: lintOf(tab) };
  const outline = empty ? '' : outlineOf(tab, input.rev, input.viewBudget);
  const askFor: AiDrawAsk = {
    outline,
    empty,
    selection: frame ? [] : refsOf(tab, selection),
    frame: frame?.id ?? null,
    prompt: input.prompt,
    // A turn's refs come as element ids (what the editor holds); the AI reads them as the outline prints them.
    turns: input.turns.map((t) => (t.refs && !empty ? { ...t, refs: refsOf(tab, t.refs) } : t)),
  };
  let previous: AiDrawPrevious | undefined;
  let failure: AiDrawFailure = 'ai_draw_unreadable';
  let findings: LintFinding[] | undefined;
  for (let asks = 1; asks <= AI_DRAW_ASKS_MAX; asks += 1) {
    const text = await ask(aiDrawRequest(askFor, input.maxTokens, previous));
    if (text === null) return { ok: false, error: 'ai_draw_failed', asks };
    const read = readAiDrawReply(text, empty);
    if (!read.ok) {
      previous = { answer: text, problem: read.problem };
      failure = 'ai_draw_unreadable';
      continue;
    }
    const { answer } = read;
    if ('nothing' in answer) return { ok: true, nothing: answer.reply, asks };
    const tried = attempt(input, answer, frame?.id ?? null, before);
    if ('problem' in tried) {
      previous = { answer: text, problem: tried.problem };
      failure = tried.failure;
      findings = tried.findings;
      continue;
    }
    const mode: AiDrawDraft['mode'] = 'graph' in answer ? 'create' : 'edit';
    const counts = countsOf(tried.applied);
    // A create's name for what it drew, from this same answer (ai-drawing.md "Naming"); an edit names nothing.
    const title = 'graph' in answer ? drawingTitle(answer, tried.applied.elementOps) : undefined;
    const changes = counts.added + counts.changed + counts.removed;
    const draft: AiDrawDraft = {
      mode,
      operations: tried.ops,
      base: {
        rev: input.rev,
        elements: Object.fromEntries(
          tried.applied.targets
            .map((id) => tab.elements.find((el) => el.id === id))
            .filter((el) => el !== undefined)
            .map((el) => [el.id, elementFingerprint(el)]),
        ),
      },
      summary: answer.summary || answer.reply.slice(0, 120) || 'Draw with AI',
      reply: answer.reply,
      counts,
      touched: [...tried.touched],
      lines: changeLines(tab.elements, tried.applied.elementOps),
      preview: tried.applied.tab.elements,
      large: mode === 'create' || changes >= AI_DRAW_PREVIEW_MIN_CHANGES,
      lint: { counts: tried.lint.counts, measures: tried.lint.measures },
      ...(title ? { title } : {}),
    };
    return { ok: true, draft, asks, repaired: tried.repaired || asks > 1, ops: tried.ops };
  }
  return { ok: false, error: failure, asks: AI_DRAW_ASKS_MAX, ...(findings ? { findings } : {}) };
}

type Attempt =
  | {
      ops: EditOperation[];
      applied: ApplySuccess;
      touched: Set<string>;
      lint: ReturnType<typeof lintOf>;
      repaired: boolean;
    }
  | { problem: string; failure: AiDrawFailure; findings?: LintFinding[] };

// One answer made into a result on a copy of the tab, and gated; a graph that fails is untangled once before the
// AI is asked again.
function attempt(
  input: AiDrawPlanInput,
  answer: { graph: GraphInput; bpmn: Map<string, string> } | { ops: EditOperation[] },
  frameId: string | null,
  before: { tab: Tab; lint: ReturnType<typeof lintOf> } | null,
): Attempt {
  const { tab, selection } = input;
  const build = (graph: GraphInput) =>
    placeGraph(tab, graph, { bpmn: (answer as { bpmn: Map<string, string> }).bpmn, frameId })
      .operations;
  // The result, then the lines it added or changed that route badly sent round (reroute.ts), as more operations.
  const routed = (
    operations: EditOperation[],
  ): { ops: EditOperation[]; applied: ApplySuccess | { problem: string } } => {
    const first = compile(tab, operations, selection);
    if ('problem' in first) return { ops: operations, applied: first };
    const reroute = rerouteOperations(
      tab.elements.length ? tab : null,
      first.tab,
      touchedOf(first),
    );
    if (reroute.length === 0) return { ops: operations, applied: first };
    const more = [...operations, ...reroute];
    const second = compile(tab, more, selection);
    return 'problem' in second
      ? { ops: operations, applied: first }
      : { ops: more, applied: second };
  };
  let { ops, applied } = routed('graph' in answer ? build(answer.graph) : answer.ops);
  if ('problem' in applied) return { problem: applied.problem, failure: 'ai_draw_unreadable' };
  if ('ops' in answer && isRedraw(tab, applied))
    return { problem: REDRAW_PROBLEM, failure: 'ai_draw_redraw' };
  let touched = touchedOf(applied);
  let lint = lintOf(applied.tab);
  let failing = gateFindings(before, { tab: applied.tab, lint }, touched);
  let repaired = false;
  if (failing.length > 0 && 'graph' in answer) {
    const untangled = untangleGraph(answer.graph, { log: quiet });
    if (untangled) {
      const { ops: nextOps, applied: next } = routed(build(untangled.input));
      if (!('problem' in next)) {
        const nextTouched = touchedOf(next);
        const nextLint = lintOf(next.tab);
        const nextFailing = gateFindings(before, { tab: next.tab, lint: nextLint }, nextTouched);
        if (nextFailing.length < failing.length) {
          ops = nextOps;
          applied = next;
          touched = nextTouched;
          lint = nextLint;
          failing = nextFailing;
          repaired = true;
        }
      }
    }
  }
  if (failing.length > 0)
    return { problem: findingsText(failing), failure: 'ai_draw_unclean', findings: failing };
  return { ops, applied, touched, lint, repaired };
}

function countsOf(applied: Pick<ApplySuccess, 'elementOps'>): AiDrawDraft['counts'] {
  const counts = { added: 0, changed: 0, removed: 0 };
  for (const op of applied.elementOps) {
    if (op.kind === 'add') counts.added += 1;
    else if (op.kind === 'update') counts.changed += 1;
    else if (op.kind === 'remove') counts.removed += 1;
  }
  return counts;
}
