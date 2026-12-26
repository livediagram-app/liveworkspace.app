// How deep working out one formula goes, as the workbook counts it before the call stack runs out.
import type { Node } from '../formula/ast';

// How many levels of a formula's tree count as one of DEPTH_MAX: the evaluator recurses once a level, so a few cells
// of long operator chains (each up to FORMULA_OPERATORS_MAX tall) reading each other ran out of call stack.
const LEVELS_A_DEPTH = 8;
const HEIGHTS = new WeakMap<Node, number>();

function treeHeight(node: Node): number {
  switch (node.k) {
    case 'neg':
    case 'pos':
    case 'pct':
      return 1 + treeHeight(node.a);
    case 'bin':
      return 1 + Math.max(treeHeight(node.a), treeHeight(node.b));
    case 'call':
      return 1 + Math.max(0, ...node.args.map((a) => (a ? treeHeight(a) : 0)));
    case 'arr':
      return 2;
    default:
      return 1;
  }
}

/** The depth a formula's evaluation counts for (Workbook's DEPTH_MAX): one, and one more a LEVELS_A_DEPTH levels of its tree. */
export function depthWeight(ast: Node): number {
  let height = HEIGHTS.get(ast);
  if (height === undefined) {
    height = treeHeight(ast);
    HEIGHTS.set(ast, height);
  }
  return 1 + Math.floor(height / LEVELS_A_DEPTH);
}
