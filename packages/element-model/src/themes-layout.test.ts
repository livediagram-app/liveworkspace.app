import { describe, expect, it } from 'vitest';
import { createShape } from './testing/elements';
import { defaultScheme, getBuiltInTheme, themedForTab } from './themes';
import { themeHalf } from './theme-halves';
import { rederiveColorPresetForTheme } from './theme-presets';
import { isLightColor } from './colour-math';
import type { Element } from './element';

// docs/specs/007-editor/pages-mode.md "Layouts": a placed layout takes its tab's theme where it sets no colour.
describe('a layout in its tab’s theme', () => {
  const bare = { ...createShape('circle', 0, 0), id: 'c' } as Element;
  const accented = { ...createShape('square', 0, 0), id: 's', fillColor: '#ff0000' } as Element;

  it('fills each unset colour from a built-in theme, keeping the colours the layout set', () => {
    const mocha = getBuiltInTheme('mocha');
    const [circle, square] = themedForTab([bare, accented], 'mocha') as (Element & {
      fillColor?: string;
      strokeColor?: string;
    })[];
    expect(circle!.strokeColor).toBe(mocha.elementStroke);
    expect(square!.fillColor).toBe('#ff0000');
  });

  it('takes the theme’s dark half on a dark page, so its words read light there', () => {
    const text = { ...createShape('square', 0, 0), id: 't', label: 'Title' } as Element;
    const [onDark] = themedForTab([text], 'ocean', { dark: true }) as (Element & {
      textColor?: string;
    })[];
    const [onLight] = themedForTab([text], 'ocean') as (Element & { textColor?: string })[];
    const dark = themeHalf(getBuiltInTheme('ocean'), 'dark');
    expect(onDark!.textColor).toBe(dark.elementText);
    expect(isLightColor(onDark!.textColor!)).toBe(true);
    expect(isLightColor(onLight!.textColor!)).toBe(false);
  });

  it('takes a preset-bound shape with no colours of its own from its preset, in the page’s half', () => {
    const soft = { ...createShape('square', 0, 0), id: 'p', colorPreset: 'soft' } as Element;
    for (const half of ['light', 'dark'] as const) {
      const [placed] = themedForTab([soft], 'ocean', { dark: half === 'dark' }) as (Element & {
        fillColor?: string;
      })[];
      const theme = themeHalf(getBuiltInTheme('ocean'), half);
      expect(placed!.fillColor).toBe(
        (rederiveColorPresetForTheme(soft, theme) as { fillColor?: string }).fillColor,
      );
      expect(placed!.fillColor).not.toBe(theme.elementFill);
    }
    // A colour the shape already carries is its own: the preset does not repaint it.
    const owned = { ...soft, fillColor: '#ff0000' } as Element;
    expect((themedForTab([owned], 'ocean')[0] as { fillColor?: string }).fillColor).toBe('#ff0000');
  });

  it('leaves it as built on the default scheme, an unknown theme, or no theme', () => {
    for (const id of [undefined, 'brand', 'custom-1234'])
      expect(themedForTab([bare], id)).toEqual([bare]);
  });

  // Work Tracker 1728: a layout's accent (a pill, a letter disc, a marked part) is a shape bound to Bold. On a Default
  // tab it is a solid accent in either chrome; a soft box, which the scheme draws differently by half, stays as built.
  it('gives a Default tab’s Bold-bound shape its solid colours, the same in either half, and keeps a soft box', () => {
    const accent = { ...createShape('circle', 0, 0), id: 'a', colorPreset: 'bold' } as Element;
    const soft = { ...createShape('square', 0, 0), id: 's', colorPreset: 'soft' } as Element;
    for (const id of [undefined, 'brand']) {
      for (const dark of [false, true]) {
        const [placed, box] = themedForTab([accent, soft], id, { dark }) as (Element & {
          fillColor?: string;
          textColor?: string;
        })[];
        expect(placed!.fillColor).toBe(
          (rederiveColorPresetForTheme(accent, defaultScheme('light')) as { fillColor?: string })
            .fillColor,
        );
        expect(isLightColor(placed!.fillColor!)).toBe(false);
        expect(isLightColor(placed!.textColor!)).toBe(true);
        expect(box).toBe(soft);
      }
    }
  });

  it('keeps a borderless bound shape borderless when its preset is applied', () => {
    const bar = {
      ...createShape('square', 0, 0),
      id: 'b',
      colorPreset: 'bold',
      strokeWidth: 'none',
    } as Element;
    const [placed] = themedForTab([bar], 'ocean');
    expect((placed as { strokeWidth?: string }).strokeWidth).toBe('none');
    const [onDefault] = themedForTab([bar], undefined);
    expect((onDefault as { strokeWidth?: string }).strokeWidth).toBe('none');
  });
});
