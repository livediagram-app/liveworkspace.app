// @vitest-environment jsdom
// Theme Studio's Type (docs/specs/030-site/theme-studio.md "Type"): the faces on offer, one no longer offered kept until
// another is picked, the heading sizes in words and px, and Poster Headings.
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { HEADING_FONTS, SCALE_MAX, type SiteTheme } from '@livesites/design/site';
import { blankSite } from '@livesites/templates/site';

const loadSiteFonts = vi.fn<(href: string) => void>();
vi.mock('../SiteFrame', () => ({ loadSiteFonts: (href: string) => loadSiteFonts(href) }));
vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));
const { TypeSection } = await import('./TypeSection');

const setTheme = vi.fn<(fn: (t: SiteTheme) => SiteTheme) => void>();
function draw(type: Partial<SiteTheme['type']> = {}, wide = true) {
  window.matchMedia = ((q: string) => ({
    matches: wide,
    media: q,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
  const blank = blankSite('Shop');
  const site = { ...blank, theme: { ...blank.theme, type: { ...blank.theme.type, ...type } } };
  render(<TypeSection site={site} setTheme={setTheme} />);
  return () => setTheme.mock.calls.at(-1)![0](site.theme).type;
}
const openFonts = async (name: RegExp) => {
  fireEvent.click(screen.getByRole('button', { name }));
  return screen.findByRole('dialog');
};

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('the faces', () => {
  it('lists every heading face on offer by its kind, and picks one', async () => {
    const next = draw({ heading: 'inter', headingWeight: 700 });
    const list = await openFonts(/^Heading ?Inter/);
    const faces = within(list).getAllByRole('button', { pressed: false });
    expect(faces).toHaveLength(HEADING_FONTS.length - 1);
    expect(within(list).queryByText('Syne')).toBeNull();
    // One weight of each face, no more.
    expect(loadSiteFonts.mock.calls[0]![0]).toContain('Red+Hat+Display:wght@700');
    fireEvent.click(within(list).getByRole('button', { name: 'Marcellus' }));
    expect(next()).toMatchObject({ heading: 'marcellus', headingWeight: 400 });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('keeps a face no longer offered, says so, and leaves it when pressed', async () => {
    draw({ heading: 'syne', headingWeight: 700 });
    const list = await openFonts(/Syne/);
    const syne = within(list).getByRole('button', { name: /No longer offered/ });
    expect(syne.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(syne);
    expect(setTheme).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('opens as a sheet with a Close on a phone, and picks a body face', async () => {
    const next = draw({ body: 'inter' }, false);
    const sheet = await openFonts(/^Body/);
    expect(within(sheet).getByRole('heading', { name: 'Body Font' })).toBeTruthy();
    // The one in use only closes.
    fireEvent.click(within(sheet).getByRole('button', { name: 'Inter' }));
    expect(setTheme).not.toHaveBeenCalled();
    const again = await openFonts(/^Body/);
    fireEvent.click(within(again).getByRole('button', { name: 'Figtree' }));
    expect(next().body).toBe('figtree');
  });
});

describe('the sizes', () => {
  it('rests a steeper scale at the most and follows the drag in px', () => {
    const next = draw({ scale: 1.6, baseSize: 20 });
    const slider = screen.getByRole<HTMLInputElement>('slider', { name: /Heading Sizes/ });
    expect(Number(slider.value)).toBe(SCALE_MAX);
    expect(screen.getByText('Biggest heading: 64 px on a desktop, 40 px on a phone.')).toBeTruthy();
    fireEvent.change(slider, { target: { value: '1.2' } });
    fireEvent.pointerUp(slider);
    expect(next().scale).toBe(1.2);
    fireEvent.change(screen.getByRole('slider', { name: /Body Size/ }), {
      target: { value: '18' },
    });
    fireEvent.pointerUp(screen.getByRole('slider', { name: /Body Size/ }));
    expect(next().baseSize).toBe(18);
  });

  it('turns Poster Headings and Capitals on, and sets the weight', () => {
    const next = draw({ heading: 'inter', headingWeight: 700 });
    fireEvent.click(screen.getByRole('switch', { name: /Poster Headings/ }));
    expect(next().posterHeadings).toBe(true);
    fireEvent.click(screen.getByRole('switch', { name: /Capitals/ }));
    expect(next().headingUpper).toBe(true);
    fireEvent.click(screen.getByText('600'));
    expect(next().headingWeight).toBe(600);
  });

  it('shows the four real sizes in the ladder', () => {
    draw({ scale: 1.25, baseSize: 17 });
    const rows = within(screen.getByRole('list', { name: 'Text Styles' })).getAllByRole('listitem');
    const px = rows.slice(0, 4).map((r) => parseInt(r.lastElementChild!.textContent));
    expect(px).toEqual([...px].sort((a, b) => b - a));
    expect(px[0]).toBeLessThanOrEqual(64);
  });
});
