// The right panel's content for each role (docs/specs/004-interface-design/site-editor.md "Right panel"): an Editor's
// alone, one thing at a time; a Participant and a Viewer never have it, so the Share card always stands alone.
import { describe, expect, it } from 'vitest';
import { rightPanelContent } from './right-panel';
import { siteTabOf } from './useOneSiteTab';

const sel = { sectionId: 's1' };

describe('rightPanelContent', () => {
  it("shows an Editor's Design while something is selected, else nothing", () => {
    expect(rightPanelContent({ panel: null, selection: null }, true)).toBeNull();
    expect(rightPanelContent({ panel: null, selection: sel }, true)).toBe('design');
  });
  it('puts Connect Content in its place while open', () => {
    expect(rightPanelContent({ panel: 'connect', selection: sel }, true)).toBe('connect');
  });
  it('never holds Style, a popover of its own: Design stays beside it', () => {
    expect(rightPanelContent({ panel: 'style', selection: sel }, true)).toBe('design');
    expect(rightPanelContent({ panel: 'style', selection: null }, true)).toBeNull();
  });
  it('is never open for a Participant or a Viewer', () => {
    for (const panel of [null, 'style', 'connect'] as const)
      expect(rightPanelContent({ panel, selection: sel }, false)).toBeNull();
  });
});

describe('one site, one tab', () => {
  it('opens an item on its first site tab, else its first', () => {
    expect(siteTabOf([{ id: 'a' }, { id: 'b', site: {} }, { id: 'c', site: {} }])?.id).toBe('b');
    expect(siteTabOf([{ id: 'a' }, { id: 'b' }])?.id).toBe('a');
    expect(siteTabOf([])).toBeUndefined();
  });
});
