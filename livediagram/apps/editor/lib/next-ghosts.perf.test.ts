import { describe, expect, it } from 'vitest';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import {
  FLOWCHART_STEP_SIZE,
  applyFlowchartStep,
  createShape,
  planFlowchartStep,
  type ArrowElement,
  type Element,
  type ShapeElement,
} from '@livediagram/document';
import { conceptGhostSlots } from './concept-ghosts';
import { flowchartGhostSlots } from './flowchart-ghosts';
import { placeGhosts } from './next-ghosts';

// docs/specs/008-canvas/next-item-ghosts.md, blueprint "Performance": on a board of a few thousand elements a selection
// plans its ghosts once, well inside what a Tab already costs, and a zoom step only places them.

const NONE: ReadonlySet<string> = new Set();

function best(run: () => void): number {
  for (let i = 0; i < 3; i++) run();
  let fastest = Infinity;
  for (let i = 0; i < 3; i++) fastest = Math.min(fastest, cpuMsOf(run));
  return fastest;
}

// 1,500 boxes, 1,460 arrows between them, a 40-step flowchart and a layer stack among them.
function bigBoard(): { els: Element[]; step: string } {
  const els: Element[] = [];
  for (let i = 0; i < 1500; i++)
    els.push({
      ...createShape('square', 3000 + (i % 50) * 260, Math.floor(i / 50) * 180),
      id: `b${i}`,
    });
  for (let i = 0; i < 1460; i++)
    els.push({
      id: `r${i}`,
      type: 'arrow',
      from: { kind: 'pinned', elementId: `b${i}`, anchor: 'e' },
      to: { kind: 'pinned', elementId: `b${i + 1}`, anchor: 'w' },
      ...(i % 3 === 0 ? { label: 'calls' } : {}),
    });
  let chart: Element[] = [
    {
      ...createShape('stadium', 0, 0),
      ...FLOWCHART_STEP_SIZE.terminator,
      id: 's',
      flowchartId: 's',
    },
  ];
  let from = 's';
  for (let i = 0; i < 39; i++) {
    const plan = planFlowchartStep(
      chart,
      from,
      'next',
      { step: `s${i}`, connector: `c${i}` },
      i % 5 === 2 ? 'decision' : 'process',
    )!;
    chart = applyFlowchartStep<ShapeElement, ArrowElement, Element>(chart, plan);
    from = `s${i}`;
  }
  const stack = { ...createShape('layer-stack', 5000, 400), id: 'stack' } as Element;
  return { els: [...els, ...chart, stack], step: 's20' };
}

describe('next-item ghost cost on a big board', () => {
  const { els, step } = bigBoard();

  it('plans a flowchart step and a layer stack once, in a few frames at most', () => {
    expect(els.length).toBeGreaterThan(3000);
    const flow = best(() => flowchartGhostSlots(els, step, NONE));
    const row = best(() => conceptGhostSlots(els, 'stack'));
    if (process.env.GHOST_PERF_LOG) console.log(`flowchart ${flow} ms, layer stack ${row} ms`);
    expect(flow).toBeLessThan(cpuBudgetMs(60));
    expect(row).toBeLessThan(cpuBudgetMs(30));
  });

  it('places them for a zoom step in a few milliseconds', () => {
    const slots = [flowchartGhostSlots(els, step, NONE)!, conceptGhostSlots(els, 'stack')!];
    const cost = best(() => slots.forEach((s) => placeGhosts(s, 0.5, 44)));
    if (process.env.GHOST_PERF_LOG) console.log(`placing ${cost} ms`);
    expect(cost).toBeLessThan(cpuBudgetMs(8));
  });
});
