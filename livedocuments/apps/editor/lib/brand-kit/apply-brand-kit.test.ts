// docs/specs/011-theme/brand-kit.md "What applying changes": the kit's theme, its faces (the body on the tab, the
// heading on every heading, both on every article, with its accent), and the logo on a deck's title slide.
import { describe, expect, it } from 'vitest';
import {
  articlesOf,
  getBuiltInTheme,
  layOutPages,
  pagesOf,
  type Element,
  type Page,
  type Tab,
} from '@livedocuments/document';
import type { BrandKit } from '@liveworkspace/settings/brand-kit';
import {
  BRAND_LOGO_HEIGHT,
  BRAND_LOGO_INSET,
  brandKitThemeId,
  brandLogoSide,
  hasBrandLogo,
  hasTitleSlide,
  wearsBrandFonts,
  wearsBrandKit,
  withBrandFonts,
  withBrandKitApplied,
  withBrandLogo,
} from './apply-brand-kit';
import { brandFirstFonts } from './brand-fonts';

const KIT: BrandKit = {
  name: 'Northwind',
  logos: { light: 'data:image/png;base64,AAAA', dark: null },
  colours: [
    { name: 'Navy', hex: '#1e3a5f', role: 'primary' },
    { name: 'Teal', hex: '#0e9f8e', role: 'accent' },
    { name: 'Sand', hex: '#f4ede2', role: 'light' },
    { name: 'Ink', hex: '#14202e', role: 'dark' },
  ],
  fonts: { heading: 'space-grotesk', body: 'inter' },
  startBranded: false,
};
const LOGO = { imageId: 'img-1', width: 400, height: 100 };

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

function deck(pages: Partial<Page>[] = [{ id: 'p1', kind: 'slide', size: 'slide' }]): Tab {
  return {
    id: 't1',
    name: 'Deck',
    theme: 'brand',
    elements: [text('title', 48, 'lora'), text('body', 20, 'lora')],
    pages: pages.map((p) => ({ orientation: 'landscape', ...p })),
  } as unknown as Tab;
}

describe('Apply Brand Kit', () => {
  it('dresses the tab in the kit’s theme, named by its colours', () => {
    const tab = withBrandKitApplied(deck(), KIT, { appearance: 'light' });
    expect(tab.theme).toBe('kit-1e3a5f-0e9f8e-f4ede2-14202e');
    expect(brandKitThemeId(KIT)).toBe(tab.theme);
    expect(getBuiltInTheme(tab.theme ?? '', 'light').elementStroke).toBe('#1e3a5f');
    expect(wearsBrandKit(tab, KIT)).toBe(true);
    expect(wearsBrandKit(deck(), KIT)).toBe(false);
  });

  it('letters the tab in the body face and every heading (36 px or more) in the heading face', () => {
    const tab = withBrandKitApplied(deck(), KIT, { appearance: 'light' });
    expect(tab.font).toBe('inter');
    const byId = Object.fromEntries(tab.elements.map((el) => [el.id, el]));
    expect((byId.title as { font?: string }).font).toBe('space-grotesk');
    // A body text follows the tab's font again.
    expect('font' in byId.body!).toBe(false);
    expect(wearsBrandFonts(tab, KIT)).toBe(true);
  });

  it('sets every article in the kit’s faces and accent', () => {
    const tab = {
      ...deck([{ id: 'a1', kind: 'article', flow: 'f1', orientation: 'portrait' }]),
      articles: { f1: { blocks: [], style: { look: 'classic', headingFont: 'lora' } } },
    } as unknown as Tab;
    const style = articlesOf(withBrandKitApplied(tab, KIT, { appearance: 'light' })).f1!.style!;
    expect(style).toMatchObject({
      headingFont: 'space-grotesk',
      bodyFont: 'inter',
      accent: '#0e9f8e',
    });
    // Brand Fonts alone leaves the accent as it was.
    expect(articlesOf(withBrandFonts(tab, KIT)).f1!.style!.accent).toBeUndefined();
  });

  it('puts the logo on the title slide, top left, 56 px tall, once however often it is applied', () => {
    const once = withBrandKitApplied(deck(), KIT, { logo: LOGO, appearance: 'light' });
    const twice = withBrandKitApplied(once, KIT, { logo: LOGO, appearance: 'light' });
    const logos = twice.elements.filter((el) => el.id.startsWith('brand-logo-'));
    expect(logos).toHaveLength(1);
    const page = layOutPages(pagesOf(twice))[0]!;
    expect(logos[0]).toMatchObject({
      id: 'brand-logo-p1',
      type: 'image',
      imageId: 'img-1',
      x: Math.round(page.rect.x + BRAND_LOGO_INSET),
      y: Math.round(page.rect.y + BRAND_LOGO_INSET),
      height: BRAND_LOGO_HEIGHT,
      width: BRAND_LOGO_HEIGHT * 4,
      alt: 'Northwind logo',
    });
    expect(hasBrandLogo(twice)).toBe(true);
  });

  it('keeps a wide logo to a third of the page', () => {
    const tab = withBrandLogo(deck(), { imageId: 'w', width: 4000, height: 100 });
    const logo = tab.elements.find((el) => el.id === 'brand-logo-p1') as {
      width: number;
      height: number;
    };
    const page = layOutPages(pagesOf(tab))[0]!;
    expect(logo.width).toBe(Math.round(page.rect.width / 3));
    expect(logo.height).toBeLessThan(BRAND_LOGO_HEIGHT);
  });

  it('takes the logo away with null, and leaves it with no logo named', () => {
    const on = withBrandLogo(deck(), LOGO);
    expect(hasBrandLogo(withBrandLogo(on, null))).toBe(false);
    expect(hasBrandLogo(withBrandKitApplied(on, KIT, { appearance: 'light' }))).toBe(true);
  });

  it('puts no logo where the tab has no deck', () => {
    const notes = deck([{ id: 'p1', kind: 'infographic', orientation: 'portrait' }]);
    expect(hasTitleSlide(notes)).toBe(false);
    expect(withBrandLogo(notes, LOGO)).toBe(notes);
  });

  it('picks the dark-pages logo for a dark title slide', () => {
    const dark = deck([
      {
        id: 'p1',
        kind: 'slide',
        size: 'slide',
        background: { fill: { kind: 'solid', color: '#000000' } },
      },
    ] as Partial<Page>[]);
    expect(brandLogoSide(dark)).toBe('dark');
    expect(brandLogoSide(deck())).toBe('light');
  });
});

describe('the font lists with the brand first', () => {
  const fonts = [{ id: 'inter' }, { id: 'lora' }, { id: 'space-grotesk' }, { id: 'caveat' }];
  it('leads with the heading then the body face, each marked', () => {
    expect(brandFirstFonts(fonts, KIT).map((f) => [f.font.id, f.brand])).toEqual([
      ['space-grotesk', true],
      ['inter', true],
      ['lora', false],
      ['caveat', false],
    ]);
  });
  it('lists one face once, and as it was with no kit', () => {
    const same = { fonts: { heading: 'lora', body: 'lora' } };
    expect(brandFirstFonts(fonts, same).map((f) => f.font.id)).toEqual([
      'lora',
      'inter',
      'space-grotesk',
      'caveat',
    ]);
    expect(brandFirstFonts(fonts, null).every((f) => !f.brand)).toBe(true);
  });
});
