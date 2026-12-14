// docs/specs/011-theme/brand-kit.md "AI page building": a draft lands in the kit the tab wears (none without one, or
// for someone who can't read it), its headings in the heading face, its other texts in the body face, its article in
// both and the accent, and a deck built on its blank tab with the whole kit applied and the logo on its title slide.
import { describe, expect, it, vi } from 'vitest';
import { articlesOf, type Element, type Page, type Tab } from '@livedocuments/document';
import type { BrandKit } from '@liveworkspace/settings/brand-kit';
import { brandKitThemeId, hasBrandLogo } from './apply-brand-kit';
import { draftBrand, withDraftBranded } from './draft-brand';
import type { OfferedKit } from './offered-kits';

const KIT: BrandKit = {
  name: 'Northwind',
  logos: { light: 'data:image/png;base64,AAAA', dark: 'data:image/png;base64,BBBB' },
  colours: [
    { name: 'Navy', hex: '#1e3a5f', role: 'primary' },
    { name: 'Teal', hex: '#0e9f8e', role: 'accent' },
  ],
  fonts: { heading: 'space-grotesk', body: 'inter' },
  startBranded: false,
};
const THEME = brandKitThemeId(KIT);
const read = (kits: OfferedKit[]) => vi.fn(async () => kits);
const offered = (kit = KIT): OfferedKit[] => [{ owner: 'team', kit, label: 'Team Kit' }];

const text = (id: string, textSize: number, font?: string): Element => ({
  id,
  type: 'text',
  x: 0,
  y: 0,
  width: 300,
  height: 60,
  label: id,
  textSize,
  ...(font ? { font } : {}),
});

const slidePage = (id: string): Page => ({
  id,
  kind: 'slide',
  size: 'slide',
  orientation: 'landscape',
});

const tabOf = (elements: Element[], over: Partial<Tab> = {}): Tab => ({
  id: 't1',
  name: 'Deck',
  theme: THEME,
  font: KIT.fonts.body,
  elements,
  pages: [slidePage('p1'), slidePage('p2')],
  ...over,
});

describe('draftBrand', () => {
  it('finds the kit the tab wears, and none on a tab wearing none or for someone who cannot read it', async () => {
    expect(
      await draftBrand({ tab: { theme: THEME }, teamId: 'team', read: read(offered()) }),
    ).toEqual({
      kit: KIT,
    });
    const none = read(offered());
    expect(await draftBrand({ tab: { theme: 'ocean' }, teamId: 'team', read: none })).toBeNull();
    expect(none).not.toHaveBeenCalled();
    // Someone outside the team reads no team kit: the tab's kit theme is not one they are offered.
    expect(await draftBrand({ tab: { theme: THEME }, teamId: 'team', read: read([]) })).toBeNull();
    const failed = vi.fn(async () => {
      throw new Error('offline');
    });
    expect(await draftBrand({ tab: { theme: THEME }, teamId: null, read: failed })).toBeNull();
  });

  it('places the light and dark logos for a title slide, once when they are the same picture', async () => {
    const placeLogo = vi.fn(async (logo: string) => ({
      imageId: logo.slice(-4),
      width: 4,
      height: 1,
    }));
    const brand = await draftBrand({
      tab: { theme: THEME },
      teamId: null,
      titleSlide: true,
      placeLogo,
      read: read(offered()),
    });
    expect(brand?.logos).toEqual({
      light: { imageId: 'AAAA', width: 4, height: 1 },
      dark: { imageId: 'BBBB', width: 4, height: 1 },
    });
    const one = { ...KIT, logos: { light: 'data:image/png;base64,CCCC', dark: null } };
    placeLogo.mockClear();
    const same = await draftBrand({
      tab: { theme: brandKitThemeId(one) },
      teamId: null,
      titleSlide: true,
      placeLogo,
      read: read(offered(one)),
    });
    expect(placeLogo).toHaveBeenCalledTimes(1);
    expect(same?.logos?.dark).toBe(same?.logos?.light);
    const bare = { ...KIT, logos: { light: null, dark: null } };
    const without = await draftBrand({
      tab: { theme: brandKitThemeId(bare) },
      teamId: null,
      titleSlide: true,
      placeLogo,
      read: read(offered(bare)),
    });
    expect(without?.logos).toEqual({ light: null, dark: null });
    // No logo is placed for a draft that makes no title slide.
    placeLogo.mockClear();
    await draftBrand({ tab: { theme: THEME }, teamId: null, placeLogo, read: read(offered()) });
    expect(placeLogo).not.toHaveBeenCalled();
  });
});

describe('withDraftBranded', () => {
  const before = tabOf([text('old-title', 48, 'lora'), text('old-body', 20, 'lora')]);
  const made = tabOf([
    ...before.elements,
    text('new-title', 48),
    text('new-body', 20, 'lora'),
    text('new-plain', 20),
    text('new-styled', 48, 'space-grotesk'),
  ]);

  it('lands as made with no kit', () => {
    expect(withDraftBranded(before, made, null)).toBe(made);
    expect(withDraftBranded(before, made, undefined)).toBe(made);
  });

  it('puts the heading face on new headings and the body face on new texts, leaving the rest', () => {
    const out = withDraftBranded(before, made, { kit: KIT });
    const font = (id: string) => out.elements.find((el) => el.id === id)?.font;
    expect(font('new-title')).toBe('space-grotesk');
    // The tab's font is the body face: new texts follow it.
    expect(font('new-body')).toBeUndefined();
    expect(font('new-plain')).toBeUndefined();
    expect(out.elements.find((el) => el.id === 'new-plain')).toBe(
      made.elements.find((el) => el.id === 'new-plain'),
    );
    // A heading already in the heading face is left as it was.
    expect(out.elements.find((el) => el.id === 'new-styled')).toBe(
      made.elements.find((el) => el.id === 'new-styled'),
    );
    // What was there before keeps its own faces.
    expect(font('old-title')).toBe('lora');
    expect(font('old-body')).toBe('lora');
  });

  it('gives new texts the body face when the tab is in another font', () => {
    const lettered = { ...made, font: 'lora' };
    const out = withDraftBranded({ ...before, font: 'lora' }, lettered, { kit: KIT });
    expect(out.elements.find((el) => el.id === 'new-body')?.font).toBe('inter');
    expect(out.elements.find((el) => el.id === 'new-title')?.font).toBe('space-grotesk');
  });

  it('puts both faces and the accent on the article the draft made, and no other', () => {
    const flows = {
      'flow-old': { blocks: [] },
      'flow-new': { blocks: [] },
    };
    const writing = tabOf([], { articles: flows });
    const out = withDraftBranded(writing, writing, { kit: KIT }, { flow: 'flow-new' });
    expect(articlesOf(out)['flow-new']?.style).toMatchObject({
      headingFont: 'space-grotesk',
      bodyFont: 'inter',
      accent: '#0e9f8e',
    });
    expect(articlesOf(out)['flow-old']?.style).toBeUndefined();
    // A flow that is not there is passed over.
    expect(withDraftBranded(writing, writing, { kit: KIT }, { flow: 'gone' }).articles).toEqual(
      writing.articles,
    );
  });

  it('applies the whole kit over a blank tab’s Look, the logo of the title slide’s side on it', () => {
    const looked = tabOf([text('new-title', 48, 'lora')], { theme: 'ocean', font: 'lora' });
    const logos = {
      light: { imageId: 'light', width: 200, height: 100 },
      dark: { imageId: 'dark', width: 200, height: 100 },
    };
    const out = withDraftBranded(tabOf([]), looked, { kit: KIT, logos }, { restyled: true });
    expect(out.theme).toBe(THEME);
    expect(out.font).toBe('inter');
    expect(out.elements.find((el) => el.id === 'new-title')?.font).toBe('space-grotesk');
    const logo = out.elements.find((el) => el.id === 'brand-logo-p1') as { imageId?: string };
    expect(logo?.imageId).toBe('light');
    // A logo that couldn't be placed leaves the slide without one.
    const unplaced = withDraftBranded(
      tabOf([]),
      looked,
      { kit: KIT, logos: { light: null, dark: null } },
      { restyled: true },
    );
    expect(hasBrandLogo(unplaced)).toBe(false);
    expect(
      hasBrandLogo(withDraftBranded(tabOf([]), looked, { kit: KIT }, { restyled: true })),
    ).toBe(false);
  });
});
