import {
  applyFlowchartStep,
  applyMindMoves,
  isFlowchartStep,
  isMindNode,
  planFlowchartStep,
  planMindGrowth,
  type Element,
  type FlowchartStepType,
  type ShapeElement,
  type Tab,
} from '@livediagram/document';
import { dressFlowchartConnector, dressFlowchartStep } from '@/lib/flowchart-dress';
import { dressMindConnector, dressMindNode } from '@/lib/mind-dress';
import type { PaletteTileDef } from '@/components/palette/tile-defs/types';

type PaletteTileAction = PaletteTileDef['action'];

// The Diagrams gallery's grown samples (docs/specs/010-palette/palette-top-level-categories.md "Diagrams", "A structure
// shows itself grown", Work Tracker 1958). A Mind Node, an Org Chart and a Flowchart place the first node of a
// structure that grows as you type, so what a tap places is one lone box. Their cards show a few nodes grown from that
// first node by the same growth an editor's Tab runs (useMindGrowth, useFlowchartGrowth): the package's planner, then
// the editor's dressing, so the sample can never drift from a real map, chart or flow. Ids are fixed, so a sample is
// the same every time it is drawn.

type SampleNode = { label: string; role?: string };

const MIND_MAP_SAMPLE = {
  root: 'Launch plan',
  branches: [{ label: 'Goals' }, { label: 'Team' }, { label: 'Budget' }, { label: 'Risks' }],
} as const;

const ORG_CHART_REPORTS: readonly SampleNode[] = [
  { label: 'Sam Lee', role: 'Design Lead' },
  { label: 'Priya Shah', role: 'Platform Lead' },
  { label: 'Tom Reed', role: 'Product Lead' },
];

// Each step: the step it grows from (by index, 0 the placed Start), its type and its label. A decision's exits take
// their Yes and No from the planner. Three ranks, so the card's plate still draws its labels big enough to read.
const FLOWCHART_SAMPLE: readonly { from: number; type: FlowchartStepType; label: string }[] = [
  { from: 0, type: 'decision', label: 'In stock?' },
  { from: 1, type: 'process', label: 'Ship it' },
  { from: 1, type: 'process', label: 'Reorder' },
];

/** The sample a structured tile's card shows, grown from `placed` (what its tap lands) on `tab`; null for a tile
 *  whose tap already places the whole graphic. */
export function grownPreviewSample(
  action: PaletteTileAction,
  placed: readonly Element[],
  tab: Tab,
): Element[] | null {
  const [first] = placed;
  if (!first || placed.length !== 1 || first.type !== 'shape') return null;
  if (action.type === 'shape' && action.kind === 'mind-node' && isMindNode(first)) {
    // An org chart's root is already named (Ana Kim); a mind map's starts empty, so the sample names its centre.
    return action.variant === 'org-chart'
      ? grownMindMap({ ...first, id: 'preview-root' }, ORG_CHART_REPORTS, tab)
      : grownMindMap(
          { ...first, id: 'preview-root', label: MIND_MAP_SAMPLE.root },
          MIND_MAP_SAMPLE.branches,
          tab,
        );
  }
  if (action.type === 'component' && action.kind === 'flowchart' && isFlowchartStep(first)) {
    return grownFlowchart({ ...first, id: 'preview-step-0' }, tab);
  }
  return null;
}

// Children of `root`, one Tab each, dressed as useMindGrowth dresses them (a person map's report is a person node).
function grownMindMap(root: ShapeElement, children: readonly SampleNode[], tab: Tab): Element[] {
  let elements: Element[] = [root];
  children.forEach((child, i) => {
    const plan = planMindGrowth(elements, root.id, 'child', {
      node: `preview-node-${i + 1}`,
      arrow: `preview-link-${i + 1}`,
    });
    if (!plan) return;
    const node: ShapeElement = {
      ...dressMindNode(plan.node, plan.styleFrom, tab, root),
      label: child.label,
      ...(child.role ? { pageSubtitle: child.role } : {}),
    };
    const arrow = plan.arrow ? [dressMindConnector(plan.arrow, plan.connectorStyleFrom)] : [];
    elements = [...applyMindMoves(elements, plan.moves, plan.reanchored), node, ...arrow];
  });
  return elements;
}

// Steps grown from the placed Start, one Tab each, dressed as useFlowchartGrowth dresses them.
function grownFlowchart(start: ShapeElement, tab: Tab): Element[] {
  let elements: Element[] = [start];
  const ids = [start.id];
  FLOWCHART_SAMPLE.forEach((sample, i) => {
    const id = `preview-step-${i + 1}`;
    const plan = planFlowchartStep(
      elements,
      ids[sample.from]!,
      'next',
      { step: id, connector: `preview-flow-${i + 1}` },
      sample.type,
    );
    if (!plan) return;
    const step = { ...dressFlowchartStep(plan.step, plan.styleFrom, tab), label: sample.label };
    const connector = dressFlowchartConnector(plan.connector, plan.connectorStyleFrom);
    elements = applyFlowchartStep(elements, plan, step, connector);
    ids.push(id);
  });
  return elements;
}
