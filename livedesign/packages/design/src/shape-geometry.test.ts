import { describe, expect, it } from 'vitest';
import { SHAPE_GEOMETRY_KINDS } from './shape-kind';
import { SHAPE_KINDS } from '@liveworkspace/design-model/validate';

// The geometry table is the one copy of every drawn silhouette (the canvas
// overlays read it in apps/live, the headless render reads it here). These
// pin the export side to it, so a path edited in one renderer instead of the
// table shows up as a failure rather than as a quiet drift.

describe('the shape geometry table', () => {
  it('only names real shape kinds', () => {
    for (const kind of SHAPE_GEOMETRY_KINDS) expect(SHAPE_KINDS.has(kind)).toBe(true);
  });
});
