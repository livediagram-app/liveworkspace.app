// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import {
  arrowLabelPass,
  markTemplateExamples,
  type Element as CanvasElement,
} from '@livediagram/document';
import { drawnBox, EXAMPLE_TRAY_ALLOWANCE_PX, exampleTrayInsets, tabFitView } from './tab-fit-view';
import { publishLabelPlate } from '@liveworkspace/workbench/lib/label-plates';
import { computeFitToScreen } from '@liveworkspace/workbench/lib/viewport';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';

// The view Fit to Screen and a double-tap's fit back out both land on (docs/specs/008-canvas/canvas-and-palette.md
// "Double-tap to zoom").

const canvas = () => {
  const node = document.createElement('main');
  node.getBoundingClientRect = () =>
    ({ left: 0, top: 0, right: 400, bottom: 800, width: 400, height: 800 }) as DOMRect;
  document.body.append(node);
  return node;
};
const shape = (id: string, x: number, y: number) =>
  ({
    id,
    type: 'shape',
    shape: 'square',
    x,
    y,
    width: 100,
    height: 50,
    label: '',
  }) as CanvasElement;

afterEach(() => document.body.replaceChildren());

describe('tabFitView', () => {
  it('fits every boxed element on the tab, with a phone-width canvas keeping 5% at its sides', () => {
    const view = tabFitView(canvas(), [shape('a', 0, 0), shape('b', 900, 400)]);
    expect(view).toEqual(
      computeFitToScreen({ width: 400, height: 800 }, { x: 0, y: 0, width: 1000, height: 450 }, 1, {
        x: 20,
        y: 60,
      }),
    );
    expect(view?.zoom).toBeCloseTo(0.36);
  });

  it('goes back to the origin at 100% on an empty tab', () => {
    expect(tabFitView(canvas(), [])).toEqual({ zoom: 1, offset: { x: 0, y: 0 } });
  });

  // Lines drawn with nothing else on the tab are content: the fit framed the origin and left them off screen.
  it('frames a tab of lines alone', () => {
    const line = {
      id: 'l',
      type: 'arrow',
      from: { kind: 'free', x: 2000, y: 1000 },
      to: { kind: 'free', x: 2600, y: 1300 },
    } as CanvasElement;
    const view = tabFitView(canvas(), [line]);
    expect(view).not.toEqual({ zoom: 1, offset: { x: 0, y: 0 } });
    // Both ends land inside the 400 x 800 canvas (the centred transform: a canvas point c lands at
    // size / 2 + zoom * (c + offset - size / 2)).
    const at = (c: number, offset: number, size: number) =>
      size / 2 + view!.zoom * (c + offset - size / 2);
    for (const [px, py] of [
      [2000, 1000],
      [2600, 1300],
    ] as const) {
      const x = at(px, view!.offset.x, 400);
      const y = at(py, view!.offset.y, 800);
      expect(x).toBeGreaterThan(0);
      expect(x).toBeLessThan(400);
      expect(y).toBeGreaterThan(0);
      expect(y).toBeLessThan(800);
    }
  });

  it('is null without a canvas to measure', () => {
    expect(tabFitView(null, [shape('a', 0, 0)])).toBeNull();
  });
});

// Run b20: TASK's `parent_of` loops out past the table's top, the topmost box, and its label rides the loop; framed by
// the boxes alone, the loop and its label ran off the top of the opening view.
describe('drawnBox', () => {
  it('frames a self-loop and its label past the boxes', async () => {
    const { arrowLabelPass, graphFromMermaid, isBoxed, layoutGraph } =
      await import('@livediagram/document');
    const { default: er } =
      await import('../../../packages/edit-operations/src/fixtures/set-b/b20-er.json');
    const graph = graphFromMermaid(er.mermaid);
    if (!graph.ok) throw new Error(graph.error);
    const els = layoutGraph(graph.graph);
    const top = Math.min(...els.filter(isBoxed).map((b) => b.y));
    const loop = els.find(
      (e) =>
        e.type === 'arrow' &&
        e.from.kind === 'pinned' &&
        e.to.kind === 'pinned' &&
        e.from.elementId === e.to.elementId,
    )!;
    const label = arrowLabelPass(els).layouts.get(loop.id)!;
    const box = drawnBox(els);
    expect(box.y).toBeLessThan(top);
    expect(box.y).toBeLessThanOrEqual(label.center.y - label.height / 2);
  });

  it('frames a tab of boxes alone by the boxes', () => {
    expect(drawnBox([shape('a', 0, 0), shape('b', 200, 100)])).toEqual({
      x: 0,
      y: 0,
      width: 300,
      height: 150,
    });
  });

  it('frames the plates the canvas laid out, and lays out what it has not seen once', () => {
    const line = (id: string, label: string): CanvasElement => ({
      id,
      type: 'arrow',
      label,
      from: { kind: 'pinned', elementId: 'a', anchor: 'e' },
      to: { kind: 'pinned', elementId: 'b', anchor: 'w' },
    });
    const els = [shape('a', 0, 0), shape('b', 300, 0), line('l', 'calls'), line('m', ' ')];
    const plate = { center: { x: 200, y: -400 }, width: 60, height: 20 } as never;
    publishLabelPlate(els[2]!, plate);
    expect(drawnBox(els).y).toBe(-410);
    publishLabelPlate(els[2]!, null);
    expect(drawnBox(els)).toEqual({ x: 0, y: 0, width: 400, height: 50 });
    // Not seen by the canvas: laid out here, once for the array.
    const unseen = [els[0]!, els[1]!, line('n', 'calls')];
    const first = drawnBox(unseen);
    expect(first.width).toBe(400);
    expect(drawnBox(unseen)).toEqual(first);
  });

  // A fit reads the plates the canvas laid out, so it adds only the routes. 2,000 boxes and 1,500 labelled lines,
  // fitted cold over a new array (as a projected canvas's is): 3.8 ms of main thread, median of 5 fresh loads (5.1
  // max), against 19 ms (25 max) when the fit laid every label out again; budgeted at a frame's 16 ms.
  it('frames a large tab within a frame', () => {
    const cols = 45;
    const els: CanvasElement[] = Array.from({ length: 2000 }, (_, i) =>
      shape(`b${i}`, (i % cols) * 220, Math.floor(i / cols) * 160),
    );
    for (let i = 0; i < 1500; i++)
      els.push({
        id: `l${i}`,
        type: 'arrow',
        label: `calls ${i}`,
        arrowStyle: i % 2 ? 'angled' : 'straight',
        from: { kind: 'pinned', elementId: `b${i}`, anchor: 'e' },
        to: { kind: 'pinned', elementId: `b${(i * 7 + 1) % 2000}`, anchor: 'w' },
      });
    // The canvas's own pass, publishing each plate.
    const pass = arrowLabelPass(els);
    for (const el of els)
      if (el.type === 'arrow') publishLabelPlate(el, pass.layouts.get(el.id) ?? null);
    // Each run over a new array, so nothing is cached for it.
    const least = Math.min(...Array.from({ length: 5 }, () => cpuMsOf(() => drawnBox([...els]))));
    expect(least).toBeLessThan(cpuBudgetMs(16));
  });
});

// docs/specs/008-canvas/minimap.md "The opening fit leaves the example tray clear".
describe('exampleTrayInsets', () => {
  const sticky = { ...shape('s', 0, 0), type: 'sticky', label: 'An example idea' } as CanvasElement;
  const examples = () => markTemplateExamples([sticky]);
  const at = (el: HTMLElement, top: number, bottom: number) => {
    el.getBoundingClientRect = () =>
      ({ left: 0, top, right: 400, bottom, width: 400, height: bottom - top }) as DOMRect;
    if (!el.isConnected) document.body.append(el);
    return el;
  };

  it('reserves nothing when the tab holds no untouched examples', () => {
    expect(exampleTrayInsets({ top: 0 }, [sticky], 60).top).toBe(0);
  });

  it('keeps the fit below the tray when it is on screen', () => {
    const tray = document.createElement('div');
    tray.setAttribute('data-palette-tray', '');
    at(tray, 70, 110);
    const top = exampleTrayInsets({ top: 0 }, examples(), 60).top;
    // The tray's bottom plus the fit's gap, less the margin the fit keeps anyway.
    expect(top).toBeGreaterThanOrEqual(110 - 60);
    expect(top % 2).toBe(0);
  });

  it('allows for the tray under the palette strip before it has drawn', () => {
    const bar = document.createElement('div');
    bar.setAttribute('data-toolbar-palette', '');
    const strip = document.createElement('div');
    strip.setAttribute('data-tour-id', 'palette');
    bar.append(strip);
    document.body.append(bar);
    at(strip, 10, 60);
    const top = exampleTrayInsets({ top: 0 }, examples(), 60).top;
    expect(top).toBe(Math.ceil((60 + EXAMPLE_TRAY_ALLOWANCE_PX - 60) / 2) * 2);
  });
});
