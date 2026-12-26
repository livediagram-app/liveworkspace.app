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
  AI_DRAW_REPLACE_BOXES_MAX,
  type AiDrawDraft,
  type AiDrawTurn,
  type LintFinding,
} from '@livediagram/api-schema';
import { untangleGraph } from '@livediagram/diagram-lint';
import {
  cutText,
  elementFingerprint,
  isBoxed,
  type BoxedElement,
  type GraphInput,
  type Tab,
} from '@livediagram/document';
import { buildViewModel, renderView } from '@livediagram/document-views';
import {
  applyEditOperations,
  formatRejections,
  type AddKindOperation,
  type ApplySuccess,
  type EditOperation,
  type Placement,
} from '@livediagram/edit-operations';
import { aiDrawRequest, type AiDrawAsk, type AiDrawPrevious } from './ask';
import { findingsText, gateFindings, lintOf } from './gate';
import { changeLines } from './lines';
import { emptyFrameOf, placeGraph } from './place';
import { rerouteOperations } from './reroute';
import { readAiDrawReply, rejectionCodes } from './reader';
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

/** An answer the plan could not use: which ask, where it failed, and the problem's codes (never its words, which can
 *  quote the tab's labels and the answer). What the api logs for each. */
export type AiDrawRefusal = {
  ask: number;
  stage: 'read' | 'compile' | 'redraw' | 'gate';
  codes: string[];
};

export type AiDrawPlanned = { refusals: AiDrawRefusal[] } & (
  | { ok: true; draft: AiDrawDraft; asks: number; repaired: boolean; ops: EditOperation[] }
  | { ok: true; nothing: string; asks: number }
  | { ok: false; error: AiDrawFailure; asks: number; findings?: LintFinding[] }
);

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
): ApplySuccess | { problem: string; codes: string[] } {
  const applied = applyEditOperations(tab, operations, { selected: selection, log: quiet });
  return 'errors' in applied
    ? {
        problem: formatRejections(applied.errors).join('\n'),
        codes: rejectionCodes(applied.errors),
      }
    : applied;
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
  const refusals: AiDrawRefusal[] = [];
  for (let asks = 1; asks <= AI_DRAW_ASKS_MAX; asks += 1) {
    const text = await ask(aiDrawRequest(askFor, input.maxTokens, previous));
    if (text === null) return { ok: false, error: 'ai_draw_failed', asks, refusals };
    const read = readAiDrawReply(text, empty);
    if (!read.ok) {
      refusals.push({ ask: asks, stage: 'read', codes: read.codes });
      previous = { answer: text, problem: read.problem };
      failure = 'ai_draw_unreadable';
      continue;
    }
    const { answer } = read;
    if ('nothing' in answer) return { ok: true, nothing: answer.reply, asks, refusals };
    const tried = attempt(input, answer, frame?.id ?? null, before);
    if ('problem' in tried) {
      refusals.push({ ask: asks, stage: tried.stage, codes: tried.codes });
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
      summary: answer.summary || cutText(answer.reply, 120) || 'Draw with AI',
      reply: answer.reply,
      counts,
      touched: [...tried.touched],
      lines: changeLines(tab.elements, tried.applied.elementOps),
      preview: tried.applied.tab.elements,
      large: mode === 'create' || changes >= AI_DRAW_PREVIEW_MIN_CHANGES,
      lint: { counts: tried.lint.counts, measures: tried.lint.measures },
      ...(title ? { title } : {}),
    };
    return {
      ok: true,
      draft,
      asks,
      repaired: tried.repaired || asks > 1,
      ops: tried.ops,
      refusals,
    };
  }
  return {
    ok: false,
    error: failure,
    asks: AI_DRAW_ASKS_MAX,
    refusals,
    ...(findings ? { findings } : {}),
  };
}

type Passed = {
  ops: EditOperation[];
  applied: ApplySuccess;
  touched: Set<string>;
  lint: ReturnType<typeof lintOf>;
  failing: LintFinding[];
};
type Refused = {
  problem: string;
  failure: AiDrawFailure;
  stage: AiDrawRefusal['stage'];
  codes: string[];
  findings?: LintFinding[];
};
type Attempt = Omit<Passed, 'failing'> & { repaired: boolean };

// One answer made into a result on a copy of the tab, and gated; a graph that fails is untangled once, and an edit's
// new boxes re-placed, before the AI is asked again.
function attempt(
  input: AiDrawPlanInput,
  answer: { graph: GraphInput; bpmn: Map<string, string> } | { ops: EditOperation[] },
  frameId: string | null,
  before: { tab: Tab; lint: ReturnType<typeof lintOf> } | null,
): Attempt | Refused {
  const { tab, selection } = input;
  const build = (graph: GraphInput) =>
    placeGraph(tab, graph, { bpmn: (answer as { bpmn: Map<string, string> }).bpmn, frameId })
      .operations;
  // The result, then the lines it added or changed that route badly sent round (reroute.ts), as more operations.
  const routed = (
    operations: EditOperation[],
  ): { ops: EditOperation[]; applied: ApplySuccess | { problem: string; codes: string[] } } => {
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
  // Operations routed, applied and gated: the result and what fails it, or the engine's refusal.
  const gated = (operations: EditOperation[]): Passed | { problem: string; codes: string[] } => {
    const { ops, applied } = routed(operations);
    if ('problem' in applied) return applied;
    const touched = touchedOf(applied);
    const lint = lintOf(applied.tab);
    return {
      ops,
      applied,
      touched,
      lint,
      failing: gateFindings(before, { tab: applied.tab, lint }, touched),
    };
  };
  const first = gated('graph' in answer ? build(answer.graph) : answer.ops);
  if ('problem' in first) return { ...first, failure: 'ai_draw_unreadable', stage: 'compile' };
  if ('ops' in answer && isRedraw(tab, first.applied))
    return {
      problem: REDRAW_PROBLEM,
      failure: 'ai_draw_redraw',
      stage: 'redraw',
      codes: ['redraw'],
    };
  let best = first;
  let repaired = false;
  if (best.failing.length > 0 && 'graph' in answer) {
    const untangled = untangleGraph(answer.graph, { log: quiet });
    const next = untangled ? gated(build(untangled.input)) : null;
    if (next && !('problem' in next) && next.failing.length < best.failing.length) {
      best = next;
      repaired = true;
    }
  }
  if (best.failing.length > 0 && 'ops' in answer) {
    const next = replaceAdded(tab, answer.ops, best, gated);
    if (next) {
      best = next;
      repaired = true;
    }
  }
  const { failing, ...passed } = best;
  if (failing.length > 0)
    return {
      problem: findingsText(failing),
      failure: 'ai_draw_unclean',
      stage: 'gate',
      codes: failing.map((f) => f.code),
      findings: failing,
    };
  return { ...passed, repaired };
}

// Where an edit's new box is tried, beside the element it is joined to: along the usual reading order first.
const REPLACE_SIDES: readonly Extract<Placement, { ref: string }>['rel'][] = [
  'right-of',
  'below',
  'left-of',
  'above',
];

const isAddKind = (op: EditOperation): op is AddKindOperation => op.op === 'add' && 'kind' in op;

const centreOf = (b: BoxedElement) => ({ x: b.x + b.width / 2, y: b.y + b.height / 2 });

/** An edit's new boxes, each tried on every side of the element it is joined to (ai-drawing.md "Repair"): a placement
 *  that jumped past a box in its way, its line then drawn through that box, is the commonest way a good edit fails the
 *  gate. The try with the fewest findings is kept, the nearer on a tie, and only when it beats the answer as given;
 *  null when none does. */
export function replaceAdded(
  tab: Tab,
  ops: readonly EditOperation[],
  given: Passed,
  gated: (operations: EditOperation[]) => Passed | { problem: string },
): Passed | null {
  const held = new Set(tab.elements.map((el) => el.id));
  const result = new Map(given.applied.tab.elements.map((el) => [el.id, el] as const));
  // The boxes the answer added, in the order it made them, for an add that named no id.
  const unnamed = given.applied.createdIds.filter((id) => {
    const el = result.get(id);
    return el !== undefined && el.type !== 'arrow' && isBoxed(el);
  });
  const claimed = new Set<string>();
  // Each add named by the id it made (an add with none takes the one the engine gave it, found by its label, so the
  // move after it names it on every apply), and each new box with the element the tab held that an arrow joins it to.
  const named: EditOperation[] = [];
  const pairs: { at: number; box: string; to: BoxedElement }[] = [];
  for (const op of ops) {
    if (!isAddKind(op)) {
      named.push(op);
      continue;
    }
    const label = op.fields?.label;
    const id =
      op.id ??
      unnamed.find((made) => {
        const el = result.get(made) as { label?: unknown } | undefined;
        return !claimed.has(made) && el?.label === label;
      });
    if (id) claimed.add(id);
    named.push(id && !op.id ? { ...op, id } : op);
    if (!id || held.has(id) || pairs.length >= AI_DRAW_REPLACE_BOXES_MAX) continue;
    const to = joinedTo(given.applied.tab, id, held);
    if (to) pairs.push({ at: named.length - 1, box: id, to });
  }
  let best: Passed | null = null;
  let bestScore = { findings: given.failing.length, distance: Infinity };
  let base = named;
  let shift = 0;
  for (const { at, box, to } of pairs) {
    let kept: EditOperation[] | null = null;
    for (const rel of REPLACE_SIDES) {
      // Straight after its add, so the lines drawn to it after are drawn to where it now stands.
      const move = { op: 'move', target: box, place: { rel, ref: to.id } } as EditOperation;
      const moved = [...base.slice(0, at + shift + 1), move, ...base.slice(at + shift + 1)];
      const tried = gated(moved);
      if ('problem' in tried) continue;
      const placed = tried.applied.tab.elements.find((el) => el.id === box);
      if (!placed || !isBoxed(placed)) continue;
      const [p, q] = [centreOf(placed), centreOf(to)];
      const score = { findings: tried.failing.length, distance: Math.hypot(p.x - q.x, p.y - q.y) };
      const beats =
        score.findings < bestScore.findings ||
        (score.findings === bestScore.findings && score.distance < bestScore.distance);
      if (!beats) continue;
      best = tried;
      bestScore = score;
      kept = moved;
    }
    // The next box is tried with this one where it was kept.
    if (kept) {
      base = kept;
      shift += 1;
    }
    if (bestScore.findings === 0) break;
  }
  return best;
}

// The first element the tab held that a pinned arrow of the result joins to the box, when it is a box.
function joinedTo(result: Tab, box: string, held: ReadonlySet<string>): BoxedElement | null {
  const byId = new Map(result.elements.map((el) => [el.id, el] as const));
  for (const el of result.elements) {
    if (el.type !== 'arrow' || el.from.kind !== 'pinned' || el.to.kind !== 'pinned') continue;
    const [a, b] = [el.from.elementId, el.to.elementId];
    const other = a === box ? b : b === box ? a : null;
    const found = other && held.has(other) ? byId.get(other) : undefined;
    if (found && isBoxed(found)) return found;
  }
  return null;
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
