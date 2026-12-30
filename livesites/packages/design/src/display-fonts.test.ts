import { describe, expect, it } from 'vitest';
import { googleFontsHref as sharedGoogleFontsHref } from '@liveworkspace/model-core/fonts';
import { DISPLAY_FONTS } from './display-fonts';
import { FONTS, fontIdsUsed, googleFontsHref, resolveFontStack } from './fonts';

// docs/specs/004-interface-design/fonts.md "The display library", docs/specs/007-editor/logo-pages.md "Display faces".
describe('the display library', () => {
  it('is a closed list of about 50 to 100 faces, none of them one of the eleven', () => {
    expect(DISPLAY_FONTS.length).toBe(90);
    const ids = DISPLAY_FONTS.map((f) => f.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const f of FONTS) expect(ids).not.toContain(f.id);
  });

  it('names each face by its family, in kebab case, with a stack and a Google spec of that family', () => {
    for (const f of DISPLAY_FONTS) {
      expect(f.id).toBe(f.label.toLowerCase().replace(/ /g, '-'));
      expect(f.stack.startsWith(`'${f.label}', `)).toBe(true);
      expect(f.google.split(':')[0]).toBe(f.label.replace(/ /g, '+'));
      expect(f.google).toMatch(/^[A-Za-z0-9+]+(:wght@(400|500|700)(;(500|700))*)?$/);
    }
  });
});

describe('livesites’s font helpers', () => {
  it('resolves a display face, one of the eleven, and nothing for an unset or unknown id', () => {
    expect(resolveFontStack('bebas-neue')).toBe(
      "'Bebas Neue', ui-sans-serif, system-ui, sans-serif",
    );
    expect(resolveFontStack('lora')).toBe(FONTS.find((f) => f.id === 'lora')!.stack);
    expect(resolveFontStack('retired-face')).toBeUndefined();
    expect(resolveFontStack(undefined)).toBeUndefined();
    expect(resolveFontStack(null)).toBeUndefined();
  });

  it('keeps the editor’s stylesheet to the eleven, and asks for exactly the families given', () => {
    expect(googleFontsHref()).toBe(sharedGoogleFontsHref());
    expect(googleFontsHref(['lora'])).toBe(sharedGoogleFontsHref(['lora']));
    expect(googleFontsHref(['lobster'])).toBe(
      'https://fonts.googleapis.com/css2?family=Lobster&display=swap',
    );
    expect(googleFontsHref(['montserrat', 'inter'])).toBe(
      'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;700&family=Montserrat:wght@400;500;700&display=swap',
    );
  });

  it('lists the faces a tab uses: the eleven first, then the display faces', () => {
    expect(
      fontIdsUsed([{ font: 'pacifico' }, { font: 'lora' }], 'anton', ['cinzel', null]),
    ).toEqual(['lora', 'anton', 'cinzel', 'pacifico']);
    expect(fontIdsUsed([{ font: 'lora' }, { font: 'nope' }])).toEqual(['lora']);
    expect(fontIdsUsed([{}])).toEqual([]);
  });
});
