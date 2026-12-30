import { describe, expect, it } from 'vitest';
import { isPresenceOpKind, parseDragPreviewPatches, parseDragPreviewRide } from './index';

// docs/specs/008-canvas/drag-preview.md "Live movement for collaborators": a dragger's preview travels
// as presence. @liveworkspace/element-model tests what it carries; here, what this product keeps.

describe('drag-preview on the wire', () => {
  it('is presence: unordered, never logged or replayed', () => {
    expect(isPresenceOpKind('drag-preview')).toBe(true);
  });

  it('keeps the entity field an arrow end joins', () => {
    const from = { kind: 'pinned', elementId: 'a', anchor: 'e', field: 2 };
    expect(parseDragPreviewPatches([{ id: 'ab', from }])).toEqual([{ id: 'ab', from }]);
    expect(parseDragPreviewPatches([{ id: 'ab', from: { ...from, field: 'x' } }])).toEqual([
      { id: 'ab', from: { kind: 'pinned', elementId: 'a', anchor: 'e' } },
    ]);
  });

  it('reads a ride’s own patches the same way', () => {
    expect(
      parseDragPreviewRide({
        dx: 4,
        dy: -2,
        ids: ['a'],
        patches: [{ id: 'ab', from: { kind: 'pinned', elementId: 'a', anchor: 'e', field: 2 } }],
      }),
    ).toEqual({
      dx: 4,
      dy: -2,
      ids: ['a'],
      patches: [{ id: 'ab', from: { kind: 'pinned', elementId: 'a', anchor: 'e', field: 2 } }],
    });
  });
});
