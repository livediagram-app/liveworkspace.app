import { describe, expect, it } from 'vitest';
import {
  layerBands,
  DEFAULT_LAYER_ID,
  DEFAULT_LAYER_NAME,
  resolveLayerId,
  tabLayers,
  visibleLayerElements,
  type Element,
  type Layer,
  type ShapeElement,
} from './index';

const box = (id: string, overrides: Partial<ShapeElement> = {}): ShapeElement => ({
  id,
  type: 'shape',
  shape: 'square',
  x: 0,
  y: 0,
  width: 100,
  height: 100,
  ...overrides,
});

const ids = (els: Element[]) => els.map((e) => e.id);

const L = (id: string, overrides: Partial<Layer> = {}): Layer => ({ id, name: id, ...overrides });

describe('tabLayers / resolveLayerId', () => {
  it('normalises an absent array to the single implicit default layer', () => {
    expect(tabLayers(undefined)).toEqual([{ id: DEFAULT_LAYER_ID, name: DEFAULT_LAYER_NAME }]);
    expect(tabLayers([])).toEqual([{ id: DEFAULT_LAYER_ID, name: DEFAULT_LAYER_NAME }]);
  });

  it('resolves membership: own id, then the default layer, then the bottom', () => {
    const ls = [L(DEFAULT_LAYER_ID), L('a')];
    expect(resolveLayerId('a', ls)).toBe('a');
    expect(resolveLayerId(undefined, ls)).toBe(DEFAULT_LAYER_ID);
    expect(resolveLayerId('ghost', ls)).toBe(DEFAULT_LAYER_ID);
    const noDefault = [L('x'), L('y')];
    expect(resolveLayerId(undefined, noDefault)).toBe('x');
  });
});

describe('visibility', () => {
  const ls = [L(DEFAULT_LAYER_ID, { locked: true }), L('top', { visible: false })];
  const els = [box('a'), box('b', { layerId: 'top' }), box('c', { layerId: 'ghost' })];

  it('visibleLayerElements filters hidden bands in array order', () => {
    expect(ids(visibleLayerElements(els, ls))).toEqual(['a', 'c']);
    // Nothing hidden -> same reference back.
    expect(visibleLayerElements(els, [L('x')])).toBe(els);
  });
});

describe('layerBands', () => {
  // docs/specs/008-canvas/canvas-and-palette.md "A closed shape can hold things too".
  it('paints a container shape behind what it holds, the larger backdrop first', () => {
    const els = [
      box('item'),
      box('panel', { width: 200, height: 200, container: true }),
      box('frame', { shape: 'frame', width: 400, height: 400 }),
    ];
    expect(ids(layerBands(els, [L(DEFAULT_LAYER_ID)])[0]!.elements)).toEqual([
      'frame',
      'panel',
      'item',
    ]);
  });

  it('layerBands groups the paint order per layer', () => {
    const ls = [L(DEFAULT_LAYER_ID), L('top', { opacity: 0.5 })];
    const els = [box('t1', { layerId: 'top' }), box('base')];
    const bands = layerBands(els, ls);
    expect(bands.map((b) => b.layer.id)).toEqual([DEFAULT_LAYER_ID, 'top']);
    expect(ids(bands[1]!.elements)).toEqual(['t1']);
  });
});
