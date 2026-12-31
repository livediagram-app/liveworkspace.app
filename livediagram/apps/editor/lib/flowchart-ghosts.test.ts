import { describe, expect, it } from 'vitest';
import {
  FLOWCHART_STEP_KIND,
  FLOWCHART_STEP_SIZE,
  applyFlowchartStep,
  createShape,
  planFlowchartStep,
  type ArrowElement,
  type Element,
  type FlowchartStepType,
  type Rect,
  type ShapeElement,
} from '@livediagram/document';
import { flowchartGhostSlots, flowchartOffers } from './flowchart-ghosts';
import { connectorMarks } from './ghost-marks';
import { GHOST_TOUCH_PX, overlaps, placeGhosts } from './next-ghosts';

// docs/specs/008-canvas/next-item-ghosts.md "The flowchart's ghosts": what each step type offers and in what order,
// each where its step would land or clear beside it, never over a step, a connector or a label.

const NONE: ReadonlySet<string> = new Set();
const step = (
  type: FlowchartStepType,
  id = 's',
  extra: Partial<ShapeElement> = {},
): ShapeElement => ({
  ...createShape(FLOWCHART_STEP_KIND[type], 0, 0),
  ...FLOWCHART_STEP_SIZE[type],
  id,
  label: id,
  flowchartId: 's',
  ...extra,
});
let k = 0;
/** Grow as Tab does. */
function grow(els: Element[], from: string, type: FlowchartStepType = 'process', exit?: string) {
  k += 1;
  const id = `g${k}`;
  const plan = planFlowchartStep(els, from, 'next', { step: id, connector: `c${k}` }, type)!;
  const connector = exit ? { ...plan.connector, label: exit } : plan.connector;
  return {
    els: applyFlowchartStep<ShapeElement, ArrowElement, Element>(
      els,
      plan,
      { ...plan.step, label: id },
      connector,
    ),
    id,
  };
}
const byId = (els: Element[], id: string) => els.find((e) => e.id === id) as ShapeElement;
const says = (els: Element[], id = 's') =>
  flowchartOffers(els, byId(els, id)).map((o) => (o.exit ? `${o.exit}:${o.step}` : o.step));
const place = (els: Element[], id: string, zoom = 1, hit = 0) =>
  placeGhosts(flowchartGhostSlots(els, id, NONE)!, zoom, hit);

describe('flowchartOffers', () => {
  it.each([
    ['terminator', ['process', 'io']],
    ['process', ['decision', 'process']],
    ['decision', ['Yes:process', 'No:process']],
    ['io', ['process', 'decision']],
    ['document', ['process', 'terminator']],
    ['database', ['process', 'decision']],
    ['preparation', ['process', 'decision']],
    ['connector', ['process', 'decision']],
  ] as const)('a %s offers its likeliest next steps, in order', (type, offers) => {
    expect(says([step(type)])).toEqual(offers);
  });

  it('an end offers none: one something leads to, or one that says so', () => {
    const { els, id } = grow([step('process')], 's', 'terminator');
    expect(says(els, id)).toEqual([]);
    expect(flowchartGhostSlots(els, id, NONE)).toBeNull();
    for (const label of ['End', ' stop ', 'Finish', 'DONE'])
      expect(says([step('terminator', 's', { label })])).toEqual([]);
    expect(says([step('terminator', 's', { label: 'Start' })])).toHaveLength(2);
  });

  it('a connector the flow jumps away at offers none', () => {
    const { els, id } = grow([step('process')], 's', 'connector');
    expect(says(els, id)).toEqual([]);
  });

  it('a Decision offers the branches it has left', () => {
    const start: Element[] = [step('decision')];
    const yes = grow(start, 's').els;
    expect(says(yes)).toEqual(['No:process', 'No:terminator']);
    const no = grow(start, 's', 'process', 'No').els;
    expect(says(no)).toEqual(['Yes:process', 'Yes:terminator']);
    expect(says(grow(yes, 's').els)).toEqual([]);
    expect(flowchartGhostSlots(grow(yes, 's').els, 's', NONE)).toBeNull();
  });
});

describe('flowchartGhostSlots', () => {
  it('puts the first exactly where its step would land, the second beside it on the same rank', () => {
    const els: Element[] = [step('process')];
    const [a, b] = place(els, 's');
    const plan = planFlowchartStep(els, 's', 'next', { step: 'x', connector: 'y' }, 'decision')!;
    expect(a!.rect).toEqual({
      x: plan.step.x,
      y: plan.step.y,
      ...FLOWCHART_STEP_SIZE.decision,
    });
    expect(b!.form).toBe('node');
    expect(b!.rect.y + b!.rect.height / 2).toBeCloseTo(a!.rect.y + a!.rect.height / 2);
    expect(overlaps(a!.rect, b!.rect, 40)).toBe(false);
    expect([a!.side, b!.side]).toEqual(['below', 'below']);
    expect([a!.name, b!.name]).toEqual(['Add Decision', 'Add Process']);
  });

  it('follows a chart that flows right', () => {
    const els: Element[] = [step('process', 's', { flowDirection: 'right' })];
    const [a, b] = place(els, 's');
    expect(a!.side).toBe('right');
    expect(a!.rect.x).toBeGreaterThan(200);
    expect(b!.rect.x + b!.rect.width / 2).toBeCloseTo(a!.rect.x + a!.rect.width / 2);
    expect(b!.rect.y).toBeGreaterThan(a!.rect.y + a!.rect.height);
    expect(a!.connector).toMatch(/^M 200 36 /);
  });

  it("sends a Decision's second branch from its corner, turning once", () => {
    const [yes, no] = place([step('decision')], 's');
    expect(yes!.connector).toBe(`M 100 120 L 100 ${yes!.rect.y}`);
    const x = no!.rect.x + no!.rect.width / 2;
    expect(no!.connector).toBe(`M 200 60 L ${x} 60 L ${x} ${no!.rect.y}`);
  });

  it('stands beside the steps a step already leads to, over no step, connector or label', () => {
    let els: Element[] = [step('process')];
    for (let i = 0; i < 3; i++) els = grow(els, 's').els;
    els = els.map((e) => (e.type === 'arrow' ? { ...e, label: 'then' } : e));
    const marks = connectorMarks(els, { x: -3000, y: -3000, width: 6000, height: 6000 });
    expect(marks.length).toBeGreaterThan(3);
    for (const zoom of [0.3, 0.6, 1, 2])
      for (const hit of [0, GHOST_TOUCH_PX])
        for (const ghost of place(els, 's', zoom, hit)) {
          for (const e of els)
            if (e.type === 'shape' && e.id !== 's')
              expect(overlaps(ghost.rect, e as Rect, 0)).toBe(false);
          for (const m of marks) expect(overlaps(ghost.rect, m, 0)).toBe(false);
        }
    expect(place(els, 's').some((g) => g.form === 'node')).toBe(true);
  });

  it('becomes chips showing each shape when the rank is full, and none when nothing fits', () => {
    const wall = (y: number, height: number) =>
      ({ ...createShape('square', -2000, y), id: 'wall', width: 4400, height }) as Element;
    const chips = place([step('process'), wall(120, 400)], 's');
    expect(chips.map((g) => g.form)).toEqual(['chip', 'chip']);
    expect(chips.map((g) => g.chipFace)).toEqual([{ shape: 'decision' }, { shape: 'process' }]);
    // Packed in on every side, by neighbours that leave no gap.
    const packed: Element[] = [
      step('connector', 's', { label: 'A' }),
      { ...wall(56, 400), id: 'below' },
      { ...wall(-400, 400), id: 'above' },
      { ...createShape('square', 56, -100), id: 'right', width: 400, height: 300 },
      { ...createShape('square', -400, -100), id: 'left', width: 400, height: 300 },
    ];
    expect(place(packed, 's', 0.4, GHOST_TOUCH_PX)).toEqual([]);
  });

  it("names the branch on a Decision's chips, since both are the same shape", () => {
    const wall = { ...createShape('square', -2000, 170), id: 'w', width: 4400, height: 300 };
    const chips = place([step('decision'), wall], 's');
    expect(chips.map((g) => g.chipFace)).toEqual([{ text: 'Yes' }, { text: 'No' }]);
  });

  it('never lets two fingers meet, from a whole chart in view to one step', () => {
    for (const type of ['process', 'decision', 'terminator'] as const)
      for (const zoom of [0.1, 0.25, 0.5, 1]) {
        const min = GHOST_TOUCH_PX / zoom;
        const hits = place([step(type)], 's', zoom, GHOST_TOUCH_PX).map((g) => {
          const w = Math.max(min, g.rect.width);
          const h = Math.max(min, g.rect.height);
          const cx = g.rect.x + g.rect.width / 2;
          const cy = g.rect.y + g.rect.height / 2;
          return { x: cx - w / 2, y: cy - h / 2, width: w, height: h };
        });
        if (hits.length === 2) expect(overlaps(hits[0]!, hits[1]!, 0)).toBe(false);
      }
  });

  it('is null for a shape that is no step', () => {
    const square = { ...createShape('square', 0, 0), id: 'sq' } as Element;
    expect(flowchartGhostSlots([square], 'sq', NONE)).toBeNull();
    expect(connectorMarks([square], { x: 0, y: 0, width: 1, height: 1 })).toEqual([]);
  });

  it('reads a slanted connector as its line, not its whole corner', () => {
    const arrow: ArrowElement = {
      id: 'a',
      type: 'arrow',
      from: { kind: 'free', x: 0, y: 0 },
      to: { kind: 'free', x: 400, y: 400 },
    };
    const marks = connectorMarks([arrow], { x: 0, y: 0, width: 400, height: 400 });
    expect(marks.length).toBeGreaterThan(5);
    expect(marks.some((m) => overlaps(m, { x: 300, y: 20, width: 60, height: 60 }, 0))).toBe(false);
  });
});
