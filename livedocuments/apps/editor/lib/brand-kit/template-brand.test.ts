// docs/specs/011-theme/brand-kit.md "New documents in a team start branded": a team document started branded opens on a
// blank tab wearing the kit, and a template picked on its Start screen lands in the kit too (fonts, theme, logo).
import { describe, expect, it, vi } from 'vitest';
import type { Element, Page, Tab } from '@livedocuments/document';
import type { BrandKit } from '@liveworkspace/settings/brand-kit';
import { brandKitThemeId, withBrandKitApplied } from './apply-brand-kit';
import type { OfferedKit } from './offered-kits';
import { templateLogo, withTemplateBranded, wornKit } from './template-brand';

const KIT: BrandKit = {
  name: '',
  logos: { light: 'data:image/png;base64,AAAA', dark: null },
  colours: [{ name: 'Navy', hex: '#1e3a5f', role: 'primary' }],
  fonts: { heading: 'space-grotesk', body: 'inter' },
  startBranded: true,
};
const THEME = brandKitThemeId(KIT);
const read = (kits: OfferedKit[]) => vi.fn(async () => kits);
const blank = { id: 't1', name: 'Tab', elements: [] } as unknown as Tab;
const deckOverrides = {
  pages: [{ id: 'p1', kind: 'slide', size: 'slide', orientation: 'landscape' }] as Page[],
  theme: 'ocean',
  font: 'lora',
};
const heading = {
  id: 'h',
  type: 'text',
  x: 0,
  y: 0,
  width: 300,
  height: 60,
  label: 'Title',
  textSize: 48,
  font: 'lora',
} as unknown as Element;

describe('a template picked on a branded tab', () => {
  it('finds the kit the tab wears, and none on any other theme', async () => {
    const kits = read([{ owner: 'team', kit: KIT, label: 'Team Kit' }]);
    expect(await wornKit(THEME, 't', kits)).toBe(KIT);
    expect(await wornKit('ocean', 't', kits)).toBeNull();
    expect(await wornKit(`kit-000000-000000-ffffff-000000`, 't', kits)).toBeNull();
    expect(
      await wornKit(
        THEME,
        't',
        vi.fn(() => Promise.reject(new Error('down'))),
      ),
    ).toBeNull();
  });

  it('wants the logo only where the template brings a deck', () => {
    expect(templateLogo(KIT, { ...blank, ...deckOverrides })).toBe(KIT.logos.light);
    expect(templateLogo(KIT, blank)).toBeNull();
  });

  it('lands the template in the kit: its theme over the template’s, the kit’s fonts and the logo', () => {
    const worn = withBrandKitApplied(blank, KIT, { appearance: 'light' });
    // What the Start screen's deck lands as: the template's own theme, font and heading face.
    const landed = { ...worn, ...deckOverrides, elements: [heading] } as Tab;
    const other = { id: 'other', name: 'Other', elements: [] } as unknown as Tab;
    const [branded, untouched] = withTemplateBranded([landed, other], ['t1'], KIT, {
      imageId: 'img',
      width: 200,
      height: 100,
    });
    expect(branded!.theme).toBe(THEME);
    expect(branded!.font).toBe('inter');
    expect((branded!.elements[0] as { font?: string }).font).toBe('space-grotesk');
    expect(branded!.elements.map((e) => e.id)).toEqual(['h', 'brand-logo-p1']);
    expect(untouched).toBe(other);
  });
});
