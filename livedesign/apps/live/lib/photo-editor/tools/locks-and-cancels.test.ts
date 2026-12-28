import { describe, expect, it } from 'vitest';
import {
  createMask,
  createRaster,
  maskAt,
  type PixelLayer,
  type TextLayer,
  type TiledRaster,
} from '@livedesign/photo-engine';
import { adjustArea, startApplying } from '../apply-ops';
import { layerVia } from '../layer-ops';
import { addMask } from '../mask-ops';
import { at, harness, photoOf, pixelLayer, solid, type Harness } from '../photo-test-utils';
import { grow } from '../selection-ops';
import type { PhotoToolId } from '../tool-state';
import { toolHandler } from '.';
import { beginTransform, commitTransform, setTransformReadout } from './transform-tool';

// docs/specs/031-photo/photo-tools.md "Shared gestures and options": locked transparency keeps each pixel's alpha
// whatever the tool, and a press cut short leaves the photo as it was.

// The left half red, the right half see-through.
function half(locks?: PixelLayer['locks']) {
  const r = createRaster(24, 12);
  for (let y = 0; y < 12; y++)
    for (let x = 0; x < 12; x++) r.data.set([255, 0, 0, 255], (y * 24 + x) * 4);
  return harness(photoOf(24, 12, [pixelLayer('a', locks ? { locks } : {})]), { a: r });
}
const alphas = (r: TiledRaster) =>
  Array.from({ length: 24 }, (_, x) => r.sample(x, 6, 3)).map((a) => (a === 255 ? 1 : a ? 0.5 : 0));
const draw = (h: Harness, tool: PhotoToolId, ...pts: [number, number][]) => {
  const t = toolHandler(tool, h.ctx);
  const took = t.down(at(...pts[0]!));
  for (const p of pts.slice(1)) t.move?.(at(...p));
  return { t, took };
};
const tip = (h: Harness) => {
  h.state.options.focus = { ...h.state.options.focus, size: 9, strength: 1, smoothing: 0 };
};

describe('locked transparency', () => {
  it('stays as it was under Blur, Smudge, a shape and an adjustment', () => {
    for (const tool of ['blur', 'smudge'] as const) {
      const open = half();
      tip(open);
      draw(open, tool, [8, 6], [16, 6]);
      const locked = half({ transparency: true });
      tip(locked);
      const was = alphas(locked.s.raster('a'));
      draw(locked, tool, [8, 6], [16, 6]);
      expect(alphas(open.s.raster('a'))).not.toEqual(was);
      expect(alphas(locked.s.raster('a'))).toEqual(was);
    }
    const h = half({ transparency: true });
    h.state.options.shape = { ...h.state.options.shape, intoActive: true, fill: true };
    h.state.foreground = '#00ff00';
    const was = alphas(h.s.raster('a'));
    const { t } = draw(h, 'rectangle', [6, 2], [20, 10]);
    t.up!(at(20, 10));
    expect(h.s.raster('a').sample(8, 6, 1)).toBe(255);
    expect(alphas(h.s.raster('a'))).toEqual(was);
    const a = startApplying(h.s);
    if (typeof a === 'string') throw new Error(a);
    adjustArea(h.s, a, { id: 'invert' } as never);
    expect(alphas(h.s.raster('a'))).toEqual(was);
  });

  it('stays as it was when selected pixels are moved, nudged, transformed or cut to a layer', () => {
    const move = (h: Harness) => {
      const { t } = draw(h, 'move', [9, 6], [14, 6]);
      t.up!(at(14, 6));
    };
    const nudge = (h: Harness) =>
      toolHandler('move', h.ctx).key!('ArrowRight', { shift: true, alt: false, mod: false });
    const turn = (h: Harness) => {
      beginTransform(h.ctx);
      setTransformReadout(h.ctx, { x: 11 });
      commitTransform(h.ctx);
    };
    const cut = (h: Harness) => {
      layerVia(h.s, true, '#0000ff');
    };
    for (const how of [move, nudge, turn, cut]) {
      const h = half({ transparency: true });
      h.state.options.move = { ...h.state.options.move, autoSelect: false };
      h.s.selection = createMask({ x: 6, y: 2, width: 6, height: 8 }, 255);
      const was = alphas(h.s.raster('a'));
      how(h);
      expect(alphas(h.s.raster('a'))).toEqual(was);
      // The background colour where they were, as Clear leaves it.
      expect([0, 1, 2].map((c) => h.s.raster('a').sample(7, 6, c))).toEqual([0, 0, 255]);
      if (how !== cut) expect(h.s.selection.x).toBeGreaterThan(6);
    }
  });

  it('refuses the Background Eraser, which can only erase', () => {
    const h = half({ transparency: true });
    expect(draw(h, 'background-eraser', [6, 6]).took).toBe(false);
    expect(h.toasts).toEqual(['a is locked.']);
  });
});

describe('a mask just added', () => {
  it('takes the next stroke, before its commit is made', async () => {
    const h = half();
    const was = [...h.s.raster('a').read({ x: 0, y: 0, width: 24, height: 12 }).data];
    h.state.foreground = '#000000';
    expect(addMask(h.s, 'a', 'reveal')).toBeNull();
    const { t } = draw(h, 'brush', [6, 6], [8, 6]);
    t.up!(at(8, 6));
    await h.s.settled();
    expect([...h.s.raster('a').read({ x: 0, y: 0, width: 24, height: 12 }).data]).toEqual(was);
    expect(h.s.raster('a', 'mask').sample(7, 6, 0)).toBeLessThan(50);
    expect(h.commits.map((c) => c.label)).toEqual(['Add Mask', 'Brush']);
  });
});

describe('locked pixels', () => {
  it('are not moved out from under a selection, by a drag or an arrow', () => {
    const h = half({ pixels: true });
    h.state.options.move = { ...h.state.options.move, autoSelect: false };
    h.s.selection = createMask({ x: 2, y: 2, width: 4, height: 4 }, 255);
    const { t, took } = draw(h, 'move', [3, 3]);
    expect(took).toBe(false);
    expect(t.key!('ArrowRight', { shift: false, alt: false, mod: false })).toBe(true);
    expect(h.commits).toEqual([]);
    expect(h.s.raster('a').sample(3, 3, 3)).toBe(255);
    expect(h.toasts).toEqual(['a is locked.', 'a is locked.']);
  });
});

describe('a press cut short', () => {
  it('puts a stroke’s pixels back, with nothing left to send', () => {
    for (const tool of ['brush', 'blur', 'eraser'] as const) {
      const h = half();
      tip(h);
      const was = [...h.s.raster('a').read({ x: 0, y: 0, width: 24, height: 12 }).data];
      const { t } = draw(h, tool, [8, 6], [16, 6]);
      const now = () => [...h.s.raster('a').read({ x: 0, y: 0, width: 24, height: 12 }).data];
      expect(now()).not.toEqual(was);
      t.cancel!();
      expect(now()).toEqual(was);
      expect(h.s.raster('a').peekDirty().size).toBe(0);
      expect(h.commits).toEqual([]);
    }
  });

  it('clears a marquee, puts a dragged selection back and drops Spot Heal’s path', () => {
    const h = half();
    draw(h, 'rect-select', [2, 2], [8, 8]).t.cancel!();
    expect(h.overlays.at(-1)).toEqual({ kind: 'none' });
    expect(h.s.selection).toBeNull();
    const sel = createMask({ x: 2, y: 2, width: 4, height: 4 }, 255);
    h.s.selection = sel;
    draw(h, 'rect-select', [3, 3], [8, 8]).t.cancel!();
    expect(h.s.selection).toBe(sel);
    draw(h, 'spot-heal', [3, 3], [8, 8]).t.cancel!();
    expect(h.overlays.at(-1)).toEqual({ kind: 'none' });
  });

  it('puts back the selection Quick Select began with, whenever its cut lands', async () => {
    const h = half();
    h.state.options.quick = { ...h.state.options.quick, size: 6 };
    const { t } = draw(h, 'quick-select', [5, 5], [7, 5]);
    await new Promise((r) => setTimeout(r, 20));
    t.cancel!();
    expect(h.s.selection).toBeNull();
    await new Promise((r) => setTimeout(r, 40));
    expect(h.s.selection).toBeNull();
  });

  it('takes away an Alt drag’s copy, and puts dragged words back', () => {
    const h = half();
    h.state.options.move = { ...h.state.options.move, autoSelect: false };
    const t = toolHandler('move', h.ctx);
    t.down(at(5, 5, { alt: true }));
    expect(h.s.photo.layers).toHaveLength(2);
    t.move!(at(9, 9, { alt: true }));
    t.cancel!();
    expect(h.s.photo.layers.map((l) => l.id)).toEqual(['a']);
    expect(h.s.active).toBe('a');
    expect([h.checkpoints, h.cancels, h.ends]).toEqual([1, 1, 0]);

    const words: TextLayer = {
      id: 't',
      name: 'Hi',
      layerKind: 'text',
      text: {
        text: 'Hi',
        font: 'Inter',
        size: 20,
        weight: 400,
        colour: '#000000',
        align: 'left',
        at: { x: 10, y: 10 },
        boxWidth: 60,
      },
    };
    const w = harness(photoOf(100, 60, [words]));
    draw(w, 'text', [15, 15], [40, 30]).t.cancel!();
    expect((w.s.layer('t') as TextLayer).text.at).toEqual({ x: 10, y: 10 });
    expect([w.checkpoints, w.cancels, w.ends]).toEqual([1, 1, 0]);
  });
});

describe('a shape', () => {
  const green = (h: Harness) => {
    h.state.options.shape = { ...h.state.options.shape, intoActive: true, fill: true };
    h.state.foreground = '#00ff00';
  };
  const shape = (h: Harness, ...pts: [[number, number], [number, number]]) =>
    draw(h, 'rectangle', ...pts).t.up!(at(...pts[1]));

  it('is drawn within the selection', () => {
    const h = half();
    green(h);
    h.s.selection = createMask({ x: 0, y: 0, width: 8, height: 12 }, 255);
    shape(h, [4, 2], [20, 10]);
    expect(h.s.raster('a').sample(6, 6, 1)).toBe(255);
    expect(h.s.raster('a').sample(10, 6, 0)).toBe(255);
    expect(h.s.raster('a').sample(16, 6, 3)).toBe(0);
  });

  it('drawn wholly outside the selection makes no edit', async () => {
    const h = half();
    green(h);
    h.s.selection = createMask({ x: 0, y: 0, width: 4, height: 4 }, 255);
    shape(h, [10, 2], [20, 10]);
    h.state.options.shape = { ...h.state.options.shape, intoActive: false };
    shape(h, [10, 2], [20, 10]);
    await h.s.settled();
    expect(h.commits).toEqual([]);
  });

  it('is drawn in grey on a mask that is the target, the picture left alone', async () => {
    const h = half();
    green(h);
    h.state.foreground = '#000000';
    addMask(h.s, 'a', 'reveal');
    shape(h, [4, 2], [8, 10]);
    await h.s.settled();
    expect(h.s.raster('a', 'mask').sample(6, 6)).toBe(0);
    expect(h.s.raster('a', 'mask').sample(10, 6)).toBe(255);
    expect(h.s.raster('a').sample(6, 6, 0)).toBe(255);
  });
});

describe('a gradient on a mask', () => {
  it('leaves the mask as it was where the gradient is see-through', async () => {
    const h = harness(photoOf(20, 4), { a: solid(20, 4, [255, 255, 255, 255]) });
    addMask(h.s, 'a', 'reveal');
    await h.s.settled();
    h.s.target = 'mask';
    h.state.options.gradient = {
      ...h.state.options.gradient,
      dither: false,
      gradient: {
        colours: [
          { at: 0, colour: '#000000' },
          { at: 1, colour: '#000000' },
        ],
        opacities: [
          { at: 0, opacity: 1 },
          { at: 1, opacity: 0 },
        ],
      },
    };
    draw(h, 'gradient', [0, 2]).t.up!(at(20, 2));
    const m = h.s.raster('a', 'mask');
    expect(m.sample(0, 2)).toBeLessThan(20);
    expect(m.sample(19, 2)).toBeGreaterThan(230);
  });
});

describe('Grow', () => {
  it('spreads from every piece of the selection', () => {
    const r = solid(30, 10, [0, 0, 255, 255]);
    for (let y = 0; y < 10; y++)
      for (let x = 10; x < 20; x++) r.data.set([255, 0, 0, 255], (y * 30 + x) * 4);
    const h = harness(photoOf(30, 10), { a: r });
    // Two corners apart: the middle of neither the pair nor its edges is selected.
    const m = createMask({ x: 0, y: 0, width: 30, height: 10 });
    m.data[0] = 255;
    m.data[9 * 30 + 29] = 255;
    h.s.selection = m;
    expect(grow(h.s, 32)).toBeNull();
    expect([maskAt(h.s.selection, 9, 9), maskAt(h.s.selection, 20, 0)]).toEqual([255, 255]);
    expect(maskAt(h.s.selection, 15, 5)).toBe(0);
  });
});
