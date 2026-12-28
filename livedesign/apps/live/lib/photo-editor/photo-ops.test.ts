import { describe, expect, it, vi } from 'vitest';
import {
  createMask,
  createRaster,
  PHOTO_MAX_LAYERS,
  setLayer,
  TiledRaster,
  type LayerLocks,
  type PixelLayer,
  type TextLayer,
} from '@livedesign/photo-engine';
import { clearSelection, fillSelection } from './edit-ops';
import {
  canvasSize,
  coverPlan,
  coverSize,
  cropTo,
  flipImage,
  imageSize,
  rotateAny,
  rotateQuarterTurn,
  sizeRefused,
  trimTransparent,
} from './image-ops';
import {
  deleteLayers,
  dropLayer,
  duplicate,
  flatten,
  flattenDiscards,
  layersFull,
  layerVia,
  mergeDown,
  STILL_MERGING,
  mergeVisible,
  newAdjustmentLayer,
  newGroup,
  newLayer,
  placePicture,
  rasterizeEffects,
  rasterize,
  toggleClip,
} from './layer-ops';
import { addMask, applyMask, deleteMask, invertMask, selectPixels, toggleMask } from './mask-ops';
import { textBox } from './text-raster';
import { harness, lastCommit, photoOf, pixel, pixelLayer, solid } from './photo-test-utils';
import { deselect, inverse, modifySelection, reselect, selectAll } from './selection-ops';

/** A 4 x 2 photo, its one layer red on the left half and green on the right. */
function halves() {
  const r = solid(4, 2, [255, 0, 0, 255]);
  for (const i of [2, 3, 6, 7]) r.data.set([0, 255, 0, 255], i * 4);
  return harness(photoOf(4, 2), { a: r });
}

describe('the session', () => {
  it('holds a stack edit at once and keeps it through a pixel commit still encoding', async () => {
    const h = halves();
    h.s.raster('a').write(solid(1, 1, [0, 0, 255, 255]), 0, 0);
    h.s.commitPixels('Brush', [{ layerId: 'a', target: 'layer' }]);
    // Made while the stroke's tiles encode.
    h.s.commitStack(setLayer(h.s.photo, 'a', { opacity: 0.5 }), 'Opacity');
    expect(h.s.photo.layers[0]!.opacity).toBe(0.5);
    await h.s.settled();
    const a = h.s.photo.layers[0] as PixelLayer;
    expect(a.opacity).toBe(0.5);
    expect(Object.keys(a.pixels.tiles)).toEqual(['0.0']);
    expect(h.commits.map((c) => c.label)).toEqual(['Opacity', 'Brush']);
  });
});

describe('changing the size', () => {
  it('refuses sizes past the cap or under a pixel', () => {
    expect(sizeRefused(0, 10)).toMatch(/at least one pixel/);
    expect(sizeRefused(9000, 10)).toMatch(/8192 px/);
    expect(sizeRefused(100, 100)).toBeNull();
  });

  it('turns and flips every layer with the photo', async () => {
    const h = halves();
    rotateQuarterTurn(h.s, 90);
    await h.s.settled();
    expect([h.s.photo.width, h.s.photo.height]).toEqual([2, 4]);
    // The left half (red) is on top after a clockwise quarter turn.
    expect(pixel(h, 0, 0)).toEqual([255, 0, 0, 255]);
    expect(pixel(h, 1, 3)).toEqual([0, 255, 0, 255]);
    flipImage(h.s, false);
    await h.s.settled();
    expect(pixel(h, 0, 0)).toEqual([0, 255, 0, 255]);
    expect(lastCommit(h)?.label).toBe('Flip Vertical');
  });

  it('flips an unlinked mask with the picture, where it draws, keeping its own offset', async () => {
    const h = harness(
      photoOf(4, 2, [
        pixelLayer('a', {
          mask: { pixels: { tiles: {} }, linked: false, offset: { x: 1, y: 0 } },
        }),
      ]),
      { a: solid(4, 2, [255, 255, 255, 255]) },
    );
    // The mask hides its own (0, 0): photo (1, 0), at its offset.
    const m = new TiledRaster(1, 255);
    m.writeChannel({ x: 0, y: 0, width: 1, height: 1 }, new Uint8Array([0]));
    h.s.replacePixels('a', 'mask', m);
    expect(pixel(h, 1, 0)[3]).toBe(0);
    flipImage(h.s, true);
    await h.s.settled();
    // Flipped across a 4 px photo, the hidden pixel is at x 2, and nothing else is hidden.
    expect(pixel(h, 2, 0)[3]).toBe(0);
    expect(pixel(h, 1, 0)[3]).toBe(255);
    expect(pixel(h, 3, 0)[3]).toBe(255);
  });

  it('takes a second turn made before the first has landed from the new size', async () => {
    const h = halves();
    rotateQuarterTurn(h.s, 90);
    rotateQuarterTurn(h.s, 90);
    flipImage(h.s, true);
    await h.s.settled();
    // A half turn, then a flip across: left red, right green again, one edit each.
    expect([h.s.photo.width, h.s.photo.height]).toEqual([4, 2]);
    expect(pixel(h, 0, 0)).toEqual([255, 0, 0, 255]);
    expect(pixel(h, 3, 1)).toEqual([0, 255, 0, 255]);
    expect(h.commits).toHaveLength(3);
  });

  it('moves a text layer once however the edit lands', async () => {
    const h = harness(
      photoOf(10, 10, [
        pixelLayer('a'),
        {
          id: 't',
          name: 'T',
          layerKind: 'text',
          text: {
            text: 'Hi',
            font: 'inter',
            size: 12,
            weight: 400,
            colour: '#000000',
            align: 'left',
            at: { x: 4, y: 4 },
          },
        },
      ]),
      { a: solid(10, 10, [255, 255, 255, 255]) },
    );
    const at = () => (h.s.photo.layers.find((l) => l.id === 't') as TextLayer).text.at;
    // Grown 2 px each side, then cropped 3 px in: each move made once, back to back.
    canvasSize(h.s, 14, 14, 'centre', null);
    cropTo(h.s, { x: 3, y: 3, width: 8, height: 8 });
    await h.s.settled();
    expect(at()).toEqual({ x: 3, y: 3 });
  });

  it('keeps a text layer upright on the same part of the picture through a turn and a flip', async () => {
    const text = {
      text: 'Hi',
      font: 'inter',
      size: 12,
      weight: 400 as const,
      colour: '#000000',
      align: 'left' as const,
      at: { x: 2, y: 2 },
    };
    const h = harness(
      photoOf(40, 20, [pixelLayer('a'), { id: 't', name: 'T', layerKind: 'text', text }]),
      { a: solid(40, 20, [255, 255, 255, 255]) },
    );
    const box = () => textBox(h.s.photo.layers.find((l) => l.id === 't') as TextLayer);
    const centre = () => ({ x: box().x + box().width / 2, y: box().y + box().height / 2 });
    const was = centre();
    rotateQuarterTurn(h.s, 90);
    await h.s.settled();
    // (x, y) turns clockwise to (H - y, x) in a 20 x 40 photo.
    expect(centre().x).toBeCloseTo(20 - was.y, 0);
    expect(centre().y).toBeCloseTo(was.x, 0);
    rotateQuarterTurn(h.s, 270);
    flipImage(h.s, true);
    await h.s.settled();
    expect(centre().x).toBeCloseTo(40 - was.x, 0);
    expect(centre().y).toBeCloseTo(was.y, 0);
    expect(rotateAny(h.s, 30)).toBeNull();
    await h.s.settled();
    expect(h.s.photo.width).toBeGreaterThan(40);
    const c = centre();
    expect(c.x).toBeGreaterThan(0);
    expect(c.x).toBeLessThan(h.s.photo.width);
  });

  it('resizes the photo and its layers', async () => {
    const h = halves();
    expect(imageSize(h.s, 8, 4, 'nearest')).toBeNull();
    await h.s.settled();
    expect([h.s.photo.width, h.s.photo.height]).toEqual([8, 4]);
    expect(pixel(h, 3, 3)).toEqual([255, 0, 0, 255]);
    expect(pixel(h, 4, 0)).toEqual([0, 255, 0, 255]);
  });

  it("scales a layer's shadow, glow and stroke with its picture", async () => {
    const effects = {
      shadow: { colour: '#000000', opacity: 1, angle: 90, distance: 10, size: 200, spread: 0.5 },
      glow: { colour: '#000000', opacity: 1, size: 4, spread: 0 },
      stroke: { colour: '#000000', size: 1, position: 'inside' as const },
    };
    const of = (h: ReturnType<typeof harness>) => (h.s.photo.layers[0] as PixelLayer).effects;
    const pic = { a: solid(4, 2, [255, 0, 0, 255]) };
    const h = harness(photoOf(4, 2, [pixelLayer('a', { effects })]), pic);
    expect(imageSize(h.s, 8, 4, 'nearest')).toBeNull();
    await h.s.settled();
    // Within what a layer may hold (250 px), and an angle is no length.
    expect(of(h)).toEqual({
      shadow: { ...effects.shadow, distance: 20, size: 250 },
      glow: { ...effects.glow, size: 8 },
      stroke: { ...effects.stroke, size: 2 },
    });
    const m = harness(photoOf(4, 2, [pixelLayer('a', { effects })]), pic);
    expect(
      await coverSize(m.s, 1, 1, async (_r, _p, out) => createRaster(out.width, out.height)),
    ).toBeNull();
    await m.s.settled();
    expect(of(m)).toMatchObject({ shadow: { distance: 5, size: 100 }, stroke: { size: 1 } });
  });

  it('turns and flips a gradient fill layer with the photo', async () => {
    const fill = {
      kind: 'gradient' as const,
      gradient: { colours: [{ at: 0, colour: '#000000' }], opacities: [{ at: 0, opacity: 1 }] },
      style: 'linear' as const,
      angle: 90,
      scale: 1,
    };
    const h = harness(
      photoOf(4, 2, [pixelLayer('a'), { id: 'g', name: 'G', layerKind: 'fill', fill }]),
      { a: solid(4, 2, [255, 0, 0, 255]) },
    );
    const angle = () => {
      const l = h.s.photo.layers.find((x) => x.id === 'g');
      return l?.layerKind === 'fill' && l.fill.kind === 'gradient' ? l.fill.angle : null;
    };
    rotateQuarterTurn(h.s, 90);
    expect(angle()).toBe(0);
    flipImage(h.s, true);
    expect(angle()).toBe(180);
    rotateAny(h.s, 45);
    expect(angle()).toBe(135);
    await h.s.settled();
    expect(angle()).toBe(135);
  });

  it('grows the canvas about its anchor, filling the bottom layer’s new area', async () => {
    const h = halves();
    expect(canvasSize(h.s, 6, 2, 'right', '#ffffff')).toBeNull();
    await h.s.settled();
    expect(h.s.photo.width).toBe(6);
    expect(pixel(h, 0, 0)).toEqual([255, 255, 255, 255]);
    expect(pixel(h, 2, 0)).toEqual([255, 0, 0, 255]);
    expect(pixel(h, 5, 1)).toEqual([0, 255, 0, 255]);
  });

  it('fills under a soft pixel the bottom layer kept past the old edge', async () => {
    const h = harness(photoOf(2, 1), { a: solid(3, 1, [255, 0, 0, 128]) });
    expect(canvasSize(h.s, 4, 1, 'left', '#ffffff')).toBeNull();
    await h.s.settled();
    expect(pixel(h, 1, 0)[3]).toBe(128);
    expect(pixel(h, 2, 0)[3]).toBe(255);
    expect(pixel(h, 2, 0)[1]).toBeCloseTo(127, -1);
    expect(pixel(h, 3, 0)).toEqual([255, 255, 255, 255]);
  });

  it('plans a cover fit: the larger scale, centred', () => {
    expect(coverPlan({ width: 4000, height: 3000 }, { width: 1080, height: 1920 })).toEqual({
      k: 0.64,
      dx: -740,
      dy: 0,
    });
    expect(coverPlan({ width: 1080, height: 1080 }, { width: 1584, height: 396 })).toEqual({
      k: 1584 / 1080,
      dx: 0,
      dy: -594,
    });
  });

  it('fills another size, cropped about the centre, keeping the pixels past its edges', async () => {
    // A 4 x 2 photo into 2 x 2: scale 1, the middle two columns kept in view.
    const h = halves();
    const text = {
      text: 'Hi',
      font: 'inter',
      size: 12,
      weight: 400 as const,
      colour: '#000000',
      align: 'left' as const,
      at: { x: 2, y: 0 },
      boxWidth: 4,
    };
    h.s.commitStack(
      {
        ...h.s.photo,
        layers: [...h.s.photo.layers, { id: 't', name: 'T', layerKind: 'text', text }],
      },
      'Text',
    );
    expect(await coverSize(h.s, 2, 2)).toBeNull();
    await h.s.settled();
    expect([h.s.photo.width, h.s.photo.height]).toEqual([2, 2]);
    expect(pixel(h, 0, 0)).toEqual([255, 0, 0, 255]);
    expect(pixel(h, 1, 0)).toEqual([0, 255, 0, 255]);
    const a = h.s.photo.layers[0] as PixelLayer;
    expect(a.offset).toEqual({ x: -1, y: 0 });
    expect(h.s.raster('a').contentBounds()).toMatchObject({ width: 4, height: 2 });
    expect((h.s.photo.layers[1] as TextLayer).text).toMatchObject({ at: { x: 1, y: 0 } });
    expect(lastCommit(h)?.label).toBe('Make Sizes');
    // Twice as big: every layer and its text scaled with it.
    expect(await coverSize(h.s, 4, 4)).toBeNull();
    await h.s.settled();
    expect((h.s.photo.layers[1] as TextLayer).text).toMatchObject({ size: 24, boxWidth: 8 });
    expect(await coverSize(h.s, 0, 4)).toMatch(/at least one pixel/);
  });

  it('resamples a layer’s mask with it when filling another size', async () => {
    const h = halves();
    expect(addMask(h.s, 'a', 'hide')).toBeNull();
    await h.s.settled();
    expect(await coverSize(h.s, 8, 4)).toBeNull();
    await h.s.settled();
    expect(h.s.layer('a')?.mask).toBeDefined();
    // Hidden before, hidden after: the mask scaled with its layer.
    expect(pixel(h, 1, 1)[3]).toBe(0);
    expect(pixel(h, 6, 2)[3]).toBe(0);
  });

  it('turns a text layer’s place with the picture when cropping at an angle', async () => {
    const text = {
      id: 't',
      name: 'Words',
      layerKind: 'text' as const,
      text: {
        text: 'Hi',
        font: 'inter' as const,
        size: 10,
        weight: 400 as const,
        colour: '#000000',
        align: 'left' as const,
        at: { x: 70, y: 20 },
      },
    };
    const h = harness(photoOf(100, 100, [pixelLayer('a'), text]), {
      a: solid(100, 100, [9, 9, 9, 255]),
    });
    const centre = () => {
      const b = textBox(h.s.layer('t') as typeof text);
      return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
    };
    const was = centre();
    expect(cropTo(h.s, { x: 0, y: 0, width: 100, height: 100 }, 90)).toBeNull();
    await h.s.settled();
    // The box turned a quarter clockwise, so the picture turns back: (x, y) lands at (y, 100 - x).
    expect(Math.abs(centre().x - was.y)).toBeLessThanOrEqual(1);
    expect(Math.abs(centre().y - (100 - was.x))).toBeLessThanOrEqual(1);
  });

  it('crops to a rect and trims transparent edges', async () => {
    const h = halves();
    expect(cropTo(h.s, { x: 2, y: 0, width: 2, height: 2 })).toBeNull();
    await h.s.settled();
    expect(h.s.photo.width).toBe(2);
    expect(pixel(h, 0, 0)).toEqual([0, 255, 0, 255]);
    const t = harness(photoOf(5, 5), {
      a: (() => {
        const r = solid(5, 5, [0, 0, 0, 0]);
        r.data.set([9, 9, 9, 255], (2 * 5 + 3) * 4);
        return r;
      })(),
    });
    expect(trimTransparent(t.s)).toBeNull();
    await t.s.settled();
    expect([t.s.photo.width, t.s.photo.height]).toEqual([1, 1]);
    expect(pixel(t, 0, 0)).toEqual([9, 9, 9, 255]);
    expect(trimTransparent(t.s)).toBe('Nothing to trim.');
  });
});

describe('the selection when the size changes', () => {
  const ops: [string, (h: ReturnType<typeof halves>) => unknown][] = [
    ['a crop to it', (h) => cropTo(h.s, { x: 1, y: 0, width: 2, height: 2 })],
    ['a quarter turn', (h) => rotateQuarterTurn(h.s, 90)],
    ['a flip', (h) => flipImage(h.s, true)],
  ];
  it.each(ops)('is let go by %s', async (_name, run) => {
    const h = halves();
    h.s.selection = { x: 1, y: 0, width: 2, height: 2, data: new Uint8Array(4).fill(255) };
    run(h);
    expect(h.s.selection).toBeNull();
    // Made on the new size before the pixels land, a selection stays.
    selectAll(h.s);
    await h.s.settled();
    expect(h.s.selection).not.toBeNull();
    reselect(h.s);
    expect(h.s.selection?.width).toBe(h.s.photo.width);
  });

  it('is let go when the size changes elsewhere, and kept when only the layers do', () => {
    const h = halves();
    selectAll(h.s);
    h.s.setPhoto({ ...h.s.photo, layers: [...h.s.photo.layers] });
    expect(h.s.selection).not.toBeNull();
    h.s.setPhoto({ ...h.s.photo, width: 3 });
    expect(h.s.selection).toBeNull();
  });
});

describe('layer operations', () => {
  it('adds, groups, duplicates and deletes layers, each one edit', () => {
    const h = halves();
    newLayer(h.s);
    expect(h.s.photo.layers.map((l) => l.name)).toEqual(['a', 'Layer 1']);
    newGroup(h.s, [h.s.active!]);
    expect(h.s.photo.layers.find((l) => l.name === 'Layer 1')?.parent).toBe(h.s.active);
    duplicate(h.s, ['a']);
    expect(h.s.photo.layers.map((l) => l.name)).toContain('a Copy');
    deleteLayers(h.s, ['a']);
    expect(h.s.photo.layers.some((l) => l.id === 'a')).toBe(false);
    expect(h.commits.map((c) => c.label)).toEqual([
      'New Layer',
      'Group',
      'Duplicate Layer',
      'Delete Layer',
    ]);
  });

  it('duplicates a layer with the stroke still being saved', async () => {
    const h = halves();
    h.s.selection = createMask({ x: 0, y: 0, width: 4, height: 2 }, 255);
    void fillSelection(
      h.s,
      { contents: 'foreground' },
      { foreground: '#0000ff', background: '#ffffff' },
    );
    expect(duplicate(h.s, ['a'])).toBeNull();
    await h.s.settled();
    await h.s.settled();
    expect(h.s.photo.layers).toHaveLength(2);
    const [a, b] = h.s.photo.layers as PixelLayer[];
    expect(Object.keys(b!.pixels.tiles)).toHaveLength(1);
    expect(b!.pixels).toEqual(a!.pixels);
  });

  it('says why when the photo fills up while a copy waits for a stroke being saved', async () => {
    const many = Array.from({ length: PHOTO_MAX_LAYERS - 1 }, (_, i) => pixelLayer(`l${i}`));
    const h = harness(photoOf(2, 1, many), {});
    const saving = vi.spyOn(h.s, 'saving', 'get').mockReturnValue(true);
    const say = vi.fn();
    expect(duplicate(h.s, ['l0'], say)).toBeNull();
    saving.mockReturnValue(false);
    expect(newLayer(h.s)).toBeNull();
    await vi.waitFor(() => expect(say).toHaveBeenCalledWith(layersFull(h.s.photo)));
    expect(h.s.photo.layers).toHaveLength(PHOTO_MAX_LAYERS);
  });

  it('says a full photo is full when a stroke is still being saved', () => {
    const many = Array.from({ length: PHOTO_MAX_LAYERS }, (_, i) => pixelLayer(`l${i}`));
    const h = harness(photoOf(2, 1, many), {});
    vi.spyOn(h.s, 'saving', 'get').mockReturnValue(true);
    expect(duplicate(h.s, ['l0'])).toBe(layersFull(h.s.photo));
  });

  it('merges down by the upper layer’s opacity, keeping the lower layer', async () => {
    const h = harness(photoOf(2, 1, [pixelLayer('low'), pixelLayer('up', { opacity: 0.5 })]), {
      low: solid(2, 1, [0, 0, 0, 255]),
      up: solid(1, 1, [255, 255, 255, 255]),
    });
    h.s.active = 'up';
    expect(await mergeDown(h.s)).toBeNull();
    await h.s.settled();
    expect(h.s.photo.layers.map((l) => l.id)).toEqual(['low']);
    const [r] = pixel(h, 0, 0);
    expect(r).toBeGreaterThan(120);
    expect(r).toBeLessThan(135);
    expect(pixel(h, 1, 0)).toEqual([0, 0, 0, 255]);
    expect(await mergeDown(h.s)).toMatch(/pixel layer under/);
  });

  it('merges down with the upper layer’s effects whole and the lower layer’s drawn once', async () => {
    const stroke = (colour: string) => ({
      stroke: { colour, size: 2, position: 'outside' as const },
    });
    const h = harness(
      photoOf(20, 20, [
        pixelLayer('low', { offset: { x: 2, y: 2 }, effects: stroke('#00ff00') }),
        pixelLayer('up', { offset: { x: 12, y: 12 }, effects: stroke('#0000ff') }),
      ]),
      { low: solid(3, 3, [255, 0, 0, 255]), up: solid(3, 3, [255, 255, 0, 255]) },
    );
    h.s.active = 'up';
    expect(await mergeDown(h.s)).toBeNull();
    await h.s.settled();
    const low = h.s.raster('low');
    // The upper's stroke is in the pixels, past its own edge; the lower's is not, and still a setting.
    expect(low.sample(14, 11, 2)).toBe(255);
    expect(low.sample(14, 11, 3)).toBe(255);
    expect(low.sample(4 - 2, 5 + 1 - 2, 3)).toBe(0);
    expect(h.s.photo.layers[0]).toMatchObject({ effects: stroke('#00ff00') });
  });

  it('merges two layers clipped to the same one without cutting the upper to the lower', async () => {
    const h = harness(
      photoOf(4, 1, [
        pixelLayer('base'),
        pixelLayer('low', { clip: true }),
        pixelLayer('up', { clip: true, offset: { x: 2, y: 0 } }),
      ]),
      {
        base: solid(4, 1, [255, 255, 255, 255]),
        low: solid(1, 1, [255, 0, 0, 255]),
        up: solid(1, 1, [0, 0, 255, 255]),
      },
    );
    h.s.active = 'up';
    expect(await mergeDown(h.s)).toBeNull();
    await h.s.settled();
    expect(pixel(h, 0, 0)).toEqual([255, 0, 0, 255]);
    expect(pixel(h, 2, 0)).toEqual([0, 0, 255, 255]);
  });

  it('refuses a second merge while one is compositing', async () => {
    const h = harness(photoOf(4, 4, [pixelLayer('a'), pixelLayer('b'), pixelLayer('c')]), {
      a: solid(4, 4, [255, 0, 0, 255]),
      b: solid(4, 4, [0, 255, 0, 128]),
      c: solid(4, 4, [0, 0, 255, 128]),
    });
    h.s.choose('c', 'layer');
    const first = mergeDown(h.s);
    expect(await mergeDown(h.s)).toBe(STILL_MERGING);
    expect(await mergeVisible(h.s)).toBe(STILL_MERGING);
    expect(await first).toBeNull();
    await h.s.settled();
    expect(h.s.photo.layers).toHaveLength(2);
    expect(await mergeDown(h.s)).toBeNull();
  });

  it('merges the visible layers and flattens, discarding hidden ones', async () => {
    const h = harness(
      photoOf(1, 1, [pixelLayer('a'), pixelLayer('b'), pixelLayer('hidden', { visible: false })]),
      { a: solid(1, 1, [10, 0, 0, 255]), b: solid(1, 1, [0, 0, 0, 0]) },
    );
    expect(flattenDiscards(h.s.photo)).toBe(true);
    expect(await mergeVisible(h.s)).toBeNull();
    await h.s.settled();
    expect(h.s.photo.layers.map((l) => l.name)).toEqual(['a', 'hidden']);
    await flatten(h.s);
    await h.s.settled();
    expect(h.s.photo.layers.map((l) => l.name)).toEqual(['Background']);
    expect(pixel(h, 0, 0)).toEqual([10, 0, 0, 255]);
  });

  it('keeps a hidden layer inside a merged group, out of the group, and puts the merge at its place', async () => {
    const h = harness(
      photoOf(1, 1, [
        pixelLayer('under', { visible: false }),
        pixelLayer('h', { parent: 'g', visible: false }),
        pixelLayer('c', { parent: 'g' }),
        { id: 'g', name: 'g', layerKind: 'group' },
        pixelLayer('top'),
      ]),
      { c: solid(1, 1, [10, 0, 0, 255]), top: solid(1, 1, [0, 0, 0, 0]) },
    );
    expect(await mergeVisible(h.s)).toBeNull();
    await h.s.settled();
    const layers = h.s.photo.layers;
    expect(layers.map((l) => l.name)).toEqual(['under', 'h', 'c']);
    expect(layers[1]!.parent).toBeUndefined();
    expect('parent' in layers[1]!).toBe(false);
  });

  it('refuses Layer Via Cut on a locked or hidden layer, leaving its pixels', () => {
    const locked = harness(photoOf(2, 1, [pixelLayer('a', { locks: { all: true } })]), {
      a: solid(2, 1, [7, 7, 7, 255]),
    });
    expect(layerVia(locked.s, true, '#0000ff')).toMatch(/locked/);
    expect(locked.s.raster('a').sample(0, 0, 3)).toBe(255);
    expect(locked.s.photo.layers).toHaveLength(1);
    const hidden = harness(photoOf(2, 1, [pixelLayer('a', { visible: false })]), {
      a: solid(2, 1, [7, 7, 7, 255]),
    });
    expect(layerVia(hidden.s, true, '#0000ff')).toMatch(/hidden/);
    // Copy changes nothing on the layer, so a locked one may still be copied from.
    expect(layerVia(locked.s, false, '#0000ff')).toBeNull();
  });

  it('copies and cuts the selection into a new layer', async () => {
    const h = halves();
    h.s.selection = createMask({ x: 0, y: 0, width: 2, height: 2 }, 255);
    expect(layerVia(h.s, true, '#0000ff')).toBeNull();
    await h.s.settled();
    expect(h.s.photo.layers).toHaveLength(2);
    const made = h.s.photo.layers[1] as PixelLayer;
    expect(h.s.raster(made.id).sample(1, 1, 0)).toBe(255);
    // Cut: the source's selected pixels are transparent.
    expect(h.s.raster('a').sample(0, 0, 3)).toBe(0);
    expect(h.s.raster('a').sample(3, 0, 3)).toBe(255);
  });

  it('places a picture centred, scaled down to fit', async () => {
    const h = halves();
    const id = placePicture(h.s, solid(8, 2, [1, 2, 3, 255]), 'Picture');
    await h.s.settled();
    const l = h.s.layer(id) as PixelLayer;
    expect(l.name).toBe('Picture 1');
    expect(h.s.raster(id).contentBounds()).toMatchObject({ width: 4, height: 1 });
    expect(l.offset).toEqual({ x: 0, y: 1 });
  });

  it('adds adjustment layers, clips and rasterizes', async () => {
    const h = halves();
    const id = newAdjustmentLayer(h.s, 'invert', true);
    expect(h.s.layer(id)).toMatchObject({ layerKind: 'adjustment', clip: true });
    expect(pixel(h, 0, 0)).toEqual([0, 255, 255, 255]);
    toggleClip(h.s, id);
    expect(h.s.layer(id)?.clip).toBeUndefined();
    expect(rasterize(h.s, id)).toMatch(/text or fill/);
    const fill = {
      id: 'f',
      name: 'Fill',
      layerKind: 'fill' as const,
      fill: { kind: 'solid' as const, colour: '#336699' },
    };
    h.s.commitStack({ ...h.s.photo, layers: [...h.s.photo.layers, fill] }, 'Fill');
    expect(rasterize(h.s, 'f')).toBeNull();
    await h.s.settled();
    expect(h.s.layer('f')?.layerKind).toBe('pixel');
    expect(pixel(h, 3, 1)).toEqual([0x33, 0x66, 0x99, 255]);
  });
});

describe('what an operation may not change', () => {
  const locked = (locks: LayerLocks) =>
    harness(photoOf(2, 2, [pixelLayer('a', { locks }), pixelLayer('b')]), {
      a: solid(2, 2, [255, 0, 0, 255]),
      b: solid(2, 2, [0, 255, 0, 255]),
    });

  it('leaves the pixels of a locked layer alone', async () => {
    for (const locks of [{ pixels: true }, { all: true }] as LayerLocks[]) {
      const h = locked(locks);
      h.s.choose('b');
      expect(await mergeDown(h.s)).toBe('a is locked.');
      h.s.commitStack(
        setLayer(h.s.photo, 'a', {
          mask: { pixels: { tiles: {} } },
          effects: { stroke: { colour: '#000000', size: 1, position: 'inside' } },
        }),
        'Set',
      );
      expect(applyMask(h.s, 'a')).toBe('a is locked.');
      expect(rasterizeEffects(h.s, 'a')).toBe('a is locked.');
      expect(h.s.photo.layers).toHaveLength(2);
    }
  });

  it('refuses to merge a hidden layer down, which would drop it', async () => {
    const h = locked({});
    h.s.commitStack(setLayer(h.s.photo, 'b', { visible: false }), 'Hide');
    h.s.choose('b');
    expect(await mergeDown(h.s)).toBe('b is hidden. Show it to merge it.');
    expect(h.s.photo.layers.map((l) => l.id)).toEqual(['a', 'b']);
  });

  it('adds no layer past the cap: a stored photo is read without its bottom ones', () => {
    const many = Array.from({ length: PHOTO_MAX_LAYERS }, (_, i) => pixelLayer(`l${i}`));
    const h = harness(photoOf(2, 2, many), { l0: solid(2, 2, [255, 0, 0, 255]) });
    const full = 'A photo holds up to 100 layers.';
    expect(newLayer(h.s)).toBe(full);
    expect(newGroup(h.s, ['l0'])).toBe(full);
    expect(duplicate(h.s, ['l0'])).toBe(full);
    h.s.choose('l0');
    expect(layerVia(h.s, false, '#0000ff')).toBe(full);
    expect(layersFull(h.s.photo)).toBe(full);
    expect(h.commits).toHaveLength(0);
    // A group's copy counts what it holds.
    deleteLayers(h.s, ['l5']);
    expect(duplicate(h.s, ['l0'])).toBeNull();
    expect(h.s.photo.layers).toHaveLength(100);
  });
});

describe('masks', () => {
  it('adds a mask from the selection, inverts, disables, applies and deletes it', async () => {
    const h = halves();
    h.s.selection = createMask({ x: 0, y: 0, width: 2, height: 2 }, 255);
    expect(addMask(h.s, 'a', 'selection')).toBeNull();
    await h.s.settled();
    expect(pixel(h, 3, 0)[3]).toBe(0);
    expect(pixel(h, 0, 0)[3]).toBe(255);
    invertMask(h.s, 'a');
    await h.s.settled();
    expect(pixel(h, 0, 0)[3]).toBe(0);
    toggleMask(h.s, 'a');
    expect(pixel(h, 0, 0)[3]).toBe(255);
    toggleMask(h.s, 'a');
    expect(applyMask(h.s, 'a')).toBeNull();
    await h.s.settled();
    expect(h.s.layer('a')?.mask).toBeUndefined();
    expect(h.s.raster('a').sample(0, 0, 3)).toBe(0);
    expect(h.s.raster('a').sample(3, 0, 3)).toBe(255);
    expect(addMask(h.s, 'a', 'hide')).toBeNull();
    await h.s.settled();
    expect(pixel(h, 3, 0)[3]).toBe(0);
    deleteMask(h.s, 'a');
    expect(pixel(h, 3, 0)[3]).toBe(255);
  });

  it('selects a layer’s pixels', () => {
    const h = harness(photoOf(3, 1), {
      a: (() => {
        const r = solid(3, 1, [0, 0, 0, 0]);
        r.data.set([1, 1, 1, 200], 4);
        return r;
      })(),
    });
    expect(selectPixels(h.s, 'a')).toBeNull();
    // Exactly the pixels there are.
    expect(h.s.selection).toMatchObject({ x: 1, y: 0, width: 1, height: 1 });
    expect([...h.s.selection!.data]).toEqual([200]);
  });
});

describe('fill, delete and the Select menu', () => {
  it('fills the selection and deletes its pixels', async () => {
    const h = halves();
    selectAll(h.s);
    modifySelection(h.s, 'contract', 1);
    expect(h.s.selection).toBeNull();
    reselect(h.s);
    expect(h.s.selection?.width).toBe(4);
    deselect(h.s);
    h.s.selection = createMask({ x: 0, y: 0, width: 1, height: 1 }, 255);
    expect(
      fillSelection(h.s, { contents: 'white' }, { foreground: '#000000', background: '#ffffff' }),
    ).toBeNull();
    await h.s.settled();
    expect(pixel(h, 0, 0)).toEqual([255, 255, 255, 255]);
    expect(pixel(h, 1, 0)).toEqual([255, 0, 0, 255]);
    inverse(h.s);
    expect(clearSelection(h.s, '#ffffff')).toBeNull();
    await h.s.settled();
    expect(pixel(h, 1, 0)[3]).toBe(0);
    expect(pixel(h, 0, 0)).toEqual([255, 255, 255, 255]);
    deselect(h.s);
    expect(clearSelection(h.s, '#ffffff')).toMatch(/selection first/);
  });

  it('refuses a sixth group in a group, and a drop that would make one, moving nothing', () => {
    const h = harness(photoOf(2, 2, [pixelLayer('a'), pixelLayer('b')]), {
      a: solid(2, 2, [255, 0, 0, 255]),
      b: solid(2, 2, [255, 0, 0, 255]),
    });
    for (let i = 0; i < 5; i++) expect(newGroup(h.s, ['a'])).toBeNull();
    const deep = 'Groups nest up to 5 deep.';
    const was = h.s.photo;
    expect(newGroup(h.s, ['a'])).toBe(deep);
    const inner = h.s.layer('a')!.parent!;
    expect(newGroup(h.s, ['b'])).toBeNull();
    const other = h.s.active!;
    expect(dropLayer(h.s, other, inner, 'into')).toBe(deep);
    expect(h.s.layer('a')).toEqual(was.layers.find((l) => l.id === 'a'));
    expect(dropLayer(h.s, 'b', inner, 'into')).toBeNull();
    expect(h.s.layer('b')!.parent).toBe(inner);
    expect(lastCommit(h)?.label).toBe('Move Layer');
  });
});
