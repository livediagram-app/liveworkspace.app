// @vitest-environment jsdom
// docs/specs/011-theme/brand-kit.md "The Brand card": the kit the document offers leads Tab Style's home; Apply Brand
// Kit restyles the tab in one step (its logo placed first); worn, the card says so, with the Logo switch and Undo.
// "Pickers show the brand first": the Text panel's Brand Fonts card and the colour picker's Brand group.
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Page, Tab } from '@livedocuments/document';
import type { BrandKit } from '@liveworkspace/settings/brand-kit';
import type { OfferedKit } from '@/lib/brand-kit/offered-kits';
import { withBrandKitApplied } from '@/lib/brand-kit/apply-brand-kit';
import { TabStylePagesContext, type TabStylePages } from '../tab-style-pages';
import type { BrandDoor } from './brand-door';

const KIT: BrandKit = {
  name: 'Northwind',
  logos: { light: 'data:image/png;base64,AAAA', dark: null },
  colours: [
    { name: 'Navy', hex: '#1e3a5f', role: 'primary' },
    { name: 'Teal', hex: '#0e9f8e', role: 'accent' },
  ],
  fonts: { heading: 'space-grotesk', body: 'inter' },
  startBranded: false,
};
let kits: OfferedKit[] = [];
vi.mock('@/lib/brand-kit/offered-kits', () => ({ useOfferedKits: () => kits }));
vi.mock('@/lib/brand-kit/useDocumentBrandKit', () => ({
  useDocumentBrandKit: () => kits[0] ?? null,
}));

const { BrandCard, BrandFontsCard } = await import('./BrandCard');
const { ColourPicker } = await import('@/components/colour/ColourPicker');

const deck = {
  id: 't1',
  name: 'Deck',
  theme: 'brand',
  elements: [],
  pages: [{ id: 'p1', kind: 'slide', size: 'slide', orientation: 'landscape' }] as Page[],
} as unknown as Tab;

function door(tab: Tab, over: Partial<BrandDoor> = {}): BrandDoor {
  return {
    tab,
    teamId: 'team1',
    restyle: vi.fn(),
    undo: vi.fn(),
    placeLogo: vi.fn(async () => ({ imageId: 'img-1', width: 200, height: 100 })),
    ...over,
  };
}
const pages = (brand: BrandDoor) => ({ brand }) as unknown as TabStylePages;
const draw = (brand: BrandDoor, node = <BrandCard />) =>
  render(
    <TabStylePagesContext.Provider value={pages(brand)}>{node}</TabStylePagesContext.Provider>,
  );

beforeEach(() => {
  kits = [{ owner: 'team', kit: KIT, label: 'Northwind' }];
});
afterEach(cleanup);

describe('the Brand card', () => {
  it('shows nothing where the document offers no kit', () => {
    kits = [];
    draw(door(deck));
    expect(screen.queryByRole('region', { name: 'Brand' })).toBeNull();
  });

  it('offers the kit by name, whose it is and its faces, and applies it in one step with its logo', async () => {
    const d = door(deck);
    draw(d);
    expect(screen.getByText('Northwind')).toBeTruthy();
    expect(screen.getByText('Team kit · Space Grotesk over Inter')).toBeTruthy();
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Apply Brand Kit' })));
    expect(d.placeLogo).toHaveBeenCalledWith(KIT.logos.light);
    expect(d.restyle).toHaveBeenCalledTimes(1);
    const [restyle, type] = vi.mocked(d.restyle).mock.calls[0]!;
    expect(type).toBe('BrandKit');
    const styled = restyle(deck);
    expect(styled.theme).toBe('kit-1e3a5f-0e9f8e-ffffff-0f172a');
    expect(styled.elements.map((e) => e.id)).toEqual(['brand-logo-p1']);
  });

  it('says it is worn, with the Logo switch, and Undo while its apply is the last change', async () => {
    const d = door(deck);
    const view = draw(d);
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Apply Brand Kit' })));
    const worn = withBrandKitApplied(deck, KIT, {
      logo: { imageId: 'img-1', width: 200, height: 100 },
      appearance: 'light',
    });
    view.rerender(
      <TabStylePagesContext.Provider value={pages({ ...d, tab: worn })}>
        <BrandCard />
      </TabStylePagesContext.Provider>,
    );
    expect(await screen.findByText('Wearing Northwind')).toBeTruthy();
    expect(
      screen.getByText('Colours, Space Grotesk and Inter, logo on title slides.'),
    ).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Apply Brand Kit' })).toBeNull();
    fireEvent.click(screen.getByRole('switch', { name: 'Logo on Title Slides' }));
    expect(vi.mocked(d.restyle).mock.calls.at(-1)![1]).toBe('BrandLogo');
    expect(vi.mocked(d.restyle).mock.calls.at(-1)![0](worn).elements).toEqual([]);
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(d.undo).toHaveBeenCalledTimes(1);
  });

  it('switches between the team’s kit and the person’s own', () => {
    kits = [
      { owner: 'team', kit: KIT, label: 'Northwind' },
      { owner: 'you', kit: { ...KIT, name: 'Mine' }, label: 'Mine' },
    ];
    draw(door(deck));
    fireEvent.change(screen.getByRole('combobox', { name: 'Brand kit' }), {
      target: { value: 'you' },
    });
    expect(screen.getByText('Your kit · Space Grotesk over Inter')).toBeTruthy();
  });
});

describe('the pickers', () => {
  it('lead Text with Brand Fonts, setting both faces in one step', () => {
    const d = door(deck);
    draw(d, <BrandFontsCard />);
    const card = screen.getByRole('button', { name: /Brand Fonts/ });
    expect(card.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(card);
    expect(vi.mocked(d.restyle).mock.calls[0]![1]).toBe('BrandFonts');
    expect(vi.mocked(d.restyle).mock.calls[0]![0](deck).font).toBe('inter');
  });

  it('lead the colour picker with the Brand group, each swatch named with its role', async () => {
    const onPick = vi.fn();
    render(<ColourPicker label="Fill" value={null} onPick={onPick} theme={[]} />);
    expect(screen.getByText('Brand · Northwind')).toBeTruthy();
    fireEvent.click(await screen.findByRole('button', { name: 'Teal, Accent' }));
    expect(onPick).toHaveBeenCalledWith('#0e9f8e');
  });
});
