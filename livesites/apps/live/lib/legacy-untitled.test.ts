import { describe, expect, it } from 'vitest';
import {
  UNTITLED_DESIGN_NAME,
  isUntitledDesignName,
  untitledNameForTemplate,
} from '@livesites/templates';

// A new site is "Untitled site" until someone names it; one copied in from livedesign, still unnamed there, carries
// "Untitled design" or the older "Untitled diagram" (docs/specs/006-design/design-structure.md), and counts as
// untitled too.
describe('untitled site names', () => {
  it('names a new blank site "Untitled site"', () => {
    expect(UNTITLED_DESIGN_NAME).toBe('Untitled site');
    expect(untitledNameForTemplate('blank')).toBe('Untitled site');
    expect(untitledNameForTemplate(null)).toBe('Untitled site');
  });

  it('treats the current and the livedesign defaults as untitled', () => {
    expect(isUntitledDesignName('Untitled site')).toBe(true);
    expect(isUntitledDesignName('Untitled design')).toBe(true);
    expect(isUntitledDesignName('Untitled diagram')).toBe(true);
    expect(isUntitledDesignName('Harbour Bakery')).toBe(false);
    expect(isUntitledDesignName('Untitled Portfolio')).toBe(false);
  });
});
