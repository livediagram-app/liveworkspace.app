import { describe, expect, it } from 'vitest';
import type { ArrowElement, Element, ShapeElement } from '@liveplanner/project';
import { layerThumbnailMarkup } from './useLayerThumbnails';

const shape = (id: string, x: number, fillColor?: string): ShapeElement => ({
  id,
  type: 'shape',
  shape: 'square',
  x,
  y: 0,
  width: 100,
  height: 80,
  ...(fillColor ? { fillColor } : {}),
});

const arrow: ArrowElement = {
  id: 'arr',
  type: 'arrow',
  from: { kind: 'pinned', elementId: 'a', anchor: 'e' },
  to: { kind: 'pinned', elementId: 'c', anchor: 'w' },
};

// docs/specs/006-project/layers.md: within a layer, array order decides stacking, arrows included.
describe('layerThumbnailMarkup', () => {
  it("keeps an arrow sent behind a box behind it in the layer's preview", () => {
    const elements: Element[] = [
      shape('a', 0),
      shape('c', 300),
      arrow,
      shape('cover', 150, '#ff0000'),
    ];
    const { thumbMarkup } = layerThumbnailMarkup(elements, [], {});
    const markup = [...thumbMarkup.values()].join('');
    const arrowAt = markup.indexOf('<path');
    expect(arrowAt).toBeGreaterThan(-1);
    expect(markup.indexOf('#ff0000')).toBeGreaterThan(arrowAt);
  });
});
