import { describe, expect, it } from 'vitest';
import { pagesTabLanded } from './pages-landing';

describe('when Pages mode lands on a tab', () => {
  const tab = { site: false, loaded: false, hydrated: true, warmPainted: false };

  it('lands once the tab has loaded, or as the warm open paints it before the load', () => {
    expect(pagesTabLanded(tab)).toBe(false);
    expect(pagesTabLanded({ ...tab, loaded: true })).toBe(true);
    expect(pagesTabLanded({ ...tab, hydrated: false, warmPainted: true })).toBe(true);
    // The warm paint counts only before the load: after it, the tab's own load decides.
    expect(pagesTabLanded({ ...tab, warmPainted: true })).toBe(false);
  });

  // site-editor.md "Opening a site moves nothing".
  it('never lands on a site tab, which the site’s own Fit frames', () => {
    expect(pagesTabLanded({ ...tab, site: true, loaded: true })).toBe(false);
    expect(pagesTabLanded({ site: true, loaded: false, hydrated: false, warmPainted: true })).toBe(
      false,
    );
  });
});
