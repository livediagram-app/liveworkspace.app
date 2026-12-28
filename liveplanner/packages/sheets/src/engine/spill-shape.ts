// Which formulas may spill (blueprint sheets-engine.md "Spills"): read statically from the tree, so an empty cell
// knows which formulas above and to its left to work out before it can say it is empty. A formula of an
// aggregate (SUM of a range) never spills; a range on its own, an array function, or a function lifted over a
// range (a scalar one, or COUNTIF over a range of criteria) may.
import type { Node } from '../formula/ast';
import { FUNCTIONS } from '../formula/registry';
import type { StoredRef } from '../sheet';

const SCALAR_RESULT = new Set([
  'SUM',
  'SUMPRODUCT',
  'PRODUCT',
  'AVERAGE',
  'MEDIAN',
  'MODE',
  'MIN',
  'MAX',
  'COUNT',
  'COUNTA',
  'COUNTBLANK',
  'STDEV',
  'STDEV.P',
  'VAR',
  'VAR.P',
  'CORREL',
  'CONCAT',
  'CONCATENATE',
  'TEXTJOIN',
  'JOIN',
  'AND',
  'OR',
  'XOR',
  'NPV',
  'IRR',
  'ROWS',
  'COLUMNS',
  'ISFORMULA',
  'TYPE',
  'GCD',
  'LCM',
]);

const ARRAY_RESULT = new Set([
  'FILTER',
  'SORT',
  'SORTBY',
  'UNIQUE',
  'SEQUENCE',
  'TRANSPOSE',
  'ARRAYFORMULA',
  'SPLIT',
  'REGEXEXTRACT',
  'XLOOKUP',
  'CARDS',
  'OFFSET',
  'INDIRECT',
]);

// The arguments a function is answered for one value at a time, when it reads its others whole (overArrays).
function eachOf(name: string): ((i: number) => boolean) | undefined {
  const def = FUNCTIONS[name];
  return def && !def.lazy ? def.each : undefined;
}

function refIsRange(ref: StoredRef | undefined): boolean {
  if (!ref) return false;
  if (ref.spill || ref.open) return true;
  if (ref.st !== undefined) {
    const p = ref.p ?? [-1, -1, -1, -1];
    return p[0] < 0 || p[1] < 0 || p[2] >= 0 || p[3] >= 0;
  }
  return (
    ref.r1 === undefined || ref.c1 === undefined || ref.r2 !== undefined || ref.c2 !== undefined
  );
}

/** `several`: whether a named range covers more than one cell. */
export function maySpill(
  node: Node,
  refs: readonly StoredRef[],
  several: (name: string) => boolean = () => false,
): boolean {
  switch (node.k) {
    case 'stored':
      return refIsRange(refs[node.i]);
    case 'ref':
      return true;
    case 'name':
      return several(node.v);
    case 'arr':
      return node.rows.length > 1 || (node.rows[0]?.length ?? 0) > 1;
    case 'neg':
    case 'pos':
    case 'pct':
      return maySpill(node.a, refs, several);
    case 'bin':
      return maySpill(node.a, refs, several) || maySpill(node.b, refs, several);
    case 'call':
      if (SCALAR_RESULT.has(node.name)) return false;
      if (ARRAY_RESULT.has(node.name)) return true;
      // COUNTIF and its like spill over an array of criteria, never over the range they read.
      return node.args.some(
        (a, i) => a !== null && (eachOf(node.name)?.(i) ?? true) && maySpill(a, refs, several),
      );
    default:
      return false;
  }
}
