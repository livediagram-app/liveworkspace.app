import type { ThemeDefinition } from '@liveworkspace/element-model/themes';
import { switchThemeBackdrop } from '@liveworkspace/element-model/themes';
import { DEFAULT_BACKGROUND_COLOR } from '@liveworkspace/model-core/canvas-colors';
import { encodeStrokePoints } from '@liveworkspace/model-core/stroke-points';
import type { TestElement } from './bindings';
import { describe, expect, it } from 'vitest';
import type { ThemesBindings } from './themes-suite';

/** What applying, switching and resetting a theme does to an element: part of `describeThemes`. */
export function describeThemeRecolouring({
  getTheme,
  recolourElementForTheme,
  resetThemeElement,
  switchThemeElement,
}: Pick<
  ThemesBindings,
  'getTheme' | 'recolourElementForTheme' | 'resetThemeElement' | 'switchThemeElement'
>): void {
  describe('recolourElementForTheme', () => {
    const themed: ThemeDefinition = {
      id: 'slate',
      label: 'Slate',
      backgroundColor: '#f1f5f9',
      backgroundPattern: 'grid',
      patternColor: '#cbd5e1',
      elementFill: '#e2e8f0',
      elementStroke: '#475569',
      elementText: '#0f172a',
    };
    const passthrough: ThemeDefinition = {
      id: 'brand',
      label: 'Brand',
      backgroundColor: '#ffffff',
      backgroundPattern: 'grid',
      patternColor: '#e0f2fe',
      elementFill: null,
      elementStroke: null,
      elementText: null,
    };
    const shape: TestElement = {
      id: 's',
      type: 'shape',
      shape: 'square',
      x: 0,
      y: 0,
      width: 100,
      height: 50,
    };
    const text: TestElement = {
      id: 't',
      type: 'text',
      x: 0,
      y: 0,
      width: 100,
      height: 30,
      label: 'hello',
    };
    const arrow: TestElement = {
      id: 'a',
      type: 'arrow',
      from: { kind: 'free', x: 0, y: 0 },
      to: { kind: 'free', x: 50, y: 50 },
    };
    const sticky: TestElement = {
      id: 'n',
      type: 'sticky',
      x: 0,
      y: 0,
      width: 200,
      height: 200,
    };
    const freehand: TestElement = {
      id: 'f',
      type: 'freehand',
      x: 0,
      y: 0,
      width: 100,
      height: 100,
      packedPoints: encodeStrokePoints([
        { nx: 0, ny: 0 },
        { nx: 1, ny: 1 },
      ]),
      closed: true,
    };

    it('writes fill, stroke, and text on shapes when the theme overrides each', () => {
      const out = recolourElementForTheme(shape, themed);
      expect(out.fillColor).toBe('#e2e8f0');
      expect(out.strokeColor).toBe('#475569');
      expect(out.textColor).toBe('#0f172a');
    });

    it('writes only the text colour on text elements', () => {
      const out = recolourElementForTheme(text, themed);
      expect(out.textColor).toBe('#0f172a');
      // Spot-check: no rogue fill / stroke fields appear on a text element.
      expect((out as unknown as Record<string, unknown>).fillColor).toBeUndefined();
      expect((out as unknown as Record<string, unknown>).strokeColor).toBeUndefined();
    });

    it('writes the stroke colour on arrows so themed templates have themed connectors', () => {
      // This is the path that the in-editor "Browse templates" picker
      // previously skipped, leaving arrows in mindmap / flowchart /
      // flywheel templates stuck at the brand default.
      const out = recolourElementForTheme(arrow, themed);
      expect(out.strokeColor).toBe('#475569');
    });

    it('leaves sticky notes untouched so the iconic amber palette survives', () => {
      const out = recolourElementForTheme(sticky, themed);
      expect(out).toEqual(sticky);
    });

    it('writes fill + stroke on freehand sketches so they follow the theme like shapes', () => {
      // Regression: all three theme transforms used to skip freehand,
      // leaving sketches stuck at their creation-time colours when the
      // user themed the tab. Sketches carry fill + stroke (no text).
      const out = recolourElementForTheme(freehand, themed);
      expect(out.fillColor).toBe('#e2e8f0');
      expect(out.strokeColor).toBe('#475569');
      // No text colour: freehand renders no inline label.
      expect((out as unknown as Record<string, unknown>).textColor).toBeUndefined();
    });

    it('no-ops every type when the theme has no element-colour overrides (Brand)', () => {
      const inputs: TestElement[] = [shape, text, arrow, sticky, freehand];
      for (const el of inputs) {
        const out = recolourElementForTheme(el, passthrough);
        expect(out).toEqual(el);
      }
    });

    it('keeps the fill on a themeLockFill shape but still themes its stroke + text', () => {
      // The Gantt milestone bars rely on this: a single themed element-fill
      // would merge all six distinct bars into one block, so the bar fill is
      // pinned while stroke + text still follow the theme.
      const locked: TestElement = { ...shape, fillColor: '#bdc8d6', themeLockFill: true };
      const out = recolourElementForTheme(locked, themed);
      expect(out.fillColor).toBe('#bdc8d6');
      expect(out.strokeColor).toBe('#475569');
      expect(out.textColor).toBe('#0f172a');
    });
  });

  describe('switchThemeBackdrop', () => {
    const prev: ThemeDefinition = {
      id: 'brand',
      label: 'Brand',
      backgroundColor: DEFAULT_BACKGROUND_COLOR,
      backgroundPattern: 'grid',
      patternColor: '#cbd5e1',
      elementFill: null,
      elementStroke: null,
      elementText: null,
    };
    const next: ThemeDefinition = {
      id: 'mono',
      label: 'Mono',
      backgroundColor: '#0f172a',
      backgroundPattern: 'blank',
      patternColor: '#334155',
      elementFill: null,
      elementStroke: null,
      elementText: null,
    };

    it('adopts the new theme backdrop when fields are unset', () => {
      expect(switchThemeBackdrop({}, prev, next)).toEqual({
        backgroundColor: next.backgroundColor,
        backgroundPattern: next.backgroundPattern,
        patternColor: next.patternColor,
        // Unset theme opacity resolves to fully opaque.
        backgroundOpacity: 1,
      });
    });

    it('adopts the new theme pattern opacity, and preserves a custom one', () => {
      const fadedNext: ThemeDefinition = { ...next, backgroundOpacity: 0.4 };
      // Unset on the tab → adopt the new theme's opacity.
      expect(switchThemeBackdrop({}, prev, fadedNext).backgroundOpacity).toBe(0.4);
      // A custom tab opacity (differs from prev's implicit 1) survives.
      expect(
        switchThemeBackdrop({ backgroundOpacity: 0.7 }, prev, fadedNext).backgroundOpacity,
      ).toBe(0.7);
    });

    it('adopts the new theme backdrop when fields still match the previous theme', () => {
      const out = switchThemeBackdrop(
        {
          backgroundColor: prev.backgroundColor,
          backgroundPattern: prev.backgroundPattern,
          patternColor: prev.patternColor,
        },
        prev,
        next,
      );
      expect(out.backgroundPattern).toBe('blank');
      expect(out.backgroundColor).toBe(next.backgroundColor);
    });

    it('preserves a custom pattern across a theme change (the bug fix)', () => {
      // User chose Graph, then switches theme: the pattern must survive,
      // not get clobbered back to the new theme's backdrop.
      const out = switchThemeBackdrop({ backgroundPattern: 'graph' }, prev, next);
      expect(out.backgroundPattern).toBe('graph');
    });

    it('preserves a custom background + pattern colour while still unset fields adopt the theme', () => {
      const out = switchThemeBackdrop({ patternColor: '#ff0000' }, prev, next);
      expect(out.patternColor).toBe('#ff0000');
      // backgroundColor/pattern were unset → adopt the new theme.
      expect(out.backgroundColor).toBe(next.backgroundColor);
      expect(out.backgroundPattern).toBe(next.backgroundPattern);
    });
  });

  describe('switchThemeElement', () => {
    const prev: ThemeDefinition = {
      id: 'brand',
      label: 'Brand',
      backgroundColor: '#fff',
      backgroundPattern: 'grid',
      patternColor: '#e0f2fe',
      elementFill: '#bae6fd',
      elementStroke: '#0284c7',
      elementText: '#0c4a6e',
    };
    const next: ThemeDefinition = {
      id: 'slate',
      label: 'Slate',
      backgroundColor: '#f1f5f9',
      backgroundPattern: 'grid',
      patternColor: '#cbd5e1',
      elementFill: '#e2e8f0',
      elementStroke: '#475569',
      elementText: '#0f172a',
    };

    it('replaces a field that still matches the previous theme', () => {
      const el: TestElement = {
        id: 's',
        type: 'shape',
        shape: 'square',
        x: 0,
        y: 0,
        width: 100,
        height: 50,
        fillColor: prev.elementFill ?? undefined,
        strokeColor: prev.elementStroke ?? undefined,
        textColor: prev.elementText ?? undefined,
      };
      const out = switchThemeElement(el, prev, next);
      expect(out.fillColor).toBe(next.elementFill);
      expect(out.strokeColor).toBe(next.elementStroke);
      expect(out.textColor).toBe(next.elementText);
    });

    it('keeps a field the user has customised (does not match previous theme)', () => {
      const el: TestElement = {
        id: 's',
        type: 'shape',
        shape: 'square',
        x: 0,
        y: 0,
        width: 100,
        height: 50,
        fillColor: '#ff00ff',
        strokeColor: prev.elementStroke ?? undefined,
        textColor: prev.elementText ?? undefined,
      };
      const out = switchThemeElement(el, prev, next);
      // Custom fill is kept.
      expect(out.fillColor).toBe('#ff00ff');
      // The two un-customised fields still flip.
      expect(out.strokeColor).toBe(next.elementStroke);
      expect(out.textColor).toBe(next.elementText);
    });

    it('replaces an undefined field with the next theme value', () => {
      const el: TestElement = {
        id: 's',
        type: 'shape',
        shape: 'square',
        x: 0,
        y: 0,
        width: 100,
        height: 50,
      };
      const out = switchThemeElement(el, prev, next);
      expect(out.fillColor).toBe(next.elementFill);
      expect(out.strokeColor).toBe(next.elementStroke);
      expect(out.textColor).toBe(next.elementText);
    });

    it('keeps a themeLockFill bar fill across a theme switch but flips its stroke', () => {
      const bar: TestElement = {
        id: 's',
        type: 'shape',
        shape: 'square',
        x: 0,
        y: 0,
        width: 100,
        height: 50,
        fillColor: '#bdc8d6',
        strokeColor: prev.elementStroke ?? undefined,
        themeLockFill: true,
      };
      const out = switchThemeElement(bar, prev, next);
      expect(out.fillColor).toBe('#bdc8d6');
      expect(out.strokeColor).toBe(next.elementStroke);
    });

    it('switches text colour on text elements but leaves stickies alone', () => {
      const tEl: TestElement = {
        id: 't',
        type: 'text',
        x: 0,
        y: 0,
        width: 100,
        height: 30,
        label: 'x',
        textColor: prev.elementText ?? undefined,
      };
      expect(switchThemeElement(tEl, prev, next).textColor).toBe(next.elementText);
      const sNote: TestElement = { id: 'n', type: 'sticky', x: 0, y: 0, width: 200, height: 200 };
      expect(switchThemeElement(sNote, prev, next)).toEqual(sNote);
    });

    it('switches stroke on arrows so themed connectors flip with the canvas', () => {
      const a: TestElement = {
        id: 'a',
        type: 'arrow',
        from: { kind: 'free', x: 0, y: 0 },
        to: { kind: 'free', x: 10, y: 10 },
        strokeColor: prev.elementStroke ?? undefined,
      };
      expect(switchThemeElement(a, prev, next).strokeColor).toBe(next.elementStroke);
    });

    it('flips uncustomised fill + stroke on freehand sketches but keeps a customised one', () => {
      const f: TestElement = {
        id: 'f',
        type: 'freehand',
        x: 0,
        y: 0,
        width: 100,
        height: 100,
        packedPoints: encodeStrokePoints([
          { nx: 0, ny: 0 },
          { nx: 1, ny: 1 },
        ]),
        closed: true,
        fillColor: '#ff00ff', // customised: must survive
        strokeColor: prev.elementStroke ?? undefined, // on old theme: must flip
      };
      const out = switchThemeElement(f, prev, next);
      expect(out.fillColor).toBe('#ff00ff');
      expect(out.strokeColor).toBe(next.elementStroke);
    });

    // Tables track the canvas BACKDROP: cells = the canvas colour, text
    // contrasts with it (deriveNewBoxedColours). Switching to a dark theme
    // must re-derive both; the generic rule would compare the backdrop-
    // derived text against the light theme's `elementText` (null), mistake
    // it for a user override, and strand dark text on the dark theme.
    const table = (over: Partial<TestElement> = {}): TestElement => ({
      id: 't',
      type: 'table',
      x: 0,
      y: 0,
      width: 360,
      height: 150,
      cells: [
        ['', ''],
        ['', ''],
      ],
      ...over,
    });

    it('re-derives a backdrop-driven table to a dark theme (dark cells, light text)', () => {
      const brand = getTheme('brand'); // white bg, elementText null
      const midnight = getTheme('midnight'); // dark bg, light elementText
      // As deriveNewBoxedColours leaves it on brand: fill = bg, text = contrast.
      const el = table({ fillColor: brand.backgroundColor, textColor: '#1e293b' });
      const out = switchThemeElement(el, brand, midnight);
      expect(out.fillColor).toBe(midnight.backgroundColor); // cells follow the dark canvas
      expect(out.textColor).toBe(midnight.elementText); // light, readable
    });

    it('preserves a user-customised table fill + text across the switch', () => {
      const brand = getTheme('brand');
      const midnight = getTheme('midnight');
      const el = table({ fillColor: '#ff0000', textColor: '#ffff00' });
      const out = switchThemeElement(el, brand, midnight);
      expect(out.fillColor).toBe('#ff0000');
      expect(out.textColor).toBe('#ffff00');
    });
  });

  describe('resetThemeElement', () => {
    const theme: ThemeDefinition = {
      id: 'slate',
      label: 'Slate',
      backgroundColor: '#f1f5f9',
      backgroundPattern: 'grid',
      patternColor: '#cbd5e1',
      elementFill: '#e2e8f0',
      elementStroke: '#475569',
      elementText: '#0f172a',
    };
    const passthrough: ThemeDefinition = {
      id: 'brand',
      label: 'Brand',
      backgroundColor: '#fff',
      backgroundPattern: 'grid',
      patternColor: '#e0f2fe',
      elementFill: null,
      elementStroke: null,
      elementText: null,
    };

    it('overwrites every field on a shape with the theme values, even when the user customised', () => {
      const el: TestElement = {
        id: 's',
        type: 'shape',
        shape: 'square',
        x: 0,
        y: 0,
        width: 100,
        height: 50,
        fillColor: '#ff00ff',
        strokeColor: '#003366',
        textColor: '#222222',
      };
      const out = resetThemeElement(el, theme);
      expect(out.fillColor).toBe(theme.elementFill);
      expect(out.strokeColor).toBe(theme.elementStroke);
      expect(out.textColor).toBe(theme.elementText);
    });

    it('keeps a themeLockFill fill even on a hard reset, but still resets stroke + text', () => {
      // "Reset elements to theme" is the most aggressive transform (it
      // overwrites user customisations), yet a pinned fill must still
      // survive or the Gantt bars would merge under a reset.
      const bar: TestElement = {
        id: 's',
        type: 'shape',
        shape: 'square',
        x: 0,
        y: 0,
        width: 100,
        height: 50,
        fillColor: '#bdc8d6',
        strokeColor: '#003366',
        textColor: '#222222',
        themeLockFill: true,
      };
      const out = resetThemeElement(bar, theme);
      expect(out.fillColor).toBe('#bdc8d6');
      expect(out.strokeColor).toBe(theme.elementStroke);
      expect(out.textColor).toBe(theme.elementText);
    });

    it('blanks a field when the theme value is null (Brand passthrough)', () => {
      const el: TestElement = {
        id: 's',
        type: 'shape',
        shape: 'square',
        x: 0,
        y: 0,
        width: 100,
        height: 50,
        fillColor: '#ff00ff',
        strokeColor: '#003366',
        textColor: '#222222',
      };
      const out = resetThemeElement(el, passthrough);
      expect(out.fillColor).toBeUndefined();
      expect(out.strokeColor).toBeUndefined();
      expect(out.textColor).toBeUndefined();
    });

    it('overwrites text colour on text elements and stroke on arrows', () => {
      const tEl: TestElement = {
        id: 't',
        type: 'text',
        x: 0,
        y: 0,
        width: 100,
        height: 30,
        label: 'x',
        textColor: '#222',
      };
      expect(resetThemeElement(tEl, theme).textColor).toBe(theme.elementText);
      const a: TestElement = {
        id: 'a',
        type: 'arrow',
        from: { kind: 'free', x: 0, y: 0 },
        to: { kind: 'free', x: 10, y: 10 },
        strokeColor: '#abc',
      };
      expect(resetThemeElement(a, theme).strokeColor).toBe(theme.elementStroke);
    });

    it('overwrites fill + stroke on freehand sketches, blanking them on a null theme', () => {
      const f: TestElement = {
        id: 'f',
        type: 'freehand',
        x: 0,
        y: 0,
        width: 100,
        height: 100,
        packedPoints: encodeStrokePoints([
          { nx: 0, ny: 0 },
          { nx: 1, ny: 1 },
        ]),
        closed: true,
        fillColor: '#ff00ff',
        strokeColor: '#003366',
      };
      const themed = resetThemeElement(f, theme);
      expect(themed.fillColor).toBe(theme.elementFill);
      expect(themed.strokeColor).toBe(theme.elementStroke);
      const blanked = resetThemeElement(f, passthrough);
      expect(blanked.fillColor).toBeUndefined();
      expect(blanked.strokeColor).toBeUndefined();
    });

    it('leaves sticky notes alone so the iconic amber palette survives a reset', () => {
      const sNote: TestElement = { id: 'n', type: 'sticky', x: 0, y: 0, width: 200, height: 200 };
      expect(resetThemeElement(sNote, theme)).toEqual(sNote);
    });
  });
}
