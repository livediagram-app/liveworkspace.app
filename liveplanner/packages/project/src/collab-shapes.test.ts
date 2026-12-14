import { describe, expect, it } from 'vitest';
import {
  hasOwnFace,
  opensInlineLabelEditor,
  supportsMarkers,
  supportsTextAlign,
} from './collab-shapes';

// The face predicates (docs/specs/009-elements/shape-markers.md, docs/specs/009-elements/retired-kinds.md "What
// Plan keeps"): the session tools and the comment and action panels draw their own face.
describe('the collaboration face predicates', () => {
  it('names the kinds that draw their own face', () => {
    for (const kind of ['session-button', 'picker', 'comment-pin', 'action-card'] as const)
      expect(hasOwnFace(kind), kind).toBe(true);
    expect(hasOwnFace('square')).toBe(false);
  });

  it('gates markers and alignment off for kinds with their own face and for self-drawing kinds', () => {
    for (const kind of ['picker', 'pie-chart'] as const) {
      expect(supportsMarkers(kind), kind).toBe(false);
      expect(supportsTextAlign(kind), kind).toBe(false);
    }
    expect(supportsMarkers('square')).toBe(true);
    expect(supportsTextAlign('square')).toBe(true);
  });

  it('opens the inline label editor on anything but a self-drawing kind', () => {
    expect(opensInlineLabelEditor('square')).toBe(true);
    expect(opensInlineLabelEditor('picker')).toBe(true);
    expect(opensInlineLabelEditor('bar-chart')).toBe(false);
  });
});
