import { describe, expect, it } from 'vitest';
import {
  DRAG_PREVIEW_MAX_ELEMENTS,
  isPresenceOpKind,
  parseDragPreviewPatches,
  parseDragPreviewRide,
} from './index';

// docs/specs/008-canvas/drag-preview.md "Live movement for collaborators": a dragger's preview travels
// as presence. @liveworkspace/element-model tests what it carries; here, what this product keeps.

describe('drag-preview on the wire', () => {
  it('is presence: unordered, never logged or replayed', () => {
    expect(isPresenceOpKind('drag-preview')).toBe(true);
  });

  it('keeps a box patch, geometry only, and drops an arrow’s ends and bends', () => {
    const patches = parseDragPreviewPatches([
      {
        id: 'a',
        x: 1,
        y: 2,
        width: 30,
        height: 40,
        rotation: 5,
        label: 'dropped',
        fillColor: '#f00',
      },
      {
        id: 'ab',
        from: { kind: 'pinned', elementId: 'a', anchor: 'e' },
        to: { kind: 'free', x: 9, y: 9 },
        curveOffset: { dx: 0, dy: 12 },
      },
    ]);
    expect(patches).toEqual([
      { id: 'a', x: 1, y: 2, width: 30, height: 40, rotation: 5 },
      // An arrow never moves since part 4 of the element engine: nothing of it is drawn live.
      { id: 'ab' },
    ]);
  });

  it('refuses what is not a list of patches, or too many of them', () => {
    expect(parseDragPreviewPatches('nope')).toBeNull();
    expect(parseDragPreviewPatches([{ x: 1 }])).toBeNull();
    expect(parseDragPreviewPatches([{ id: 'a', x: 'far' }])).toBeNull();
    expect(parseDragPreviewPatches([{ id: 'a', x: Number.NaN }])).toBeNull();
    const many = Array.from({ length: DRAG_PREVIEW_MAX_ELEMENTS + 1 }, (_, i) => ({
      id: `e${i}`,
      x: i,
    }));
    expect(parseDragPreviewPatches(many)).toBeNull();
  });

  it('reads a ride’s own patches the same way', () => {
    expect(
      parseDragPreviewRide({
        dx: 4,
        dy: -2,
        ids: ['a'],
        patches: [{ id: 'ab', to: { kind: 'free', x: 9, y: 9 } }],
      }),
    ).toEqual({
      dx: 4,
      dy: -2,
      ids: ['a'],
      patches: [{ id: 'ab' }],
    });
  });
});
