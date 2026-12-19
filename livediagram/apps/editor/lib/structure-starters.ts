import {
  applyFlowchartStep,
  applyMindMoves,
  isFlowchartStep,
  isMindNode,
  planFlowchartStep,
  planMindGrowth,
  type Element,
  type Tab,
} from '@livediagram/document';
import {
  FLOWCHART_STARTER,
  growFlowchartStarter,
  growMindStarter,
  MIND_MAP_STARTER,
  ORG_CHART_STARTER,
  type FlowchartStarterGrowth,
  type MindStarterGrowth,
  type StarterIds,
} from '@liveworkspace/element-model/structure-starter';
import { dressFlowchartConnector, dressFlowchartStep } from '@/lib/flowchart-dress';
import { dressMindConnector, dressMindNode } from '@/lib/mind-dress';

// The structure starters (docs/specs/010-palette/palette-top-level-categories.md "A structure drops what its card
// shows", Work Tracker 1958 and 1978). A Mind Node, an Org Chart and a Flowchart tile place the first node of a
// structure that grows as you type. Their Diagrams card shows a few nodes grown from it, and adding one drops exactly
// that: one definition per structure (@liveworkspace/element-model/structure-starter), grown by the same growth an
// editor's Tab runs (useMindGrowth, useFlowchartGrowth: the package's planner, then this editor's dressing), so the
// card, the drop and a map grown by hand can never drift. A card's picture mints fixed ids, so it is the same every
// time it is drawn; a drop mints fresh ones.

/** What placed the first node: a shape tile's kind, or a component tile's. */
export type StarterSource = { type: string; kind?: string };

type Dressing = Pick<Tab, 'backgroundColor' | 'patternColor' | 'theme' | 'defaultTextSize'>;

const mindGrowth = (tab: Dressing): MindStarterGrowth<Element> => ({
  plan: planMindGrowth,
  applyMoves: applyMindMoves,
  dressNode: (node, styleFrom, root) => dressMindNode(node, styleFrom, tab, root),
  dressConnector: dressMindConnector,
});

const flowchartGrowth = (tab: Dressing): FlowchartStarterGrowth<Element> => ({
  plan: planFlowchartStep,
  apply: applyFlowchartStep,
  dressStep: (step, styleFrom) => dressFlowchartStep(step, styleFrom, tab),
  dressConnector: dressFlowchartConnector,
});

/** The whole starter a structure tile drops, grown from `placed` (what its tap lands, already dressed) on `tab`, its
 *  first node first and where it was placed; null for a tile that already places the whole graphic. */
export function structureStarter(
  source: StarterSource,
  placed: Element,
  tab: Dressing,
  mint: StarterIds,
): Element[] | null {
  if (placed.type !== 'shape') return null;
  if (source.type === 'shape' && source.kind === 'mind-node' && isMindNode(placed)) {
    // A person root is an org chart (its variant made it one); any other root a mind map.
    const starter = placed.mindLook === 'person' ? ORG_CHART_STARTER : MIND_MAP_STARTER;
    return growMindStarter(placed, starter, mindGrowth(tab), mint);
  }
  if (source.type === 'component' && source.kind === 'flowchart' && isFlowchartStep(placed)) {
    return growFlowchartStarter(placed, FLOWCHART_STARTER, flowchartGrowth(tab), mint);
  }
  return null;
}

/** Fresh ids for a starter landing on the canvas. */
export const freshStarterIds: StarterIds = () => crypto.randomUUID();

/** The sample a structured tile's card shows, grown from `placed` (what its tap lands) on `tab` with fixed ids; null
 *  for a tile whose tap already places the whole graphic. */
export function grownPreviewSample(
  action: StarterSource,
  placed: readonly Element[],
  tab: Tab,
): Element[] | null {
  const [first] = placed;
  if (!first || placed.length !== 1) return null;
  let n = 0;
  return structureStarter(
    action,
    { ...first, id: 'preview-root' },
    tab,
    (role) => `preview-${role}-${++n}`,
  );
}
