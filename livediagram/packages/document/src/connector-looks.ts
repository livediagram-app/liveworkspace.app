// The connector tiles' looks (docs/specs/010-palette/palette-top-level-categories.md "The Shapes gallery's groups",
// Work Tracker 1965): a notation's relationship as arrow fields, spread onto the arrow its tile arms, as BPMN's Message
// Flow and Association are (docs/specs/009-elements/bpmn.md "Lines"). Every head is one the canvas already draws
// (ArrowheadShape), so a connector renders, exports and edits like any arrow.
import type { ArrowElement } from './arrow-types';
import { BPMN_FLOW_LOOKS, type BpmnFlow } from './bpmn';

/** UML's relationships. Aggregation and composition put their diamond at the start: draw from the whole to the part. */
export type UmlFlow =
  | 'uml-association'
  | 'uml-inheritance'
  | 'uml-realization'
  | 'uml-dependency'
  | 'uml-aggregation'
  | 'uml-composition';

/** The ER relationships, a crow's-foot cardinality at each end (start, then end). */
export type ErFlow = 'er-one-to-one' | 'er-one-to-many' | 'er-many-to-many' | 'er-zero-or-many';

/** Every connector look a palette tile arms; a plain arrow has none. */
export type ConnectorFlow = BpmnFlow | UmlFlow | ErFlow;

const UML_FLOW_LOOKS: Readonly<Record<UmlFlow, Partial<ArrowElement>>> = {
  'uml-association': { arrowEnds: 'none' },
  'uml-inheritance': { arrowEnds: 'to', arrowheadShape: 'triangle-hollow' },
  'uml-realization': { arrowEnds: 'to', arrowheadShape: 'triangle-hollow', strokeStyle: 'dashed' },
  'uml-dependency': { arrowEnds: 'to', arrowheadShape: 'line', strokeStyle: 'dashed' },
  'uml-aggregation': {
    arrowEnds: 'from',
    arrowheadStartShape: 'diamond-hollow',
    arrowheadShape: 'diamond-hollow',
  },
  'uml-composition': {
    arrowEnds: 'from',
    arrowheadStartShape: 'diamond',
    arrowheadShape: 'diamond',
  },
};

const er = (start: ArrowElement['arrowheadShape'], end: ArrowElement['arrowheadShape']) => ({
  arrowEnds: 'both' as const,
  arrowheadStartShape: start,
  arrowheadShape: end,
});

const ER_FLOW_LOOKS: Readonly<Record<ErFlow, Partial<ArrowElement>>> = {
  'er-one-to-one': er('one', 'one'),
  'er-one-to-many': er('one', 'many'),
  'er-many-to-many': er('many', 'many'),
  'er-zero-or-many': er('one', 'zero-or-many'),
};

/** Each connector's arrow fields, spread after the arrow's remembered style. */
export const CONNECTOR_LOOKS: Readonly<Record<ConnectorFlow, Partial<ArrowElement>>> = {
  ...BPMN_FLOW_LOOKS,
  ...UML_FLOW_LOOKS,
  ...ER_FLOW_LOOKS,
};

/** Every connector look, in the palette's order. */
export const CONNECTOR_FLOWS = Object.keys(CONNECTOR_LOOKS) as ConnectorFlow[];

/** Each connector as the mode banner names it ("Click to drop or drag to draw an inheritance"). */
export const CONNECTOR_NAMES: Readonly<Record<ConnectorFlow, string>> = {
  message: 'a message flow',
  association: 'an association',
  'uml-association': 'an association',
  'uml-inheritance': 'an inheritance',
  'uml-realization': 'a realization',
  'uml-dependency': 'a dependency',
  'uml-aggregation': 'an aggregation',
  'uml-composition': 'a composition',
  'er-one-to-one': 'a one-to-one relationship',
  'er-one-to-many': 'a one-to-many relationship',
  'er-many-to-many': 'a many-to-many relationship',
  'er-zero-or-many': 'a zero-or-many relationship',
};
