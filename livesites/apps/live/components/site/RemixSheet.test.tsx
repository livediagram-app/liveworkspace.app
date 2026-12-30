// @vitest-environment jsdom
// Remix the Look (docs/specs/030-site/theme-studio.md "Shuffle and Remix"): moving between six takes, keeping the one in
// view as one change, and drawing six more.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Site, SiteTheme } from '@livesites/design/site';
import { blankSite } from '@livesites/templates/site';
import { resetSiteEditorForTests, setSiteEditor, siteEditorState } from './site-editor-store';

const ctx: { site: Site | null } = { site: null };
const apply = vi.fn<(theme: SiteTheme, words: string) => void>();
vi.mock('./useSite', () => ({ useSite: () => ctx }));
vi.mock('./useShuffle', async (orig) => ({
  ...(await orig<object>()),
  useApplyTheme: () => apply,
}));
vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));

const { RemixSheet } = await import('./RemixSheet');

const takes = () => screen.getAllByRole('group', { name: /, \d of 6$/, hidden: true });
const current = () => takes().findIndex((t) => t.getAttribute('aria-current') === 'true');
const button = (name: RegExp) => screen.getByRole('button', { name });

beforeEach(() => {
  resetSiteEditorForTests();
  vi.clearAllMocks();
  ctx.site = blankSite('Shop');
  Element.prototype.scrollTo = vi.fn() as never;
});
afterEach(cleanup);

describe('Remix the Look', () => {
  it('moves between six takes with its arrows and the keyboard, stopping at each end', () => {
    render(<RemixSheet />);
    expect(takes()).toHaveLength(6);
    expect(current()).toBe(0);
    expect(button(/Previous Take/).hasAttribute('disabled')).toBe(true);
    fireEvent.click(button(/Next Take/));
    expect(current()).toBe(1);
    const carousel = screen.getByRole('region', { name: 'Takes' });
    fireEvent.keyDown(carousel, { key: 'ArrowLeft' });
    fireEvent.keyDown(carousel, { key: 'ArrowLeft' });
    expect(current()).toBe(0);
    for (let i = 0; i < 8; i++) fireEvent.keyDown(carousel, { key: 'ArrowRight' });
    expect(current()).toBe(5);
    expect(button(/Next Take/).hasAttribute('disabled')).toBe(true);
  });

  it('follows a swipe, and keeps the take in view as one change', () => {
    render(<RemixSheet />);
    const carousel = screen.getByRole('region', { name: 'Takes' });
    Object.defineProperty(carousel, 'scrollLeft', { value: 2 * 252, configurable: true });
    fireEvent.scroll(carousel);
    expect(current()).toBe(2);
    const name = takes()[2]!
      .getAttribute('aria-label')!
      .replace(/, 3 of 6$/, '');
    fireEvent.click(button(new RegExp(`^Keep\\s*${name}$`)));
    expect(apply).toHaveBeenCalledTimes(1);
    expect(apply.mock.calls[0]![0]).not.toEqual(ctx.site!.theme);
    expect(apply.mock.calls[0]![0].palette).toBeTruthy();
  });

  it('draws six more from the first on Shuffle', () => {
    let n = 0;
    const random = vi.spyOn(Math, 'random').mockImplementation(() => (n = (n + 0.37) % 1));
    render(<RemixSheet />);
    fireEvent.click(button(/Next Take/));
    const before = takes();
    fireEvent.click(button(/^Shuffle$/));
    expect(current()).toBe(0);
    expect(takes()).toHaveLength(6);
    expect(before.some((t) => t.isConnected)).toBe(false);
    random.mockRestore();
  });

  it('opens Style, closes, and is empty without a site', () => {
    setSiteEditor({ panel: 'remix' });
    const view = render(<RemixSheet />);
    fireEvent.click(button(/Open Style/));
    expect(siteEditorState().panel).toBe('style');
    fireEvent.click(button(/Close/));
    expect(siteEditorState().panel).toBeNull();
    view.unmount();
    ctx.site = null;
    expect(render(<RemixSheet />).container.firstChild).toBeNull();
  });
});
