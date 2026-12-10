import { describe, expect, it } from 'vitest';
import {
  BRAND_COLOURS_MAX,
  BRAND_KIT_NAME_MAX,
  BRAND_LOGO_MAX_CHARS,
  brandColourOf,
  brandKitLabel,
  brandKitOwner,
  brandLogoFor,
  emptyBrandKit,
  isBrandLogo,
  isEmptyBrandKit,
  parseBrandKit,
} from './brand-kit';

const PNG = `data:image/png;base64,${'iVBORw0KGgo='.repeat(4)}`;

describe('parseBrandKit', () => {
  it('reads nothing that is no object', () => {
    for (const value of [null, undefined, 'kit', 3, []]) expect(parseBrandKit(value)).toBeNull();
  });

  it('fills an empty object with the defaults, which is an empty kit', () => {
    const kit = parseBrandKit({});
    expect(kit).toEqual(emptyBrandKit());
    expect(isEmptyBrandKit(kit!)).toBe(true);
  });

  it('keeps every valid part and drops or defaults the rest', () => {
    const kit = parseBrandKit({
      name: `  ${'N'.repeat(BRAND_KIT_NAME_MAX + 5)}  `,
      logos: { light: PNG, dark: 'https://example.com/logo.png' },
      colours: [
        { name: ' Navy ', hex: '#1E3A5F', role: 'primary' },
        { name: '', hex: '#0e9f8e', role: 'accent' },
        { name: 'Bad', hex: 'teal', role: 'accent' },
        { hex: '#ffffff', role: 'nonsense' },
        'red',
      ],
      fonts: { heading: 'space-grotesk', body: 'Comic Sans' },
      startBranded: 'yes',
    })!;
    expect(kit.name).toHaveLength(BRAND_KIT_NAME_MAX);
    expect(kit.logos).toEqual({ light: PNG, dark: null });
    expect(kit.colours).toEqual([
      { name: 'Navy', hex: '#1e3a5f', role: 'primary' },
      { name: 'Accent', hex: '#0e9f8e', role: 'accent' },
      { name: 'Other', hex: '#ffffff', role: 'other' },
    ]);
    expect(kit.fonts).toEqual({ heading: 'space-grotesk', body: 'inter' });
    expect(kit.startBranded).toBe(false);
    expect(isEmptyBrandKit(kit)).toBe(false);
  });

  it('keeps at most ten colours', () => {
    const colours = Array.from({ length: 30 }, () => ({
      name: 'C',
      hex: '#123456',
      role: 'other',
    }));
    expect(parseBrandKit({ colours })!.colours).toHaveLength(BRAND_COLOURS_MAX);
  });

  it('takes only small inline PNG, WebP or JPEG logos', () => {
    expect(isBrandLogo(PNG)).toBe(true);
    expect(isBrandLogo('data:image/webp;base64,UklGRg==')).toBe(true);
    expect(isBrandLogo('data:image/jpeg;base64,/9j/')).toBe(true);
    expect(isBrandLogo('data:image/svg+xml;base64,PHN2Zz4=')).toBe(false);
    expect(isBrandLogo('data:image/png;base64,')).toBe(false);
    expect(isBrandLogo('data:image/png;base64,abc<script>')).toBe(false);
    expect(isBrandLogo(`data:image/png;base64,${'A'.repeat(BRAND_LOGO_MAX_CHARS)}`)).toBe(false);
    expect(isBrandLogo(7)).toBe(false);
  });

  it('reads a worst-case value at its limit in one pass', () => {
    const logo = `data:image/png;base64,${'A'.repeat(BRAND_LOGO_MAX_CHARS - 22)}`;
    expect(logo).toHaveLength(BRAND_LOGO_MAX_CHARS);
    const kit = parseBrandKit({ logos: { light: logo, dark: `${logo.slice(0, -1)}!` } })!;
    expect(kit.logos).toEqual({ light: logo, dark: null });
  });
});

describe('helpers', () => {
  const kit = parseBrandKit({
    name: '',
    logos: { light: null, dark: PNG },
    colours: [
      { name: 'Teal', hex: '#0e9f8e', role: 'accent' },
      { name: 'Navy', hex: '#1e3a5f', role: 'primary' },
    ],
  })!;

  it('finds a colour by role', () => {
    expect(brandColourOf(kit, 'primary')?.name).toBe('Navy');
    expect(brandColourOf(kit, 'dark')).toBeUndefined();
  });

  it('picks the logo for a page, falling back to the other', () => {
    expect(brandLogoFor(kit, true)).toBe(PNG);
    expect(brandLogoFor(kit, false)).toBe(PNG);
    expect(brandLogoFor(emptyBrandKit(), false)).toBeNull();
  });

  it('names a kit by its name, else its team, else My Kit', () => {
    expect(brandKitLabel({ ...kit, name: 'North' }, 'Team')).toBe('North');
    expect(brandKitLabel(kit, 'Team')).toBe('Team');
    expect(brandKitLabel(kit)).toBe('My Kit');
  });

  it('keeps a team’s kit under its own owner', () => {
    expect(brandKitOwner('team', 't1')).toBe('team:t1');
    expect(brandKitOwner('account', 'user_a')).toBe('user_a');
  });
});
