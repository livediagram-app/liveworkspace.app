import type { ThemeDefinition } from '@liveworkspace/element-model/themes';
import { shapeColorPresets } from '@liveworkspace/element-model/theme-presets';
import type { Bound, TestElement } from './bindings';
import { describe, expect, it } from 'vitest';
import { describeThemeRecolouring } from './themes-recolour-suite';

export type ThemesBindings = {
  createPinnedArrow: Bound<
    [from: string, fromAnchor: 'e' | 'w', to: string, toAnchor: 'e' | 'w'],
    TestElement
  >;
  createShape: Bound<[kind: 'square' | 'circle', x: number, y: number], TestElement>;
  THEMES: readonly ThemeDefinition[];
  deriveNewBoxedColours: Bound<
    [el: TestElement, tab: object],
    { fillColor?: string; strokeColor?: string; textColor?: string }
  >;
  getTheme: Bound<[id: string | undefined, appearance?: 'light' | 'dark'], ThemeDefinition>;
  resolveTheme: Bound<
    [id: string | undefined, appearance?: 'light' | 'dark'],
    ThemeDefinition | undefined
  >;
  recolourElementForTheme: Bound<[el: TestElement, theme: ThemeDefinition], TestElement>;
  recolourElementsForTheme: Bound<[els: TestElement[], theme: ThemeDefinition], TestElement[]>;
  resetThemeElement: Bound<[el: TestElement, theme: ThemeDefinition], TestElement>;
  resetThemeElementsToTheme: Bound<[els: TestElement[], theme: ThemeDefinition], TestElement[]>;
  switchThemeElement: Bound<
    [el: TestElement, prev: ThemeDefinition, next: ThemeDefinition],
    TestElement
  >;
  switchThemeElements: Bound<
    [els: TestElement[], prev: ThemeDefinition, next: ThemeDefinition],
    TestElement[]
  >;
  rederiveColorPresetForTheme: Bound<[el: TestElement, theme: ThemeDefinition], TestElement>;
};

/** A product's canvas themes (docs/specs/011-theme/canvas-and-theme-dialog.md): its catalogue, and what applying, switching and resetting one does to its own elements. */
export function describeThemes({
  createPinnedArrow,
  createShape,
  THEMES,
  deriveNewBoxedColours,
  getTheme,
  resolveTheme,
  recolourElementForTheme,
  recolourElementsForTheme,
  resetThemeElement,
  resetThemeElementsToTheme,
  switchThemeElement,
  switchThemeElements,
  rederiveColorPresetForTheme,
}: ThemesBindings): void {
  describeThemeRecolouring({
    getTheme,
    recolourElementForTheme,
    resetThemeElement,
    switchThemeElement,
  });

  describe('THEMES catalogue', () => {
    it('has a unique id per theme', () => {
      const ids = THEMES.map((t) => t.id);
      expect(new Set(ids).size).toBe(ids.length);
    });
    it('leads with the Default theme', () => {
      expect(THEMES[0]?.id).toBe('brand');
      expect(THEMES[0]?.label).toBe('Default');
    });
    it('gives every theme a label and a backdrop', () => {
      for (const t of THEMES) {
        expect(t.label.length).toBeGreaterThan(0);
        expect(t.backgroundColor).toMatch(/^#[0-9a-f]{3,8}$/i);
        expect(t.patternColor).toMatch(/^#[0-9a-f]{3,8}$/i);
        expect(t.backgroundPattern).toBeTruthy();
      }
    });
    // docs/specs/019-marketing/marketing-site.md cites the scheme count directly in its
    // copy. If the catalogue drifts from this the spec stops being
    // accurate. The extras include the multicolour themes from docs/specs/011-theme/multicolour-themes.md.
    // Mirrors the equivalent assertions in templates.test.ts.
    // 24: Charcoal merged into Default, and Autumn and Jewel retired (docs/specs/011-theme/light-and-dark.md); 25 with
    // Teal, brought over from the product's board style presets.
    // The seasonal themes (docs/specs/011-theme/canvas-and-theme-dialog.md "Seasonal looks") are the seasonal looks'
    // own, never offered in a picker, so the catalogue's counts are of the year-round themes.
    const yearRound = THEMES.filter((t) => !t.seasonal);
    it('holds six seasonal themes, all listed after the year-round ones', () => {
      expect(THEMES.filter((t) => t.seasonal).map((t) => t.id)).toEqual([
        'sparkle',
        'spring',
        'pumpkin',
        'yuletide',
        'frost',
        'evergreen',
      ]);
      expect(THEMES.slice(0, yearRound.length)).toEqual(yearRound);
    });
    it('leads with the brand theme (the un-themed default is the most common pick)', () => {
      const brand = THEMES.find((t) => t.id === 'brand');
      expect(brand?.extra).toBeFalsy();
    });
  });

  describe('getTheme', () => {
    it('returns the matching theme by id', () => {
      const slate = getTheme('slate');
      expect(slate.id).toBe('slate');
    });

    it('falls back to the brand theme for an unknown id', () => {
      expect(getTheme('does-not-exist').id).toBe('brand');
    });

    it('falls back to the brand theme for undefined', () => {
      expect(getTheme(undefined).id).toBe('brand');
    });

    it('returns a theme as written in its own appearance (a light theme to a light viewer)', () => {
      expect(getTheme('forest', 'light')).toEqual(THEMES.find((t) => t.id === 'forest'));
    });
  });

  describe('shapeColorPresets (docs/specs/010-palette/style-presets.md)', () => {
    it('returns twenty deduped style presets (colour + border) for a single-accent theme', () => {
      const presets = shapeColorPresets(getTheme('slate'));
      // 5 theme + 5 neutral + 5 border + 5 status = 20.
      expect(presets).toHaveLength(20);
      const keys = presets.map((p) => `${p.fill}|${p.stroke}|${p.text}`.toLowerCase());
      expect(new Set(keys).size).toBe(20); // all distinct
      for (const p of presets) {
        expect(p.fill).toMatch(/^#[0-9a-f]{6}$/i);
        expect(p.stroke).toMatch(/^#[0-9a-f]{6}$/i);
        expect(p.text).toMatch(/^#[0-9a-f]{6}$/i);
        // Each preset is a complete look: it carries a border treatment too —
        // but never a radius (that's the user's own silhouette choice).
        expect(p.borderStroke).toBeTruthy();
        expect(p.borderStyle).toBeTruthy();
        expect(p).not.toHaveProperty('borderRadius');
      }
    });

    it('adds a card per branch on a multi-colour (palette) theme and cuts no group short', () => {
      const rainbow = THEMES.find((t) => t.palette && t.palette.length > 0);
      if (!rainbow) return; // no palette theme in the catalogue
      const presets = shapeColorPresets(rainbow);
      expect(presets).toHaveLength(20 + rainbow.palette!.length);
      // The whole status group survives (a 20-cap used to drop Danger here).
      expect(presets.map((p) => p.id)).toContain('highlight');
    });

    it('assigns stable ids in four tiers (theme, neutral, border, status), each quiet to loud', () => {
      const ids = shapeColorPresets(getTheme('slate')).map((p) => p.id);
      expect(ids).toContain('theme');
      expect(ids).toContain('bold');
      expect(ids).toContain('success');
      // ids are unique
      expect(new Set(ids).size).toBe(ids.length);
      // Tier order: theme, then neutral, then border, then status.
      expect(ids.indexOf('bold')).toBeLessThan(ids.indexOf('ghost'));
      expect(ids.indexOf('inked')).toBeLessThan(ids.indexOf('hairline'));
      expect(ids.indexOf('frame')).toBeLessThan(ids.indexOf('info'));
      // The theme card leads; each tier runs quiet → loud.
      expect(ids.indexOf('theme')).toBe(0);
      expect(ids.indexOf('soft')).toBeLessThan(ids.indexOf('bold'));
      expect(ids.indexOf('ghost')).toBeLessThan(ids.indexOf('inked'));
      expect(ids.indexOf('hairline')).toBeLessThan(ids.indexOf('frame'));
      expect(ids.indexOf('info')).toBeLessThan(ids.indexOf('highlight'));
      // Hairline and Outline share a white fill and the accent stroke; only
      // their text colour keeps them from deduping into one tile.
      expect(ids).toContain('hairline');
      expect(ids).toContain('outline');
      // The radius-defined Pill preset left with the radius itself.
      expect(ids).not.toContain('pill');
    });
  });

  describe('colour-preset re-derivation across themes (docs/specs/010-palette/style-presets.md)', () => {
    it('rederiveColorPresetForTheme no-ops on an unknown preset / non-shape', () => {
      const slate = getTheme('slate');
      const shape = { ...createShape('square', 0, 0), colorPreset: 'branch-9' };
      // No 'branch-9' on a single-accent theme → untouched.
      expect(rederiveColorPresetForTheme(shape, slate)).toBe(shape);
      const arrow = createPinnedArrow('a', 'e', 'b', 'w');
      expect(rederiveColorPresetForTheme(arrow, slate)).toBe(arrow);
    });
  });

  describe('resolveTheme (distinguishes unknown from the default)', () => {
    it('resolves a built-in id to its catalogue theme (as written, in its own appearance)', () => {
      expect(resolveTheme('slate', 'light')).toEqual(THEMES.find((t) => t.id === 'slate'));
    });
    it('returns undefined for an unknown id (unlike getTheme, which falls back)', () => {
      expect(resolveTheme('does-not-exist')).toBeUndefined();
      expect(getTheme('does-not-exist').id).toBe('brand');
    });
    it('returns undefined for undefined', () => {
      expect(resolveTheme(undefined)).toBeUndefined();
    });
  });

  describe('deriveNewBoxedColours', () => {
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
      label: 'hi',
    };
    const sticky: TestElement = { id: 'n', type: 'sticky', x: 0, y: 0, width: 200, height: 200 };

    it('returns no colours when the backdrop is at design defaults and the theme is brand', () => {
      // Brand theme has all three element fields null; the item-
      // default backdrop returns null from deriveShapeColours. Net:
      // empty projection means the shape paints with its built-in
      // defaults (brand-50 fill etc).
      const out = deriveNewBoxedColours(shape, { theme: 'brand' });
      expect(out).toEqual({});
    });

    it('writes background-derived fill / stroke / text on shapes for a customised backdrop', () => {
      const out = deriveNewBoxedColours(shape, {
        patternColor: '#0ea5e9',
        backgroundColor: '#f0f9ff',
        theme: 'brand',
      });
      expect(typeof out.fillColor).toBe('string');
      expect(typeof out.strokeColor).toBe('string');
      expect(typeof out.textColor).toBe('string');
    });

    it('theme overrides win over the background-derived guess (a Slate theme stays Slate even on cyan)', () => {
      const out = deriveNewBoxedColours(shape, {
        patternColor: '#0ea5e9',
        backgroundColor: '#f0f9ff',
        theme: 'slate',
      });
      const slate = THEMES.find((t) => t.id === 'slate')!;
      expect(out.fillColor).toBe(slate.elementFill);
      expect(out.strokeColor).toBe(slate.elementStroke);
      expect(out.textColor).toBe(slate.elementText);
    });

    it('text elements get a backdrop-tuned text colour for a dark canvas', () => {
      const out = deriveNewBoxedColours(text, {
        backgroundColor: '#0f172a',
        theme: 'brand',
      });
      // Dark canvas + brand theme: no theme override on text, so the
      // backdrop-derived light-on-dark text colour lands.
      expect(typeof out.textColor).toBe('string');
      // No fill / stroke on text elements.
      expect((out as { fillColor?: unknown }).fillColor).toBeUndefined();
      expect((out as { strokeColor?: unknown }).strokeColor).toBeUndefined();
    });

    it('text elements get NO override when the backdrop is the design default', () => {
      const out = deriveNewBoxedColours(text, { theme: 'brand' });
      expect(out).toEqual({});
    });

    it('text elements still pick up a theme text colour over the default backdrop', () => {
      const out = deriveNewBoxedColours(text, { theme: 'slate' });
      const slate = THEMES.find((t) => t.id === 'slate')!;
      expect(out.textColor).toBe(slate.elementText);
    });

    it('returns NO colours for sticky notes so the iconic amber palette survives', () => {
      expect(deriveNewBoxedColours(sticky, { theme: 'brand' })).toEqual({});
      expect(deriveNewBoxedColours(sticky, { theme: 'slate' })).toEqual({});
      expect(
        deriveNewBoxedColours(sticky, {
          patternColor: '#0ea5e9',
          backgroundColor: '#0f172a',
          theme: 'midnight',
        }),
      ).toEqual({});
    });

    it('treats undefined tab fields as design defaults (no NPE on a fresh tab)', () => {
      expect(deriveNewBoxedColours(shape, {})).toEqual({});
      expect(deriveNewBoxedColours(text, {})).toEqual({});
    });

    it('gives a new element the trunk (rootColor) under a multi-colour theme', () => {
      // A brand-new element isn't in the arrow graph yet, so it should
      // pick up the palette theme's neutral trunk (mirrored into the
      // single-colour element fields). See docs/specs/011-theme/multicolour-themes.md.
      const rainbow = THEMES.find((t) => t.id === 'rainbow')!;
      const out = deriveNewBoxedColours(shape, { theme: 'rainbow' });
      expect(out.fillColor).toBe(rainbow.rootColor!.fill);
      expect(out.strokeColor).toBe(rainbow.rootColor!.stroke);
      expect(out.textColor).toBe(rainbow.rootColor!.text);
    });
  });

  describe('multi-colour (rainbow) themes', () => {
    it('mirrors rootColor into the single-colour element fields (non-hierarchy fallback)', () => {
      // Code paths that read elementFill/Stroke/Text directly (e.g.
      // deriveNewBoxedColours) must still get a sensible neutral.
      const rainbow = THEMES.find((t) => t.id === 'rainbow')!;
      expect(rainbow.elementFill).toBe(rainbow.rootColor!.fill);
      expect(rainbow.elementStroke).toBe(rainbow.rootColor!.stroke);
      expect(rainbow.elementText).toBe(rainbow.rootColor!.text);
    });
    it('gives each multi-colour theme a backdrop that visibly differs from the default white canvas', () => {
      // Regression guard: the first cut shipped white/near-white grid
      // backdrops, so picking a multi-colour theme left the canvas looking
      // unchanged (and did nothing visible on an empty canvas). Each must
      // shift the canvas colour and/or pattern away from the brand default.
      const brand = THEMES.find((t) => t.id === 'brand')!;
      for (const t of THEMES.filter((x) => !!x.palette)) {
        const changed =
          t.backgroundColor !== brand.backgroundColor ||
          t.backgroundPattern !== brand.backgroundPattern;
        expect(changed).toBe(true);
      }
    });
    // A minimal mind map: centre → two topics. Centre is the trunk; the
    // two topics are distinct branches.
    function miniMap() {
      const center = { ...createShape('circle', 0, 0), id: 'center' };
      const t1 = { ...createShape('square', 300, 0), id: 't1' };
      const t2 = { ...createShape('square', -300, 0), id: 't2' };
      return [
        center,
        t1,
        t2,
        createPinnedArrow('center', 'e', 't1', 'w'),
        createPinnedArrow('center', 'w', 't2', 'e'),
      ];
    }
    it('recolourElementsForTheme paints each branch a distinct palette hue', () => {
      const rainbow = THEMES.find((t) => t.id === 'rainbow')!;
      const out = recolourElementsForTheme(miniMap(), rainbow);
      const byId = Object.fromEntries(out.map((el) => [el.id, el]));
      // Trunk gets the rootColor stroke.
      expect((byId.center as { strokeColor?: string }).strokeColor).toBe(rainbow.rootColor!.stroke);
      // The two topics get the first two palette entries, and they differ.
      expect((byId.t1 as { strokeColor?: string }).strokeColor).toBe(rainbow.palette![0]!.stroke);
      expect((byId.t2 as { strokeColor?: string }).strokeColor).toBe(rainbow.palette![1]!.stroke);
    });
    it('colours a connector arrow by the branch it feeds into', () => {
      const rainbow = THEMES.find((t) => t.id === 'rainbow')!;
      const out = recolourElementsForTheme(miniMap(), rainbow);
      const arrowToT1 = out.find(
        (el) => el.type === 'arrow' && (el.to as { elementId?: string }).elementId === 't1',
      ) as { strokeColor?: string };
      expect(arrowToT1.strokeColor).toBe(rainbow.palette![0]!.stroke);
    });
    it('still recolours single-colour themes through the graph-aware path', () => {
      const slate = THEMES.find((t) => t.id === 'slate')!;
      const out = recolourElementsForTheme(miniMap(), slate);
      for (const el of out) {
        if (el.type === 'shape') {
          expect((el as { strokeColor?: string }).strokeColor).toBe(slate.elementStroke);
        }
      }
    });
    it('switchThemeElements rainbows the branches when switching to a palette theme', () => {
      const brand = THEMES.find((t) => t.id === 'brand')!;
      const rainbow = THEMES.find((t) => t.id === 'rainbow')!;
      const out = switchThemeElements(miniMap(), brand, rainbow);
      const byId = Object.fromEntries(out.map((el) => [el.id, el]));
      expect((byId.t1 as { strokeColor?: string }).strokeColor).toBe(rainbow.palette![0]!.stroke);
      expect((byId.t2 as { strokeColor?: string }).strokeColor).toBe(rainbow.palette![1]!.stroke);
    });
    it('resetThemeElementsToTheme force-repaints every branch from the palette', () => {
      const rainbow = THEMES.find((t) => t.id === 'rainbow')!;
      // Hand-colour a topic, then reset: the override is overwritten.
      const els = miniMap().map((el) => (el.id === 't1' ? { ...el, strokeColor: '#123456' } : el));
      const out = resetThemeElementsToTheme(els, rainbow);
      const byId = Object.fromEntries(out.map((el) => [el.id, el]));
      expect((byId.t1 as { strokeColor?: string }).strokeColor).toBe(rainbow.palette![0]!.stroke);
    });
    it('reset-to-theme keeps a preset binding, re-deriving its colours for the theme', () => {
      const slate = getTheme('slate');
      const bold = shapeColorPresets(slate).find((p) => p.id === 'bold')!;
      // A Bold-preset shape whose fill was drifted (e.g. by an older theme):
      // reset should snap it to THIS theme's Bold, not to the plain theme look,
      // and must not drop the binding.
      const shape = { ...createShape('square', 0, 0), colorPreset: 'bold', fillColor: '#123456' };
      const [out] = resetThemeElementsToTheme([shape], slate) as [TestElement];
      expect(out.colorPreset).toBe('bold');
      expect(out.fillColor).toBe(bold.fill);
      expect(out.strokeColor).toBe(bold.stroke);
      expect(out.strokeWidth).toBe(bold.borderStroke);
    });
    it('reset-to-theme drops a binding the theme cannot express', () => {
      const slate = getTheme('slate');
      const shape = { ...createShape('square', 0, 0), colorPreset: 'branch-3' };
      const [out] = resetThemeElementsToTheme([shape], slate) as [TestElement];
      expect(out.colorPreset).toBeUndefined();
      expect(out.fillColor).toBe(slate.elementFill ?? undefined);
    });
  });
}
