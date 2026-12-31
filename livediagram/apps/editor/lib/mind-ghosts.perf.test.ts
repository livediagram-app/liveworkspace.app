import { describe, expect, it } from 'vitest';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { applyMindMoves, createShape, planMindGrowth, type Element } from '@livediagram/document';
import { mindGhostSlots } from './mind-ghosts';
import { placeGhosts } from './next-ghosts';

// docs/specs/009-elements/mind-node.md "Ghost child and sibling", blueprint "Performance and limits": a
// selection plans its ghosts once (two planner runs, the cost a Tab already pays) and a zoom only places
// them, so selecting a node of a 300-node map, and pinching over it, stay well inside a frame.

const WARM_UP_PASSES = 3;
const PASSES = 3;

function best(run: () => void): number {
  for (let i = 0; i < WARM_UP_PASSES; i++) run();
  let fastest = Infinity;
  for (let i = 0; i < PASSES; i++) fastest = Math.min(fastest, cpuMsOf(run));
  return fastest;
}

// A tidy map grown from the keyboard: 15 branches of 19 leaves under one root (301 nodes).
function bigMap(): { els: Element[]; leaf: string } {
  let els: Element[] = [{ ...createShape('mind-node', 0, 0), id: 'root' }];
  let k = 0;
  const growFrom = (from: string, kind: 'child' | 'sibling') => {
    k += 1;
    const ids = { node: `n${k}`, arrow: `a${k}` };
    const plan = planMindGrowth(els, from, kind, ids)!;
    els = [...applyMindMoves(els, plan.moves, plan.reanchored), plan.node, plan.arrow!];
    return ids.node;
  };
  let leaf = '';
  for (let b = 0; b < 15; b++) {
    const branch = growFrom('root', 'child');
    for (let l = 0; l < 19; l++) {
      const id = growFrom(branch, 'child');
      if (b === 7 && l === 9) leaf = id;
    }
  }
  return { els, leaf };
}

describe('mind ghost cost', () => {
  const { els, leaf } = bigMap();

  it('plans a 300-node map node in well under a frame budget', () => {
    expect(els.filter((e) => e.type === 'shape')).toHaveLength(301);
    expect(best(() => mindGhostSlots(els, leaf))).toBeLessThan(cpuBudgetMs(60));
  });

  it('places them for a zoom step in a few milliseconds', () => {
    const slots = mindGhostSlots(els, leaf)!;
    expect(best(() => placeGhosts(slots, 0.5, 44))).toBeLessThan(cpuBudgetMs(8));
  });
});
