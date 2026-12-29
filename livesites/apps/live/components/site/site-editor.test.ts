// @vitest-environment jsdom
// The site editor's pure parts (docs/specs/004-interface-design/site-editor.md).
import { beforeEach, describe, expect, it } from 'vitest';
import { blankSite, buildSection } from '@livesites/templates/site';
import { insertSection } from '@livesites/design/site';
import { resetSiteEditorForTests, setSiteEditor, siteEditorState } from './site-editor-store';
import {
  openingFrame,
  readFrame,
  setFrame,
  switchFrame,
  writeFrame,
  frameSiteKey,
} from './site-frame';
import {
  DEFAULT_FRAME,
  DEVICES,
  breakpointOfWidth,
  clampCustom,
  devicesIn,
  frameBreakpoint,
  frameSize,
  parseFrame,
} from './devices';
import { BREAKPOINT_WIDTHS } from '@livesites/design/site';
import { escapeStep, frameForKey } from './site-keys';
import { themeToastText } from './useShuffle';
import { renderEditorPage } from './site-render-cache';
import { partName, propWord, selectionName } from './SiteDesignPanel';

describe('the site editor store', () => {
  beforeEach(() => resetSiteEditorForTests());
  it('keeps nothing while shuffling by default and remembers the chips', () => {
    expect(siteEditorState().keep.layout).toBe(false);
    setSiteEditor({ keep: { type: true, colours: false, shape: false, layout: false } });
    expect(JSON.parse(localStorage.getItem('livesites:shuffle-keep-2')!)).toMatchObject({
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
  it('shows one device at a time, Desktop first, and remembers it per site', () => {
    expect(siteEditorState().breakpoint).toBe('desktop');
    switchFrame('tablet');
    expect(siteEditorState().breakpoint).toBe('tablet');
    expect(siteEditorState().frame.device).toBe('ipad-pro-11');
    expect(readFrame('site-1')?.device).toBe('ipad-pro-11');
    expect(readFrame('site-2')).toBeNull();
    writeFrame('site-2', { ...DEFAULT_FRAME, device: 'pixel-10', landscape: true });
    expect(readFrame('site-2')).toMatchObject({ device: 'pixel-10', landscape: true });
  });
  it('edits the breakpoint the device falls in, and a key leaves a device already in its breakpoint', () => {
    setFrame({ ...DEFAULT_FRAME, device: 'galaxy-s25' });
    expect(siteEditorState().breakpoint).toBe('phone');
    switchFrame('phone');
    expect(siteEditorState().frame.device).toBe('galaxy-s25');
    // Turned, a phone 874 wide is Tablet's.
    setFrame({ ...siteEditorState().frame, device: 'iphone-17', landscape: true });
    expect(siteEditorState().breakpoint).toBe('tablet');
    expect(frameSize(siteEditorState().frame)).toEqual({ width: 874, height: 402 });
    // A monitor does not turn.
    expect(frameSize({ ...DEFAULT_FRAME, landscape: true })).toEqual({ width: 1440, height: 900 });
  });
  it('opens a phone on iPhone 17 unless it remembers a phone', () => {
    writeFrame('site-1', { ...DEFAULT_FRAME, device: 'widescreen' });
    expect(openingFrame('site-1', false).device).toBe('widescreen');
    expect(openingFrame('site-1', true).device).toBe('iphone-17');
    writeFrame('site-1', { ...DEFAULT_FRAME, device: 'iphone-se' });
    expect(openingFrame('site-1', true).device).toBe('iphone-se');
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

describe('the devices', () => {
  it('reads widths as the container queries do', () => {
    expect([
      breakpointOfWidth(1024),
      breakpointOfWidth(1023),
      breakpointOfWidth(640),
      breakpointOfWidth(639),
    ]).toEqual(['desktop', 'tablet', 'tablet', 'phone']);
  });
  it('keeps the three defaults at the breakpoints own widths', () => {
    for (const bp of ['desktop', 'tablet', 'phone'] as const) {
      const f = parseFrame(bp)!;
      expect(frameSize(f).width).toBe(BREAKPOINT_WIDTHS[bp]);
      expect(frameBreakpoint(f)).toBe(bp);
    }
  });
  it('bands every device once, widest first, and offers the iPhone Duo folded and open', () => {
    const banded = (['desktop', 'tablet', 'phone'] as const).flatMap((bp) => devicesIn(bp, false));
    expect(banded).toHaveLength(DEVICES.length);
    for (const bp of ['desktop', 'tablet', 'phone'] as const) {
      const widths = devicesIn(bp, false).map((d) => d.width);
      expect(widths).toEqual([...widths].sort((a, b) => b - a));
    }
    expect(devicesIn('tablet', false).map((d) => d.id)).toContain('iphone-duo-open');
    expect(devicesIn('phone', false).map((d) => d.id)).toContain('iphone-duo-folded');
    expect(new Set(DEVICES.map((d) => d.id)).size).toBe(DEVICES.length);
  });
  it('keeps a custom size in bounds and reads a stored frame defensively', () => {
    expect(clampCustom({ width: 10, height: 99999 })).toEqual({ width: 320, height: 4000 });
    expect(parseFrame('{"device":"nope"}')).toBeNull();
    expect(parseFrame('not json')).toBeNull();
    expect(parseFrame(null)).toBeNull();
    expect(parseFrame('{"device":"custom","custom":{"width":5000,"height":700}}')).toMatchObject({
      device: 'custom',
      custom: { width: 3840, height: 700 },
    });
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
    expect(localStorage.getItem('livesites:pages-sidebar')).toBe('rail');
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

describe('the Design panel’s title', () => {
  it('names an item’s parts for what the items are, never the library’s generic Item', () => {
    expect(partName('Item Text', 'quote')).toBe('Quote Text');
    expect(partName('Item', 'plan')).toBe('Plan');
    expect(partName('Item Title', 'feature')).toBe('Feature Title');
    expect(partName('Heading', 'plan')).toBe('Heading');
    expect(partName('Items', undefined)).toBe('Items');
    expect(partName('Itemised', 'plan')).toBe('Itemised');
  });

  it('names an item itself by what the items are: a plan’s feature line, a hero’s paragraph', () => {
    const noun = (n: string): [string, string] => [n, `${n}s`];
    expect(selectionName('Item Point', { whole: true, noun: noun('feature') })).toBe('Feature');
    expect(selectionName('Body', { whole: true, noun: noun('paragraph') })).toBe('Paragraph');
    expect(selectionName('Item Text', { whole: false, noun: noun('quote') })).toBe('Quote Text');
    expect(selectionName('Heading', null)).toBe('Heading');
  });
});

describe('override words', () => {
  it('names a setting in plain words', () => {
    expect(propWord('textStyle')).toBe('size');
    expect(propWord('phoneLayout')).toBe('phone layout');
  });
});
