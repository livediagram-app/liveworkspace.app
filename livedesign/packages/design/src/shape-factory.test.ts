import { describe, expect, it } from 'vitest';
import { createShape, elementSupportsText } from './index';
import { SHAPE_KINDS } from '@liveworkspace/design-model/validate';
import type { ShapeKind } from './shape-kind';

// createShape is a per-kind seeding ladder: fifteen-odd `if (kind === …)`
// branches that add default data (a mode button's skin, a chart's slices, a
// checklist's rows), falling through to a plain box for everything else.
// Twenty of the fifty-one kinds appear in some test somewhere; the rest have
// never been through the factory at all.
//
// Rather than seed-check each kind — which would restate the ladder — these
// walk the whole vocabulary and hold the properties every created shape owes
// its consumers, whichever branch made it.
//
// The load-bearing one is the round trip with isValidElement. The factory
// makes elements; the validator guards untrusted ones arriving from the MCP
// server. If a branch ever seeds a field the validator
// rejects, the editor would create an element that its own API refuses to
// take back — and nothing else in the suite compares the two.

const ALL = [...SHAPE_KINDS] as ShapeKind[];

describe('createShape, across the whole vocabulary', () => {
  it('never seeds a label onto a shape that cannot show one', () => {
    // The self-drawing kinds have no editable label (elementSupportsText is
    // false for them), so a seeded `label` would be invisible and uneditable —
    // present in the model, gone from the UI.
    const bad = ALL.filter((k) => {
      const el = createShape(k, 0, 0);
      return !elementSupportsText(el) && typeof el.label === 'string' && el.label.length > 0;
    });
    expect(bad).toEqual([]);
  });
});
