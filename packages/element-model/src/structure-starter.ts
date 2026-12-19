// The starter a structure tile drops (livediagram docs/specs/010-palette/palette-top-level-categories.md "A structure
// drops what its card shows", Work Tracker 1958 and 1978). A Mind Map, an Org Chart and a Flowchart are structures
// that grow as you type; their palette cards show a few nodes grown from the first one, and adding one drops exactly
// that: the same nodes, links, labels and layout. One definition per structure (below) feeds both the card's picture
// and the drop, so the two never drift.
//
// The growth is the editor's own (Tab's planner, then the product's dressing), passed in: a starter is a real map or
// chart, so Tab, Enter, Tidy and growth work on it as on one grown by hand. It is grown on its own (only its own
// nodes in view), so nothing already on the canvas moves, and lands as ONE change.

import type { MindGrowthPlan, MindMove } from './mind-grow';
import type { FlowchartStepPlan, FlowchartGrowth } from './flowchart-grow';
import type { FlowchartStepType } from './flowchart';
import type { Element, ElementId, ShapeElement } from './element';

/** A node of a mind map or org chart starter: its label, and an org chart person's role (the second line). */
export type StarterNode = { label: string; role?: string };

/** A mind map or org chart starter: the root's words, then its children's, each grown from the root by Tab. */
export type MindStarter = { root: StarterNode; children: readonly StarterNode[] };

/** A flowchart starter: the first step's label, then each step grown by Tab from an earlier one (`from` by index, 0
 *  the first step), with its type and label. A decision's exits take their Yes and No from the planner. */
export type FlowchartStarter = {
  root: StarterNode;
  steps: readonly { from: number; type: FlowchartStepType; label: string }[];
};

/** The mind map starter: a main idea and four ideas around it. Placeholder words that say what goes there. */
export const MIND_MAP_STARTER: MindStarter = {
  root: { label: 'Main idea' },
  children: [{ label: 'Idea 1' }, { label: 'Idea 2' }, { label: 'Idea 3' }, { label: 'Idea 4' }],
};

/** The org chart starter: a manager over three reports, each with a role still to write. */
export const ORG_CHART_STARTER: MindStarter = {
  root: { label: 'Manager', role: 'Role' },
  children: [
    { label: 'Report 1', role: 'Role' },
    { label: 'Report 2', role: 'Role' },
    { label: 'Report 3', role: 'Role' },
  ],
};

/** The flowchart starter: Start, a decision, and a step on each of its Yes and No exits (three ranks, so the card's
 *  labels still read). */
export const FLOWCHART_STARTER: FlowchartStarter = {
  root: { label: 'Start' },
  steps: [
    { from: 0, type: 'decision', label: 'Decision' },
    { from: 1, type: 'process', label: 'Step 1' },
    { from: 1, type: 'process', label: 'Step 2' },
  ],
};

/** Mints a fresh id for each node and link a starter grows: random on the canvas, fixed for a card's picture. */
export type StarterIds = (role: 'node' | 'link') => ElementId;

/** A product's shape element, out of its element union. */
type ShapeOf<E> = Extract<E, { type: 'shape' }>;
/** A product's arrow element, out of its element union. */
type ArrowOf<E> = Extract<E, { type: 'arrow' }>;

/** A product's mind growth, bound to its elements: Tab's planner, the moves it lands, and its dressing. */
export type MindStarterGrowth<E extends Element> = {
  plan: (
    elements: E[],
    fromId: ElementId,
    kind: 'child',
    ids: { node: ElementId; arrow: ElementId },
  ) => MindGrowthPlan<ShapeOf<E>, ArrowOf<E>> | null;
  applyMoves: (elements: E[], moves: readonly MindMove[], reanchored: readonly ArrowOf<E>[]) => E[];
  /** The new node in the product's look (its level's, the tab's theme). */
  dressNode: (node: ShapeOf<E>, styleFrom: ShapeOf<E> | null, root: ShapeOf<E>) => ShapeOf<E>;
  dressConnector: (arrow: ArrowOf<E>, from: ArrowOf<E> | null) => ArrowOf<E>;
};

/** A product's flowchart growth, bound to its elements: Tab's planner, landing a plan, and its dressing. */
export type FlowchartStarterGrowth<E extends Element> = {
  plan: (
    elements: readonly E[],
    fromId: ElementId,
    kind: FlowchartGrowth,
    ids: { step: ElementId; connector: ElementId },
    type: FlowchartStepType,
  ) => FlowchartStepPlan<ShapeOf<E>, ArrowOf<E>> | null;
  apply: (
    elements: E[],
    plan: FlowchartStepPlan<ShapeOf<E>, ArrowOf<E>>,
    step: ShapeOf<E>,
    connector: ArrowOf<E>,
  ) => E[];
  dressStep: (step: ShapeOf<E>, styleFrom: ShapeOf<E> | null) => ShapeOf<E>;
  dressConnector: (connector: ArrowOf<E>, from: ArrowOf<E> | null) => ArrowOf<E>;
};

/** Words on a node: its label, and a role only where the starter gives one (a mind map's node keeps none). */
function worded<S extends ShapeElement>(node: S, words: StarterNode): S {
  const { pageSubtitle: _role, ...rest } = node;
  return { ...rest, label: words.label, ...(words.role ? { pageSubtitle: words.role } : {}) } as S;
}

/** A mind map or org chart grown from `root` (what the tile places): the root worded, then each child grown from it
 *  by Tab and dressed as growth dresses it. The root comes first, where it was placed. */
export function growMindStarter<E extends Element>(
  root: ShapeOf<E>,
  starter: MindStarter,
  growth: MindStarterGrowth<E>,
  mint: StarterIds,
): E[] {
  const first = worded(root, starter.root);
  let elements: E[] = [first];
  for (const child of starter.children) {
    const plan = growth.plan(elements, first.id, 'child', {
      node: mint('node'),
      arrow: mint('link'),
    });
    if (!plan) break;
    const node = worded(growth.dressNode(plan.node, plan.styleFrom, first), child);
    const arrow = plan.arrow ? [growth.dressConnector(plan.arrow, plan.connectorStyleFrom)] : [];
    elements = [...growth.applyMoves(elements, plan.moves, plan.reanchored), node, ...arrow];
  }
  return keepRootAt(elements, first);
}

/** A flowchart grown from `start` (the first step the tile places): each step grown by Tab from the one it follows,
 *  dressed as growth dresses it, the chart laid out after each. The start comes first, where it was placed. */
export function growFlowchartStarter<E extends Element>(
  start: ShapeOf<E>,
  starter: FlowchartStarter,
  growth: FlowchartStarterGrowth<E>,
  mint: StarterIds,
): E[] {
  const first = worded(start, starter.root);
  let elements: E[] = [first];
  const ids: ElementId[] = [first.id];
  for (const sample of starter.steps) {
    const from = ids[sample.from];
    const stepId = mint('node');
    const plan =
      from === undefined
        ? null
        : growth.plan(
            elements,
            from,
            'next',
            { step: stepId, connector: mint('link') },
            sample.type,
          );
    if (!plan) break;
    const step = { ...growth.dressStep(plan.step, plan.styleFrom), label: sample.label };
    const connector = growth.dressConnector(plan.connector, plan.connectorStyleFrom);
    elements = growth.apply(elements, plan, step, connector);
    ids.push(stepId);
  }
  return keepRootAt(elements, first);
}

/** The starter moved so its first node sits where it was placed (a layout may shift the whole chart). Only boxes
 *  move: a connector here is pinned to its nodes and follows them, its bends kept relative. */
function keepRootAt<E extends Element>(elements: E[], placed: ShapeElement): E[] {
  const root = elements.find((el) => el.id === placed.id) as Element | undefined;
  if (!root || root.type === 'arrow') return elements;
  const dx = placed.x - root.x;
  const dy = placed.y - root.y;
  if (dx === 0 && dy === 0) return elements;
  return elements.map((el) => {
    const box: Element = el;
    return box.type === 'arrow' ? el : ({ ...box, x: box.x + dx, y: box.y + dy } as E);
  });
}
