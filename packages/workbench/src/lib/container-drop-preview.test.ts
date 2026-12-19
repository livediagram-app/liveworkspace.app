// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { Element } from '@liveworkspace/element-model/element';
import {
  containerDropTargetOf,
  paletteDropTargetOf,
  setContainerDropTarget,
  useContainerDropTarget,
} from './container-drop-preview';

// Each canvas editor's docs/specs/008-canvas/drag-preview.md "Dropping into a container" (livediagram, livedesign,
// livedocuments): every container kind lights by the one containment rule, from a canvas drag and a palette drag
// alike, only where the drop would land inside.
const box = (
  id: string,
  kind: string,
  x: number,
  w: number,
  over: Record<string, unknown> = {},
  y = 0,
): Element => ({ id, type: 'shape', shape: kind, x, y, width: w, height: w, ...over });
const startOf = (els: Element[]) =>
  new Map(
    els.map(
      (e) =>
        [
          e.id,
          {
            x: (e as { x: number }).x,
            y: (e as { y: number }).y,
            width: (e as { width: number }).width,
            height: (e as { height: number }).height,
          },
        ] as const,
    ),
  );

// A 20px card far off to the right, dragged by (tx, ty) so its centre lands at (cx, cy).
const card = box('card', 'square', 5000, 20);
const toCentre = (cx: number, cy: number) => [cx - 5010, cy - 10] as const;

describe('containerDropTargetOf: each container kind', () => {
  const kinds: [string, Element][] = [
    ['a frame', box('k', 'frame', 0, 400)],
    ['a lane', box('k', 'lane', 0, 400)],
    ['a boundary', box('k', 'boundary', 0, 400)],
    ['a stack', box('k', 'stack', 0, 400)],
    ['a container shape', box('k', 'square', 0, 400, { container: true })],
    [
      'an icon in Shape mode',
      box('k', 'icon', 0, 400, {
        container: true,
        iconId: 'folder',
        iconMode: 'shape',
      }),
    ],
  ];
  it.each(kinds)('lights %s when the moved centre is inside it', (_name, container) => {
    const els = [container, card];
    expect(containerDropTargetOf(els, startOf([card]), 'card', ...toCentre(200, 200))).toBe('k');
  });

  it.each(kinds)('lights %s for a palette footprint landing inside it', (_name, container) => {
    const els = [container];
    const footprint = { kind: 'square' as const, x: 200, y: 200, width: 100, height: 100 };
    expect(paletteDropTargetOf(els, footprint)).toBe('k');
  });

  it('lights nothing for a plain shape, which holds nothing', () => {
    const els = [box('plain', 'square', 0, 400), card];
    expect(containerDropTargetOf(els, startOf([card]), 'card', ...toCentre(200, 200))).toBeNull();
    expect(
      paletteDropTargetOf(els, { kind: 'square', x: 200, y: 200, width: 20, height: 20 }),
    ).toBeNull();
  });
});

describe('containerDropTargetOf: only where the drop would land inside', () => {
  const frame = box('frame', 'frame', 0, 1000);
  const boundary = box('boundary', 'boundary', 100, 600, {}, 100);
  const stack = box('stack', 'stack', 200, 200, {}, 200);

  it('lights the innermost container only', () => {
    const els = [frame, boundary, stack, card];
    const start = startOf([card]);
    expect(containerDropTargetOf(els, start, 'card', ...toCentre(300, 300))).toBe('stack');
    expect(containerDropTargetOf(els, start, 'card', ...toCentre(600, 600))).toBe('boundary');
    expect(containerDropTargetOf(els, start, 'card', ...toCentre(900, 900))).toBe('frame');
    expect(containerDropTargetOf(els, start, 'card', ...toCentre(3000, 3000))).toBeNull();
  });

  it('never lights a container moving with the drag, nor one no larger than what moves', () => {
    const els = [frame, boundary, card];
    // The boundary moves with the card: the frame behind holds it.
    expect(
      containerDropTargetOf(els, startOf([boundary, card]), 'card', ...toCentre(300, 300)),
    ).toBe('frame');
    // The frame itself dragged: it holds nothing of its own, and the boundary is smaller than it.
    expect(containerDropTargetOf(els, startOf([frame]), 'frame', 0, 0)).toBeNull();
  });

  it('lets a stack hold a card of its own size, as the stack rule does', () => {
    const big = box('big', 'square', 5000, 200);
    const els = [stack, big];
    expect(containerDropTargetOf(els, startOf([big]), 'big', -4800, 200)).toBe('stack');
  });

  it('lights nothing for a mind node that keeps its parent', () => {
    const root = box('root', 'mind-node', 3000, 100);
    const child = box('child', 'mind-node', 5000, 20, { mindParentId: 'root' });
    const loose = box('loose', 'mind-node', 5000, 20, { mindParentId: 'gone' });
    const els = [frame, root, child, loose];
    const start = startOf([child, loose]);
    expect(containerDropTargetOf(els, start, 'child', ...toCentre(500, 500))).toBeNull();
    expect(containerDropTargetOf(els, start, 'loose', ...toCentre(500, 500))).toBe('frame');
  });

  it('lights nothing for an icon that folds into the container as its inline icon', () => {
    const icon = box('icon', 'icon', 5000, 20, { iconId: 'star' });
    const tech = box('tech', 'icon', 5000, 20, { iconId: 'aws-s3' });
    const square = box('sq', 'square', 0, 400, { container: true });
    const start = startOf([icon, tech]);
    // A frame takes no inline icon: the icon lands inside it.
    expect(containerDropTargetOf([frame, icon, tech], start, 'icon', ...toCentre(500, 500))).toBe(
      'frame',
    );
    // A container shape takes one: the release folds the icon in, so nothing lights.
    expect(
      containerDropTargetOf([square, icon, tech], start, 'icon', ...toCentre(200, 200)),
    ).toBeNull();
    // A tech mark never folds into a shape: it lands inside.
    expect(containerDropTargetOf([square, icon, tech], start, 'tech', ...toCentre(200, 200))).toBe(
      'sq',
    );
  });

  it('settles a tie as the board will: the equal container before the element', () => {
    const a = box('a', 'frame', 0, 400);
    const b = box('b', 'frame', 0, 400);
    expect(
      containerDropTargetOf([a, card, b], startOf([card]), 'card', ...toCentre(200, 200)),
    ).toBe('a');
    expect(
      containerDropTargetOf([a, b, card], startOf([card]), 'card', ...toCentre(200, 200)),
    ).toBe('b');
    // A palette drop lands after everything, so the later of the two holds it.
    expect(
      paletteDropTargetOf([a, b], { kind: 'square', x: 200, y: 200, width: 20, height: 20 }),
    ).toBe('b');
  });

  it('lights nothing for an unknown element or on a board without a container', () => {
    expect(containerDropTargetOf([frame, card], startOf([card]), 'nope', 0, 0)).toBeNull();
    const plain = [box('sq', 'square', 0, 400), card];
    expect(containerDropTargetOf(plain, startOf([card]), 'card', ...toCentre(200, 200))).toBeNull();
  });

  it('lights nothing for a dragged id the board no longer has', () => {
    const gone = box('gone', 'square', 5000, 20);
    expect(containerDropTargetOf([frame, card], startOf([gone]), 'gone', 0, 0)).toBeNull();
  });

  it('places a repeated id at its first index, as the board does', () => {
    const a = box('a', 'frame', 0, 400);
    const b = box('b', 'frame', 0, 400);
    // The card stands before b at its first place, so a, the equal container before it, holds it.
    expect(
      containerDropTargetOf([a, card, b, card], startOf([card]), 'card', ...toCentre(200, 200)),
    ).toBe('a');
  });

  it('never mixes up a canvas drag and a palette drag over the same board', () => {
    const els = [frame, card];
    // A drag of the frame first: the frame is moving, so nothing lights.
    expect(containerDropTargetOf(els, startOf([frame]), 'frame', 0, 0)).toBeNull();
    // A palette drag over the same array next: the frame stands still and lights.
    expect(
      paletteDropTargetOf(els, { kind: 'square', x: 500, y: 500, width: 20, height: 20 }),
    ).toBe('frame');
  });
});

describe('the drop target store', () => {
  it('publishes and clears the target', () => {
    const { result } = renderHook(() => useContainerDropTarget());
    expect(result.current).toBeNull();
    act(() => setContainerDropTarget('folder'));
    expect(result.current).toBe('folder');
    act(() => setContainerDropTarget(null));
    expect(result.current).toBeNull();
  });

  it('tells no one when the target is set to what it already is', () => {
    let renders = 0;
    renderHook(() => {
      renders += 1;
      return useContainerDropTarget();
    });
    act(() => setContainerDropTarget('folder'));
    const after = renders;
    act(() => setContainerDropTarget('folder'));
    expect(renders).toBe(after);
    act(() => setContainerDropTarget(null));
  });

  it('reads no target while rendered on the server', () => {
    setContainerDropTarget('folder');
    const Probe = () => createElement('i', null, useContainerDropTarget() ?? 'none');
    expect(renderToString(createElement(Probe))).toBe('<i>none</i>');
    setContainerDropTarget(null);
  });
});
