// @vitest-environment jsdom
// The site editor's pure parts (docs/specs/004-interface-design/site-editor.md).
import { beforeEach, describe, expect, it } from 'vitest';
import { blankSite, buildSection } from '@livesite/templates/site';
import { insertSection } from '@livesite/design/site';
import { resetSiteEditorForTests, setSiteEditor, siteEditorState } from './site-editor-store';
import { readFrame, switchFrame, writeFrame, frameSiteKey } from './site-frame';
import { escapeStep, frameForKey } from './site-keys';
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

describe('the one frame', () => {
  beforeEach(() => {
    resetSiteEditorForTests();
    localStorage.clear();
    frameSiteKey.current = 'site-1';
  });
  it('shows one breakpoint at a time, Desktop first, and remembers the switch per site', () => {
    expect(siteEditorState().breakpoint).toBe('desktop');
    switchFrame('tablet');
    expect(siteEditorState().breakpoint).toBe('tablet');
    expect(readFrame('site-1')).toBe('tablet');
    expect(readFrame('site-2')).toBeNull();
    writeFrame('site-2', 'phone');
    expect(readFrame('site-2')).toBe('phone');
  });
  it('stops typing and closes the section menu on a switch', () => {
    setSiteEditor({ editing: { sectionId: 's', nodeId: 'n' } });
    switchFrame('phone');
    expect(siteEditorState().editing).toBeNull();
  });
  it('reads 1, 2 and 3 as Desktop, Tablet and Phone, never with a modifier', () => {
    const key = (k: string, mods = {}) =>
      frameForKey({
        key: k,
        metaKey: false,
        ctrlKey: false,
        altKey: false,
        shiftKey: false,
        ...mods,
      });
    expect([key('1'), key('2'), key('3'), key('4')]).toEqual(['desktop', 'tablet', 'phone', null]);
    expect(key('1', { metaKey: true })).toBeNull();
  });
});

describe('the pages sidebar and Style', () => {
  beforeEach(() => {
    resetSiteEditorForTests();
    localStorage.clear();
  });
  it('lets the window decide the rail until the person chooses, then remembers it', () => {
    expect(siteEditorState().pagesCollapsed).toBeNull();
    setSiteEditor({ pagesCollapsed: true });
    expect(localStorage.getItem('livesite:pages-sidebar')).toBe('rail');
  });
  it('steps Escape out of a Fine Tune part, then out of Style, before the selection', () => {
    const base = { connectFor: null, compare: null, selection: { sectionId: 's' } };
    expect(escapeStep({ ...base, panel: 'style', styleView: 'type' })).toEqual({ styleView: null });
    expect(escapeStep({ ...base, panel: 'style', styleView: null })).toEqual({ panel: null });
    expect(escapeStep({ ...base, panel: null })).toEqual({ selection: null });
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
