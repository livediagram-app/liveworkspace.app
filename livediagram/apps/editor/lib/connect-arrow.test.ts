import { describe, expect, it } from 'vitest';
import type { Element, Layer, ShapeElement, ThemeDefinition } from '@livediagram/document';
import { buildConnectArrow, connectTapArrow, connectTapTarget } from './connect-arrow';

// Click-to-connect (docs/specs/008-canvas/canvas-and-palette.md "Adding an arrow"), as the Arrow tool's tap.

const box = (
  id: string,
  x: number,
  y: number,
  extra: Partial<ShapeElement> = {},
): ShapeElement => ({
  id,
  type: 'shape',
  shape: 'square',
  x,
  y,
  width: 100,
  height: 100,
  textSize: 'md',
  ...extra,
});
const source = box('src', 0, 0, { strokeColor: '#ff0000' });
const frame = box('frame', 200, 200, { shape: 'frame', width: 400, height: 400 });
const inFrame = box('inner', 300, 300);
const board: Element[] = [source, frame, inFrame];
const theme = { elementStroke: '#123456' } as unknown as ThemeDefinition;

describe('connectTapTarget', () => {
  it('takes the shape under the tap, over the frame that holds it', () => {
    expect(connectTapTarget({ x: 350, y: 350 }, source, board)?.id).toBe('inner');
  });

  it('takes the frame itself for a tap on its empty part, as a click always could', () => {
    expect(connectTapTarget({ x: 550, y: 550 }, source, board)?.id).toBe('frame');
  });

  it('is null on empty canvas and on the source', () => {
    expect(connectTapTarget({ x: 900, y: 50 }, source, board)).toBeNull();
    expect(connectTapTarget({ x: 50, y: 50 }, source, [source])).toBeNull();
  });
});

describe('buildConnectArrow', () => {
  it('joins the facing sides in the source stroke', () => {
    expect(buildConnectArrow(source, inFrame, theme, { ends: 'to' })).toMatchObject({
      from: { kind: 'pinned', elementId: 'src' },
      to: { kind: 'pinned', elementId: 'inner' },
      strokeColor: '#ff0000',
    });
    const plain = buildConnectArrow(box('p', 0, 0), inFrame, theme, { ends: 'both' });
    expect(plain.strokeColor).toBe('#123456');
    expect(plain.arrowEnds).toBe('both');
  });
});

describe('connectTapArrow', () => {
  const intent = { type: 'arrow', connectFrom: 'src' } as const;
  const at = { x: 350, y: 350 };

  it('is undefined for a drag, no source or a source that is gone', () => {
    expect(connectTapArrow(intent, { x: 0, y: 0 }, at, { elements: board, theme })).toBeUndefined();
    expect(connectTapArrow({ type: 'arrow' }, at, at, { elements: board, theme })).toBeUndefined();
    expect(connectTapArrow(intent, at, at, { elements: [inFrame], theme })).toBeUndefined();
  });

  it('never joins a shape on a hidden layer', () => {
    const hidden = { ...inFrame, layerId: 'l' };
    const layers: Layer[] = [{ id: 'l', name: 'Hidden', visible: false }];
    const tapped = connectTapArrow(intent, at, at, {
      elements: [source, hidden],
      layers,
      theme,
    });
    expect(tapped).toBeNull();
  });
});
