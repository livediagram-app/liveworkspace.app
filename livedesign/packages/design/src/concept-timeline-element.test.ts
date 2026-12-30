import { describe, expect, it } from 'vitest';
import { normaliseElement } from './element-normalise';
import { createShape, type ShapeElement } from './index';

// docs/specs/009-elements/concept-graphics.md "Timeline"
describe('the Timeline element', () => {
  it('opens a rail saved before as milestones: its labels their names, an unnamed one numbered', () => {
    const old = {
      ...createShape('square', 0, 0),
      shape: 'timeline-rail',
      railCount: 4,
      railLabels: ['2023', ' ', '2025'],
    };
    const now = normaliseElement(old) as ShapeElement & Record<string, unknown>;
    expect(now.conceptRows).toEqual([
      { label: '2023' },
      { label: 'Milestone 2' },
      { label: '2025' },
      { label: 'Milestone 4' },
    ]);
    expect('railCount' in now).toBe(false);
    expect('railLabels' in now).toBe(false);
  });

  it('keeps a migrated rail within the Timeline’s range', () => {
    const many = { ...createShape('square', 0, 0), shape: 'timeline-rail', railCount: 12 };
    const few = { ...createShape('square', 0, 0), shape: 'timeline-rail', railCount: 1 };
    expect((normaliseElement(many) as ShapeElement).conceptRows).toHaveLength(8);
    expect((normaliseElement(few) as ShapeElement).conceptRows).toHaveLength(2);
    // Never counted: three, as it was made.
    const bare = { ...createShape('square', 0, 0), shape: 'timeline-rail' };
    expect((normaliseElement(bare) as ShapeElement).conceptRows).toHaveLength(3);
  });
});
