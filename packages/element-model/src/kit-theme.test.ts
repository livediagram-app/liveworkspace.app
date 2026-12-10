import { describe, expect, it } from 'vitest';
import {
  KIT_THEME_LABEL,
  isKitThemeId,
  kitTheme,
  kitThemeColours,
  kitThemeColoursOf,
  kitThemeId,
} from './kit-theme';
import { getBuiltInTheme } from './themes';

const NORTHWIND = { primary: '#1E3A5F', accent: '#0e9f8e', light: '#f4ede2', dark: '#14202e' };
const ID = 'kit-1e3a5f-0e9f8e-f4ede2-14202e';

describe('a kit’s theme', () => {
  it('is named by its four colours, lower case', () => {
    expect(kitThemeId(NORTHWIND)).toBe(ID);
    expect(isKitThemeId(ID)).toBe(true);
    expect(kitThemeColours(ID)).toEqual({
      primary: '#1e3a5f',
      accent: '#0e9f8e',
      light: '#f4ede2',
      dark: '#14202e',
    });
  });

  it('names no other id', () => {
    for (const id of [
      'ocean',
      'kit-',
      'kit-1e3a5f-0e9f8e-f4ede2',
      `${ID}-ff0000`,
      'kit-XXXXXX-0e9f8e-f4ede2-14202e',
      undefined,
    ]) {
      expect(isKitThemeId(id)).toBe(false);
      expect(kitTheme(id)).toBeUndefined();
    }
  });

  it('draws boxes as a wash of Primary on the light ground, with Primary lines and Dark Ground words', () => {
    const theme = kitTheme(ID)!;
    expect(theme).toMatchObject({
      id: ID,
      label: KIT_THEME_LABEL,
      backgroundColor: '#f4ede2',
      elementStroke: '#1e3a5f',
      elementText: '#14202e',
    });
    expect(theme.elementFill).not.toBe('#1e3a5f');
    expect(theme.palette).toBeUndefined();
  });

  it('resolves through the shared engine from its id alone, in both halves', () => {
    expect(getBuiltInTheme(ID, 'light').elementStroke).toBe('#1e3a5f');
    const dark = getBuiltInTheme(ID, 'dark');
    expect(dark.id).toBe(ID);
    expect(dark.backgroundColor).not.toBe('#f4ede2');
  });

  it('takes its colours from a kit’s roles, with defaults for what the kit leaves out', () => {
    expect(
      kitThemeColoursOf([
        { hex: '#F4EDE2', role: 'light' },
        { hex: '#f2765a', role: 'highlight' },
        { hex: '#0e9f8e', role: 'accent' },
      ]),
    ).toEqual({ primary: '#f2765a', accent: '#0e9f8e', light: '#f4ede2', dark: '#0f172a' });
    expect(kitThemeColoursOf([])).toEqual({
      primary: '#334155',
      accent: '#334155',
      light: '#ffffff',
      dark: '#0f172a',
    });
    expect(kitThemeColoursOf([{ hex: 'bad', role: 'primary' }]).primary).toBe('#334155');
  });
});
