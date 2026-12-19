import { describe, expect, it } from 'vitest';

import { ICON_MODES, ICON_SHAPE_DROP_PX } from './icon-mode';

// livediagram/docs/specs/004-interface-design/iconography.md "Acts as a shape".
describe('icon mode', () => {
  it('is an icon or a shape, a dropped Shape landing 160 square', () => {
    expect(ICON_MODES).toEqual(['icon', 'shape']);
    expect(ICON_SHAPE_DROP_PX).toBe(160);
  });
});
