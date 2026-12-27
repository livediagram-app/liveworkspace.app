import { describe, expect, it } from 'vitest';
import { createShape, type Element, type Layer } from '@livediagram/document';
import { offShutLayers, onOwnLayers } from './shut-layers';

const on = (id: string, layerId?: string): Element => ({
  ...createShape('square', 0, 0),
  id,
  ...(layerId ? { layerId } : {}),
});

const layers: Layer[] = [
  { id: 'open', name: 'Layer 1' },
  { id: 'shut', name: 'Layer 2', locked: true },
];

describe('offShutLayers', () => {
  it('leaves copies alone on a tab with no shut layer', () => {
    const copies = [on('a', 'shut')];
    expect(offShutLayers(copies, undefined, 'with-copies')).toBe(copies);
    expect(offShutLayers(copies, [{ id: 'shut', name: 'Layer 1' }])).toBe(copies);
    expect(offShutLayers(copies, [{ id: 'shut', name: 'Layer 1' }], 'with-copies')).toEqual(copies);
  });

  it('a paste leaves a copy off a shut layer without one, for the commit to stamp', () => {
    const [a, b] = offShutLayers([on('a', 'shut'), on('b', 'open')], layers);
    expect(a!.layerId).toBeUndefined();
    expect(b!.layerId).toBe('open');
  });

  it("a duplicate moves it onto the rest of the copy's layer", () => {
    const out = offShutLayers([on('a', 'shut'), on('b', 'open')], layers, 'with-copies');
    expect(out.map((el) => el.layerId)).toEqual(['open', 'open']);
  });

  it('a duplicate with no copy on an open layer falls back to the active layer', () => {
    const [a] = offShutLayers([on('a', 'shut')], layers, 'with-copies');
    expect(a!.layerId).toBeUndefined();
  });

  it('a duplicate of an element that names no layer stays on the base layer', () => {
    const stack: Layer[] = [
      { id: 'base', name: 'Layer 1' },
      { id: 'top', name: 'Layer 2' },
    ];
    const [a] = offShutLayers([on('a')], stack, 'with-copies');
    expect(a!.layerId).toBe('base');
    // Off a shut base layer, with the copy it came with.
    const shutBase: Layer[] = [{ ...stack[0]!, visible: false }, stack[1]!];
    const out = offShutLayers([on('a'), on('b', 'top')], shutBase, 'with-copies');
    expect(out.map((el) => el.layerId)).toEqual(['top', 'top']);
  });
});

describe('onOwnLayers', () => {
  it('leaves elements alone on a tab with no layers of its own', () => {
    const els = [on('a'), on('b', 'gone')];
    expect(onOwnLayers(els, undefined)).toBe(els);
  });

  it('names the base layer on an element that names none, or one that is gone', () => {
    const own = onOwnLayers([on('a'), on('b', 'gone'), on('c', 'shut')], layers);
    expect(own.map((el) => el.layerId)).toEqual(['open', 'open', 'shut']);
  });
});
