// The diagram kinds Plan has no (docs/specs/009-elements/retired-kinds.md): liveplanner was forked from a diagram
// editor, and a Plan tab is a Board, Sheet, Dashboard or Form, so none of these is a shape kind of liveplanner's and
// nothing in Plan makes, edits or draws one. A stored element of one of them (from storage, a peer, a paste or a
// file) is dropped where stored elements enter (./stored-elements), so the tab still loads, and an arrow end pinned
// to it is freed where it was drawn rather than left naming an element that is gone. A flowchart is no kind of its
// own but ordinary shapes tagged with `flowchartId`, `flowDirection` and `flowLaneId`: those fields are taken off, and
// the shapes stay as the plain shapes they are drawn as.
import { freeDanglingEnds } from '@liveworkspace/element-model/arrow-free-ends';
import type { Element } from './index';

/** Every shape kind Plan has no, as stored by the diagram editor it was forked from. */
export const RETIRED_KINDS: ReadonlySet<string> = new Set([
  // Diagrams that lay themselves out.
  'mind-node',
  'lane',
  'entity',
  'sequence',
  'sankey',
  'stack',
  'boundary',
  // Diagram nodes and the marks that attach to them.
  'card',
  'callout',
  'badge',
  'step',
  'pointer-note',
  'diagram-key',
  'portal',
  'tab-window',
  // Concept graphics.
  'layer-stack',
  'pyramid',
  'cycle',
  'hub',
  'onion',
  'chevrons',
  'timeline-rail',
  // Web components.
  'banner',
  'stat-row',
  'process',
  'site-header',
  // Data shapes with no sheet behind them.
  'code-block',
  'checklist',
  'legend',
  'rating',
  'progress-bar',
  'progress-ring',
  'page',
  // Collaboration panels.
  'temperature',
  'decision',
]);

/** The flowchart's fields on an ordinary shape. */
const RETIRED_FLOWCHART_FIELDS = ['flowchartId', 'flowDirection', 'flowLaneId'] as const;

const isRetiredKind = (el: Element): boolean => el.type === 'shape' && RETIRED_KINDS.has(el.shape);

const hasFlowchartFields = (el: Element): boolean =>
  el.type === 'shape' && RETIRED_FLOWCHART_FIELDS.some((f) => f in el);

function withoutFlowchartFields(el: Element): Element {
  if (!hasFlowchartFields(el)) return el;
  const rest: Record<string, unknown> = { ...el };
  for (const f of RETIRED_FLOWCHART_FIELDS) delete rest[f];
  return rest as Element;
}

/** `elements` without any retired kind, arrow ends pinned to one freed, and flowchart fields taken off. The same
 *  array when there is nothing to do. */
export function dropRetiredKinds(elements: Element[]): Element[] {
  const dropping = elements.some(isRetiredKind);
  if (!dropping && !elements.some(hasFlowchartFields)) return elements;
  const kept = (dropping ? elements.filter((el) => !isRetiredKind(el)) : elements).map(
    withoutFlowchartFields,
  );
  return dropping ? freeDanglingEnds(kept, elements) : kept;
}
