import { describe, expect, it } from 'vitest';
import { DRAG_PREVIEW_MAX_ELEMENTS, parseDragPreviewPatches } from './drag-preview';

// Each product's docs/specs/008-canvas/drag-preview.md "Live movement for collaborators": a dragger's
// preview travels as presence, carrying only geometry, validated before anyone draws it.

describe('drag-preview on the wire', () => {
  it('keeps a box patch and an arrow patch, geometry only', () => {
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
      {
        id: 'ab',
        from: { kind: 'pinned', elementId: 'a', anchor: 'e' },
        to: { kind: 'free', x: 9, y: 9 },
        curveOffset: { dx: 0, dy: 12 },
      },
    ]);
  });

  it('keeps an arrow’s bends and label place, and its end on another arrow', () => {
    const patch = {
      id: 'ab',
      from: { kind: 'on-arrow', arrowId: 'cd', t: 0.5 },
      elbowOffset: { dx: 1, dy: 2 },
      curvePoints: [{ dx: 3, dy: 4 }],
      labelOffset: { t: 0.25, offset: 6 },
    };
    expect(parseDragPreviewPatches([patch])).toEqual([patch]);
    expect(parseDragPreviewPatches([{ id: 'ab', from: { kind: 'nowhere' } }])).toBeNull();
    expect(parseDragPreviewPatches([{ id: 'ab', curveOffset: { dx: 1 } }])).toBeNull();
    expect(parseDragPreviewPatches([{ id: 'ab', curvePoints: [{ dx: 1 }] }])).toBeNull();
    expect(parseDragPreviewPatches([{ id: 'ab', labelOffset: { t: 1 } }])).toBeNull();
  });

  it('keeps the entity field an arrow end joins only where asked to', () => {
    const from = { kind: 'pinned', elementId: 'a', anchor: 'e', field: 2 };
    expect(parseDragPreviewPatches([{ id: 'ab', from }], { entityFields: true })).toEqual([
      { id: 'ab', from },
    ]);
    expect(parseDragPreviewPatches([{ id: 'ab', from }])).toEqual([
      { id: 'ab', from: { kind: 'pinned', elementId: 'a', anchor: 'e' } },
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
});
