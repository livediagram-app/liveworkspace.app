import { describe, expect, it } from 'vitest';
import {
  UNTITLED_SITE_NAME,
  isUntitledSiteName,
  untitledNameForTemplate,
} from '@livesites/templates';

// A new site is "Untitled site" until someone names it; one copied in from livedesign, still unnamed there, carries
// "Untitled site" or the older "Untitled diagram" (docs/specs/006-site/site-structure.md), and counts as
// untitled too.
describe('untitled site names', () => {
  it('names a new blank site "Untitled site"', () => {
    expect(UNTITLED_SITE_NAME).toBe('Untitled site');
    expect(untitledNameForTemplate('blank')).toBe('Untitled site');
    expect(untitledNameForTemplate(null)).toBe('Untitled site');
  });

  it('treats the current and the livedesign defaults as untitled', () => {
    expect(isUntitledSiteName('Untitled site')).toBe(true);
    expect(isUntitledSiteName('Untitled site')).toBe(true);
    expect(isUntitledSiteName('Untitled diagram')).toBe(true);
    expect(isUntitledSiteName('Harbour Bakery')).toBe(false);
    expect(isUntitledSiteName('Untitled Portfolio')).toBe(false);
  });
});
