// @vitest-environment jsdom
// Style (docs/specs/004-interface-design/site-editor.md "Style", docs/specs/030-site/theme-studio.md): livedocuments'
// Style popover over the site, its home the parts as cards over the presets' carousel with Shuffle in its heading, each
// part opened in place with the header's back button. It passes presses through, closing on one outside it but not on
// the bottom-right cluster or a toast. An Editor's alone.
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { THEME_PRESETS, type Site, type SiteTheme } from '@livesites/design/site';
import { blankSite, buildSection } from '@livesites/templates/site';
import { resetSiteEditorForTests, setSiteEditor, siteEditorState } from '../site-editor-store';

const held: { site: Site | null; canEdit: boolean; phone: boolean } = {
  site: null,
  canEdit: true,
  phone: false,
};
const shuffle = vi.fn(() => setSiteEditor({ stylePicks: 7 }));
// Applies as the real hook commits (useShuffle.ts applyLook), so the tiles see the site change under them.
const apply = vi.fn(
  (theme: SiteTheme, _lead: string, opts: { layouts?: Record<string, string> | null } = {}) => {
    held.site = applyLook(held.site!, theme, opts.layouts ?? null);
  },
);
const tracked = vi.fn<(...a: unknown[]) => void>();

vi.mock('../useSite', () => ({
  useSite: () => ({
    site: held.site,
    canEdit: held.canEdit,
    commit: (fn: (s: Site) => Site) => {
      held.site = fn(held.site!);
    },
  }),
}));
vi.mock('../useShuffle', async (orig) => ({
  ...(await orig<object>()),
  useShuffle: () => shuffle,
  useApplyTheme: () => apply,
}));
vi.mock('../SiteFrame', () => ({ loadSiteFonts: vi.fn() }));
vi.mock('./PresetPreview', () => ({
  // What a tile draws: its theme and its sections' layouts.
  PresetPreview: ({ cut, theme }: { cut: { site: Site }; theme: SiteTheme }) => (
    <span
      data-preview=""
      data-look={JSON.stringify(theme)}
      data-layouts={cut.site.sections.map((s) => s.variant).join(',')}
    />
  ),
  previewSite: (s: Site) => ({ site: s, pageId: s.pages[0]!.id }),
}));
vi.mock('@/lib/telemetry', () => ({ track: (...a: unknown[]) => tracked(...a) }));
vi.mock('@/components/primitives/HelpArticleLink', () => ({
  HelpArticleLink: () => <a href="#help">Help</a>,
}));
vi.mock('@liveworkspace/workbench/hooks/ui/useIsMobileViewport', () => ({
  useIsMobileViewport: () => held.phone,
}));

const { SiteStyle, STYLE_KEEPS_OPEN_ON } = await import('./SiteStyle');
const { applyLook } = await import('../useShuffle');

beforeEach(() => {
  resetSiteEditorForTests();
  vi.clearAllMocks();
  held.site = blankSite('Shop');
  held.canEdit = true;
  held.phone = false;
  setSiteEditor({ panel: 'style' });
});
afterEach(cleanup);

const popover = () => screen.getByRole('dialog', { name: 'Style' });
const presets = () => [...document.querySelectorAll('[data-style-preset]')];

describe('Style', () => {
  it('is an Editor’s alone', () => {
    held.canEdit = false;
    render(<SiteStyle />);
    expect(screen.queryByRole('dialog')).toBeNull();
    cleanup();
    held.canEdit = true;
    held.site = null;
    render(<SiteStyle />);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('is a popover over the site, catching nothing behind it', () => {
    render(<SiteStyle />);
    expect(popover().getAttribute('aria-modal')).toBeNull();
    expect(popover().parentElement!.className).toContain('pointer-events-none');
    expect(screen.getByRole('heading', { name: 'Style' })).toBeTruthy();
  });

  it('applies a preset by its name with the toast, and rings the one in use', () => {
    render(<SiteStyle />);
    const region = within(screen.getByRole('region', { name: 'Presets' }));
    expect(presets()).toHaveLength(THEME_PRESETS.length);
    const first = THEME_PRESETS[0]!;
    fireEvent.click(region.getByRole('button', { name: new RegExp(`^${first.label}:`) }));
    expect(apply).toHaveBeenCalledWith(expect.any(Object), `${first.label} theme`, {
      layouts: null,
    });
    expect(tracked).toHaveBeenCalledWith('Theme', 'Changed', 'SitePreset');
  });

  it('shuffles from the Presets heading into Shuffled Looks, and goes back to the presets', () => {
    const { rerender } = render(<SiteStyle />);
    fireEvent.click(screen.getByRole('button', { name: 'Shuffle' }));
    expect(shuffle).toHaveBeenCalled();
    rerender(<SiteStyle />);
    const region = within(screen.getByRole('region', { name: 'Shuffled Looks' }));
    const tile = region.getAllByRole('button', { pressed: false })[0]!;
    fireEvent.click(tile);
    expect(apply).toHaveBeenCalledWith(expect.any(Object), 'New look', {
      layouts: expect.any(Object),
    });
    expect(tracked).toHaveBeenCalledWith('Theme', 'Changed', 'SiteShuffle');
    fireEvent.click(screen.getByRole('button', { name: 'Back to Presets' }));
    expect(siteEditorState().stylePicks).toBeNull();
  });

  it('keeps every tile’s name to one line, a preset or a shuffled look, so Shuffle never moves the tiles', () => {
    const names = () =>
      presets().map((b) => b.querySelector<HTMLElement>('[data-style-preset-name]'));
    const oneLine = (els: (HTMLElement | null)[]) =>
      els.every(
        (el) => !!el && el.className.includes('truncate') && !el.className.includes('line-clamp'),
      );
    const { rerender } = render(<SiteStyle />);
    expect(oneLine(names())).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Shuffle' }));
    rerender(<SiteStyle />);
    expect(screen.getByRole('region', { name: 'Shuffled Looks' })).toBeTruthy();
    expect(oneLine(names())).toBe(true);
  });

  it('applies exactly the shuffled tile pressed, ringing it, and leaves every tile as it was', () => {
    const site = held.site!;
    const home = site.pages[0]!.id;
    held.site = {
      ...site,
      sections: [...site.sections, { ...buildSection('hero.centred'), pageId: home }],
    };
    const { rerender } = render(<SiteStyle />);
    fireEvent.click(screen.getByRole('button', { name: 'Shuffle' }));
    rerender(<SiteStyle />);
    const drawn = () =>
      [...document.querySelectorAll('[data-style-preset] [data-preview]')].map((el) => ({
        look: el.getAttribute('data-look'),
        layouts: el.getAttribute('data-layouts'),
      }));
    const rolled = drawn();
    expect(rolled.length).toBeGreaterThan(3);
    for (const at of [2, 0, 4, 2]) {
      fireEvent.click(presets()[at]!);
      rerender(<SiteStyle />);
      // The site is what the tile drew: its theme and its sections' layouts.
      expect(JSON.stringify(held.site.theme)).toBe(rolled[at]!.look);
      expect(held.site.sections.map((s) => s.variant).join(',')).toBe(rolled[at]!.layouts);
      // The tiles stay put, and the one in use is ringed.
      expect(drawn()).toEqual(rolled);
      expect(presets().map((el) => el.getAttribute('aria-pressed'))).toEqual(
        rolled.map((_, i) => String(i === at)),
      );
    }
    // A chip pressed now keeps its part from the next Shuffle on: the looks in view stay.
    act(() => setSiteEditor({ keep: { type: true, layout: true } }));
    rerender(<SiteStyle />);
    expect(drawn()).toEqual(rolled);
  });

  it('offers Remix beside Shuffle on a phone alone', () => {
    render(<SiteStyle />);
    expect(screen.queryByRole('button', { name: 'Remix' })).toBeNull();
    cleanup();
    held.phone = true;
    render(<SiteStyle />);
    fireEvent.click(screen.getByRole('button', { name: 'Remix' }));
    expect(siteEditorState().panel).toBe('remix');
  });

  it('says each part’s value on its card', () => {
    render(<SiteStyle />);
    for (const title of [
      'Type',
      'Colours',
      'Dark Mode for Visitors',
      'Shape and Motion',
      'Page Transitions',
    ])
      expect(document.querySelector(`[data-fine-tune="${title}"]`)).not.toBeNull();
    expect(screen.getByRole('button', { name: /^Colours: Accent #/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Shape and Motion: \w+ corners, / })).toBeTruthy();
  });

  it('closes from its close, and on a press outside it but not inside, on the cluster or on a toast', () => {
    document.body.insertAdjacentHTML(
      'beforeend',
      '<div data-zoom-cluster><button id="undo">Undo</button></div><div data-toast-stack><button id="t">Undo</button></div><div><div id="frame"></div></div>',
    );
    render(<SiteStyle />);
    expect(STYLE_KEEPS_OPEN_ON).toContain('[data-zoom-cluster]');
    fireEvent.pointerDown(document.querySelector('[data-fine-tune="Type"]')!);
    fireEvent.pointerDown(document.getElementById('undo')!);
    fireEvent.pointerDown(document.getElementById('t')!);
    expect(siteEditorState().panel).toBe('style');
    fireEvent.pointerDown(document.getElementById('frame')!);
    expect(siteEditorState().panel).toBeNull();
    setSiteEditor({ panel: 'style' });
    fireEvent.click(screen.getByRole('button', { name: /^Close/ }));
    expect(siteEditorState().panel).toBeNull();
    for (const id of ['undo', 't', 'frame']) document.getElementById(id)!.parentElement!.remove();
  });

  it('takes the focus as it opens, and gives it to the Style button as it closes, whatever opened it', () => {
    document.body.insertAdjacentHTML(
      'beforeend',
      '<button id="style" data-tour-id="canvas-theme">Style</button><input id="search" />',
    );
    const button = document.getElementById('style')!;
    // Opened from a field that has gone by the time it closes, as the search's has.
    const search = document.getElementById('search')!;
    search.focus();
    const { unmount } = render(<SiteStyle />);
    expect(popover().contains(document.activeElement)).toBe(true);
    search.remove();
    unmount();
    expect(document.activeElement).toBe(button);
    // Never from somewhere the person has since gone.
    const again = render(<SiteStyle />);
    const other = document.createElement('input');
    document.body.append(other);
    other.focus();
    again.unmount();
    expect(document.activeElement).toBe(other);
    button.remove();
    other.remove();
  });

  it.each([
    ['Type', 'type', 'Type'],
    ['Colours', 'colours', 'Colours'],
    ['Dark Mode for Visitors', 'dark', 'Dark Mode for Visitors'],
    ['Shape and Motion', 'shape', 'Shape and Motion'],
    ['Page Transitions', 'transition', 'Page Transitions'],
  ] as const)('opens %s in place with the header’s back to Style', (card, view, title) => {
    const { rerender } = render(<SiteStyle />);
    fireEvent.click(document.querySelector(`[data-fine-tune="${card}"]`)!);
    expect(siteEditorState().styleView).toBe(view);
    expect(tracked).toHaveBeenCalledWith('UI', 'Opened', expect.stringContaining('SiteStyle'));
    rerender(<SiteStyle />);
    expect(screen.getByRole('heading', { name: title })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Shuffle' })).toBeNull();
    // Every control of the part changes the theme without breaking it.
    const before = JSON.stringify(held.site!.theme);
    for (const el of [...within(popover()).getAllByRole('button')]) {
      if (/^(Back to Style|Close|Help)/.test(el.getAttribute('aria-label') ?? el.textContent ?? ''))
        continue;
      act(() => void fireEvent.click(el));
      rerender(<SiteStyle />);
    }
    for (const el of screen.queryAllByRole('combobox')) {
      const options = [...(el as HTMLSelectElement).options];
      const other = options.find((o) => o.value !== (el as HTMLSelectElement).value);
      if (other) fireEvent.change(el, { target: { value: other.value } });
      rerender(<SiteStyle />);
    }
    expect(JSON.stringify(held.site!.theme)).not.toBe(before);
    if (siteEditorState().panel !== 'style') return;
    fireEvent.click(screen.getByRole('button', { name: 'Back to Style' }));
    expect(siteEditorState().styleView).toBeNull();
  });
});
