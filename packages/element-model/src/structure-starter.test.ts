import { describe, expect, it } from 'vitest';
import type { ArrowElement, Element, ShapeElement } from './element';
import { applyFlowchartStep } from './flowchart-grow';
import {
  FLOWCHART_STARTER,
  growFlowchartStarter,
  growMindStarter,
  MIND_MAP_STARTER,
  ORG_CHART_STARTER,
  type FlowchartStarterGrowth,
  type MindStarterGrowth,
  type StarterIds,
} from './structure-starter';
import { createFlowchartStart, planFlowchartStep } from './testing/flowchart';
import { createShape } from './testing/elements';
import { MIND_GROW } from './testing/mind';

// The starter a structure tile drops (Work Tracker 1978): the same nodes, links, labels and layout as its card, grown
// by Tab's own planner, landing with its first node where it was placed.

const counter = (): StarterIds => {
  let n = 0;
  return (role) => `${role}-${++n}`;
};
const shapes = (els: Element[]) => els.filter((e): e is ShapeElement => e.type === 'shape');
const arrows = (els: Element[]) => els.filter((e): e is ArrowElement => e.type === 'arrow');
const joins = (a: ArrowElement) =>
  a.from.kind === 'pinned' && a.to.kind === 'pinned' ? [a.from.elementId, a.to.elementId] : [];

const mindGrowth: MindStarterGrowth<Element> = {
  plan: (els, from, kind, ids) => MIND_GROW.planMindGrowth(els, from, kind, ids),
  applyMoves: (els, moves, re) => MIND_GROW.applyMindMoves(els, moves, re),
  dressNode: (node) => ({ ...node, fillColor: 'dressed' }),
  dressConnector: (arrow) => ({ ...arrow, strokeColor: 'dressed' }),
};

const flowGrowth: FlowchartStarterGrowth<Element> = {
  plan: (els, from, kind, ids, type) => planFlowchartStep(els, from, kind, ids, type),
  apply: (els, plan, step, connector) => applyFlowchartStep(els, plan, step, connector),
  dressStep: (step) => step,
  dressConnector: (connector) => connector,
};

const root = (): ShapeElement => ({ ...createShape('mind-node', 400, 300), id: 'root' });

describe('growMindStarter', () => {
  it('grows a mind map: the main idea first, four ideas each a child of it, one link into each', () => {
    const els = growMindStarter(root(), MIND_MAP_STARTER, mindGrowth, counter());
    const [first, ...children] = shapes(els);
    expect(first).toMatchObject({ id: 'root', label: 'Main idea', x: 400, y: 300 });
    expect(first!.pageSubtitle).toBeUndefined();
    expect(children.map((c) => c.label)).toEqual(['Idea 1', 'Idea 2', 'Idea 3', 'Idea 4']);
    for (const c of children) {
      expect(c).toMatchObject({ mindParentId: 'root', fillColor: 'dressed' });
      expect(c.pageSubtitle).toBeUndefined();
    }
    expect(arrows(els).map(joins)).toEqual(children.map((c) => ['root', c.id]));
    expect(arrows(els).every((a) => a.strokeColor === 'dressed')).toBe(true);
  });

  it('words an org chart with roles, and drops a role the root had that the starter does not give', () => {
    const els = growMindStarter(
      { ...root(), pageSubtitle: 'Head of Engineering' },
      ORG_CHART_STARTER,
      mindGrowth,
      counter(),
    );
    expect(shapes(els).map((s) => [s.label, s.pageSubtitle])).toEqual([
      ['Manager', 'Role'],
      ['Report 1', 'Role'],
      ['Report 2', 'Role'],
      ['Report 3', 'Role'],
    ]);
    const bare = growMindStarter(
      { ...root(), pageSubtitle: 'Old' },
      MIND_MAP_STARTER,
      mindGrowth,
      counter(),
    );
    expect(bare[0]).not.toHaveProperty('pageSubtitle');
  });

  it('mints every new id through the caller, so a drop takes fresh ones and a card fixed ones', () => {
    const els = growMindStarter(root(), MIND_MAP_STARTER, mindGrowth, counter());
    expect(els.map((e) => e.id)).toEqual([
      'root',
      'node-1',
      'link-2',
      'node-3',
      'link-4',
      'node-5',
      'link-6',
      'node-7',
      'link-8',
    ]);
  });

  it('stops growing where the planner cannot (the root is not a mind node)', () => {
    const square = { ...createShape('square', 0, 0), id: 'sq' };
    expect(growMindStarter(square, MIND_MAP_STARTER, mindGrowth, counter())).toHaveLength(1);
  });
});

describe('growFlowchartStarter', () => {
  const start = (): ShapeElement => ({ ...createFlowchartStart(640, 120), id: 'start' });

  it('grows Start, a decision and a step on each exit, the Start where it was placed', () => {
    const placed = start();
    const els = growFlowchartStarter(placed, FLOWCHART_STARTER, flowGrowth, counter());
    const steps = shapes(els);
    expect(steps.map((s) => s.label)).toEqual(['Start', 'Decision', 'Step 1', 'Step 2']);
    expect(steps[0]).toMatchObject({ id: 'start', x: placed.x, y: placed.y });
    expect(steps[1]!.shape).toBe('diamond');
    expect(arrows(els).map((a) => a.label ?? null)).toEqual([null, 'Yes', 'No']);
    expect(arrows(els).map(joins)).toEqual([
      ['start', steps[1]!.id],
      [steps[1]!.id, steps[2]!.id],
      [steps[1]!.id, steps[3]!.id],
    ]);
    for (const s of steps) expect(s.flowchartId).toBe(steps[0]!.flowchartId);
    // Laid out: every step below the one it follows.
    expect(steps[1]!.y).toBeGreaterThan(steps[0]!.y);
    expect(steps[2]!.y).toBeGreaterThan(steps[1]!.y);
  });

  it('keeps the same relative layout wherever it is placed', () => {
    const at = (x: number, y: number) =>
      shapes(
        growFlowchartStarter(
          { ...createFlowchartStart(x, y), id: 'start' },
          FLOWCHART_STARTER,
          flowGrowth,
          counter(),
        ),
      ).map((s) => [s.x - x, s.y - y]);
    expect(at(-300, 2000)).toEqual(at(640, 120));
  });

  it('moves a chart a layout shifted back so its Start sits where it was placed, its links left to follow', () => {
    const placed = start();
    const shifting: FlowchartStarterGrowth<Element> = {
      ...flowGrowth,
      apply: (els, plan, step, connector) =>
        flowGrowth
          .apply(els, plan, step, connector)
          .map((el) => (el.type === 'arrow' ? el : { ...el, x: el.x + 50, y: el.y - 30 })),
    };
    const shifted = growFlowchartStarter(placed, FLOWCHART_STARTER, shifting, counter());
    const plain = growFlowchartStarter(placed, FLOWCHART_STARTER, flowGrowth, counter());
    expect(shapes(shifted)[0]).toMatchObject({ x: placed.x, y: placed.y });
    expect(shapes(shifted).map((s) => [s.x, s.y])).toEqual(shapes(plain).map((s) => [s.x, s.y]));
    expect(arrows(shifted)).toEqual(arrows(plain));
  });

  it('leaves the chart as grown when a growth loses the first step', () => {
    const losing: FlowchartStarterGrowth<Element> = {
      ...flowGrowth,
      apply: (els, plan, step, connector) =>
        flowGrowth.apply(els, plan, step, connector).filter((el) => el.id !== 'start'),
    };
    const els = growFlowchartStarter(start(), FLOWCHART_STARTER, losing, counter());
    expect(els.some((el) => el.id === 'start')).toBe(false);
  });

  it('stops at a step that grows from one it never made', () => {
    const els = growFlowchartStarter(
      start(),
      { root: { label: 'Go' }, steps: [{ from: 5, type: 'process', label: 'Lost' }] },
      flowGrowth,
      counter(),
    );
    expect(shapes(els).map((s) => s.label)).toEqual(['Go']);
  });
});
