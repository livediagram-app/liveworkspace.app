// Shuffle's tiles (docs/specs/030-site/theme-studio.md "Shuffle and Remix"): twelve looks, none the site's, none
// twice, and no two tiles side by side, nor one over the other in a row of three, named by the same font pairing.
import { describe, expect, it } from 'vitest';
import { THEME_PRESETS, type SectionSource } from '@livesites/design/site';
import { blankSite, buildSection } from '@livesites/templates/site';
import { STYLE_PICKS, applyLook, rolledLayouts, rolledLooks } from './useShuffle';

const pair = (t: { type: { heading: string; body: string } }) => `${t.type.heading}|${t.type.body}`;

describe('rolledLooks', () => {
  const theme = THEME_PRESETS[0]!.theme;

  it('never puts one pairing on two tiles within a row of three of each other', () => {
    for (let seed = 1; seed < 400; seed += 13) {
      const looks = rolledLooks(theme, {}, seed);
      expect(looks).toHaveLength(STYLE_PICKS);
      looks.forEach((look, i) => {
        for (let back = 1; back <= 3 && back <= i; back++) {
          expect(pair(look), `seed ${seed}, tile ${i}`).not.toBe(pair(looks[i - back]!));
        }
      });
    }
  });

  it('still rolls distinct looks, none the site’s, when the type is kept and every tile shares a pairing', () => {
    const looks = rolledLooks(theme, { type: true }, 42);
    expect(looks.length).toBeGreaterThan(0);
    expect(new Set(looks.map(pair)).size).toBe(1);
    const keys = looks.map((l) => JSON.stringify(l));
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).not.toContain(JSON.stringify(theme));
  });
});

describe('rolledLayouts and applyLook', () => {
  const base = blankSite('Shop');
  const site = {
    ...base,
    sections: [...base.sections, { ...buildSection('hero.centred'), pageId: base.pages[0]!.id }],
  };
  const variants = (s: typeof site) => s.sections.map((x) => x.variant);

  it('moves each section to its tile’s layout from any layout the site is in now, and twice is once', () => {
    const a = rolledLayouts(site, 11);
    const b = rolledLayouts(site, 12);
    expect(rolledLayouts(site, 11)).toEqual(a);
    expect(Object.keys(a).length).toBeGreaterThan(0);
    const theme = THEME_PRESETS[1]!.theme;
    const onA = applyLook(site, theme, a);
    expect(onA.theme).toEqual(theme);
    expect(variants(onA)).toEqual(site.sections.map((x) => a[x.id] ?? x.variant));
    expect(variants(applyLook(onA, theme, a))).toEqual(variants(onA));
    // B from A's layouts lands where B from the site's own did.
    expect(variants(applyLook(onA, theme, b))).toEqual(variants(applyLook(site, theme, b)));
    // Without layouts, the theme alone.
    expect(variants(applyLook(site, theme, null))).toEqual(variants(site));
  });
});

describe('Shuffle on a Cards section', () => {
  const base = blankSite('Shop');
  const rolled = (sheet?: string) => {
    const section = {
      ...buildSection('cards.connected'),
      pageId: base.pages[0]!.id,
      source: { kind: 'cards', show: 'grid', ...(sheet ? { sheet } : {}) } as SectionSource,
    };
    const site = { ...base, sections: [section] };
    return new Set(Array.from({ length: 120 }, (_, seed) => rolledLayouts(site, seed)[section.id]));
  };

  it('never rolls Reminders for a sheet, and still does for cards', () => {
    expect(rolled('sheet1')).not.toContain('cards.checklist');
    expect(rolled('sheet1').size).toBeGreaterThan(3);
    expect(rolled()).toContain('cards.checklist');
  });
});
