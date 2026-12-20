// @vitest-environment jsdom
// The site editor's pure parts (docs/specs/004-interface-design/site-editor.md).
import { beforeEach, describe, expect, it } from 'vitest';
import { blankSite, buildSection } from '@livesite/templates/site';
import { insertSection } from '@livesite/design/site';
import { resetSiteEditorForTests, setSiteEditor, siteEditorState } from './site-editor-store';
import { framesShown, rowWidth } from './SiteCanvas';
import { themeToastText } from './useShuffle';
import { renderEditorPage } from './site-render-cache';
import { propWord } from './SiteDesignPanel';

describe('the site editor store', () => {
  beforeEach(() => resetSiteEditorForTests());
  it('keeps Layout while shuffling by default and remembers the chips', () => {
    expect(siteEditorState().keep.layout).toBe(true);
    setSiteEditor({ keep: { type: true, colours: false, shape: false, layout: false } });
    expect(JSON.parse(localStorage.getItem('livesite:shuffle-keep')!)).toMatchObject({
      type: true,
      layout: false,
    });
  });
  it('changes nothing for an equal patch', () => {
    const before = siteEditorState();
    setSiteEditor({ breakpoint: 'desktop' });
    expect(siteEditorState()).toBe(before);
  });
});

describe('the canvas layout', () => {
  it('draws Desktop, Tablet and Phone, or one frame on a phone', () => {
    expect(framesShown(true, false, 'desktop')).toEqual(['desktop', 'tablet', 'phone']);
    expect(framesShown(false, false, 'desktop')).toEqual(['desktop', 'phone']);
    expect(framesShown(true, true, 'tablet')).toEqual(['tablet']);
    expect(rowWidth(['desktop', 'tablet', 'phone'])).toBe(1280 + 834 + 402 + 240);
  });
});

describe('the theme toast', () => {
  it('counts pages and the sections between header and footer', () => {
    const site = blankSite('Test');
    const one = insertSection(site, site.pages[0]!.id, buildSection('hero.split'));
    expect(themeToastText(one, 'Brutal theme')).toBe('Brutal theme on 1 page and 1 section');
  });
});

describe('the editor render cache', () => {
  it('renders a section once and again only when it changes', () => {
    const site = insertSection(blankSite('Test'), 'x', buildSection('hero.split'));
    const pageId = site.pages[0]!.id;
    const withHero = insertSection(site, pageId, buildSection('cta.band'));
    const a = renderEditorPage(withHero, pageId);
    const b = renderEditorPage(
      { ...withHero, theme: { ...withHero.theme, shape: 'round' } },
      pageId,
    );
    expect(b.sections[1]).toBe(a.sections[1]);
    expect(b.open).not.toBe(a.open);
  });
});

describe('override words', () => {
  it('names a setting in plain words', () => {
    expect(propWord('textStyle')).toBe('size');
    expect(propWord('phoneLayout')).toBe('phone layout');
  });
});
