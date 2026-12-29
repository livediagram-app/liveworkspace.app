// The background Design picker's gallery is its tile's own width (docs/specs/004-interface-design/site-editor.md), so
// it never stands past the panel's edge.
import { describe, expect, it } from 'vitest';
import { DESIGN_POPOVER_MAX, designPopoverWidth } from './DesignPicker';

describe('designPopoverWidth', () => {
  it('is the tile’s own width', () => {
    expect(designPopoverWidth(234.4)).toBe(234);
  });

  it('never grows past the gallery’s widest, nor shrinks under its narrowest', () => {
    expect(designPopoverWidth(900)).toBe(DESIGN_POPOVER_MAX);
    expect(designPopoverWidth(120)).toBe(200);
  });
});
