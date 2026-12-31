// Readable type guard (docs/specs/030-site/theme-studio.md "Readable type"; Thomas, 2026-12-20: "a lot of the fonts
// seem to be producing hard to read results"): every look the editor can hand out (a preset, a pairing Shuffle draws
// from, a shuffled theme, a theme an agent or an old document carries) sets its paragraphs in a text face at 16px or
// more, 400 weight or more, line height 1.5 to 1.7, its small text at 15px or more, and its colours at AA.
import { describe, expect, it } from 'vitest';
import { checkPalette, palettePasses } from './contrast';
import { BODY_FONTS, SITE_FONTS, bodyFontId, isBodyFont, siteFont } from './fonts';
import { parseTheme } from './parse';
import { THEME_PRESETS } from './presets';
import { TYPE_PAIRINGS, shuffleTheme } from './shuffle';
import { editType } from './theme-edit';
import {
  READABLE_TYPE,
  SCALE_MAX,
  darkPalette,
  textStyleSpec,
  themeFonts,
  themeVariables,
} from './theme';
import type { SiteTheme, ThemeType } from './types';

const base = THEME_PRESETS[0]!.theme;
const withType = (type: ThemeType): SiteTheme => ({ ...base, type });

/** The type rules one theme must meet; the failures, named, so a broken preset says which rule it breaks. */
function typeProblems(theme: SiteTheme): string[] {
  const out: string[] = [];
  const { type } = theme;
  if (!isBodyFont(type.body)) out.push(`body face ${String(type.body)} is not a text face`);
  const body = textStyleSpec(theme, 'body');
  if (Math.min(body.desktop, body.phone) < READABLE_TYPE.bodyMin) out.push(`body ${body.phone}px`);
  const [lo, hi] = READABLE_TYPE.bodyLine;
  if (body.lineHeight < lo || body.lineHeight > hi) out.push(`body line height ${body.lineHeight}`);
  if (body.weight < READABLE_TYPE.bodyWeight) out.push(`body weight ${body.weight}`);
  const lead = textStyleSpec(theme, 'lead');
  if (lead.lineHeight < lo) out.push(`lead line height ${lead.lineHeight}`);
  const small = textStyleSpec(theme, 'small');
  if (small.phone < READABLE_TYPE.smallMin) out.push(`small ${small.phone}px`);
  if (small.lineHeight < lo) out.push(`small line height ${small.lineHeight}`);
  const eyebrow = textStyleSpec(theme, 'eyebrow');
  if (eyebrow.phone < READABLE_TYPE.eyebrowMin) out.push(`eyebrow ${eyebrow.phone}px`);
  for (const id of ['display', 'h1', 'h2', 'h3'] as const) {
    const s = textStyleSpec(theme, id);
    const [phone, tablet, desktop] = READABLE_TYPE.headingMax[id]!;
    if (s.phone > phone) out.push(`${id} ${s.phone}px at Phone`);
    if (s.phone < Math.min(s.desktop, READABLE_TYPE.phoneMin[id]!)) out.push(`${id} too small`);
    if (s.tablet > tablet) out.push(`${id} ${s.tablet}px at Tablet`);
    if (s.desktop > desktop) out.push(`${id} ${s.desktop}px at Desktop`);
    if (s.tablet < s.phone || s.tablet > s.desktop) out.push(`${id} ${s.tablet}px at Tablet`);
    if (s.weight < 400) out.push(`${id} weight ${s.weight}`);
    // Capitals never close up below a big heading's size.
    if (s.upper && id === 'h3' && s.tracking < 0)
      out.push(`${id} capitals tracked ${s.tracking}em`);
  }
  return out;
}

function contrastProblems(theme: SiteTheme): string[] {
  const out: string[] = [];
  for (const [name, palette] of [
    ['light', theme.palette],
    ['dark', darkPalette(theme)],
  ] as const)
    for (const r of checkPalette(palette))
      if (!r.pass) out.push(`${name} ${r.label} ${r.ratio.toFixed(2)}:1`);
  return out;
}

describe('readable type', () => {
  it('lets only text faces set body text, each loaded at regular weight', () => {
    expect(BODY_FONTS.length).toBeGreaterThanOrEqual(10);
    for (const f of BODY_FONTS) {
      expect(['serif', 'sans', 'display']).toContain(f.category);
      expect(f.retired).toBeUndefined();
      expect(f.weights).toContain(400);
    }
    // Display, condensed and monospaced faces, and the hairline display serifs, are for headings only.
    for (const id of [
      'anton',
      'bebas-neue',
      'syne',
      'unbounded',
      'bricolage-grotesque',
      'cormorant-garamond',
      'instrument-serif',
      'dm-serif-display',
      'playfair-display',
      'space-mono',
      'red-hat-display',
      'marcellus',
      'barlow-condensed',
      'jetbrains-mono',
      'ibm-plex-mono',
    ])
      expect(isBodyFont(id), id).toBe(false);
  });

  it('draws every face that is not a text face in the text face of its character', () => {
    for (const f of SITE_FONTS) {
      const drawn = siteFont(bodyFontId(f.id));
      expect(drawn.text, f.id).toBe(true);
      if (f.category === 'serif') expect(drawn.category).toBe('serif');
    }
  });

  it.each(THEME_PRESETS.map((p) => [p.id, p.theme] as const))(
    'holds the %s preset to the rules, in light and dark',
    (_id, theme) => {
      expect(typeProblems(theme)).toEqual([]);
      expect(contrastProblems(theme)).toEqual([]);
      // theme-studio.md "Presets": no giant headline, no giant section heading.
      expect(theme.type.scale).toBeLessThanOrEqual(SCALE_MAX);
    },
  );

  it.each(TYPE_PAIRINGS.map((t) => [`${t.heading} / ${t.body}`, t] as const))(
    'holds the %s pairing Shuffle draws from to the rules',
    (_name, type) => {
      expect(typeProblems(withType(type))).toEqual([]);
    },
  );

  it('holds every shuffled theme to the rules, its type and its colours', () => {
    for (let i = 0; i < 120; i++) {
      const t = shuffleTheme(THEME_PRESETS[i % THEME_PRESETS.length]!.theme, {}, 7 + i * 104729);
      expect(typeProblems(t), `seed ${i}`).toEqual([]);
      expect(palettePasses(t.palette), `seed ${i}`).toBe(true);
    }
  });

  it('holds the steepest and gentlest scales at the smallest and largest body to the rules', () => {
    for (const scale of [1.125, 1.75])
      for (const baseSize of [16, 20])
        for (const heading of ['anton', 'bebas-neue', 'inter', 'cormorant-garamond'])
          expect(
            typeProblems(withType({ ...base.type, heading, scale, baseSize, headingUpper: true })),
            `${heading} ${scale} ${baseSize}`,
          ).toEqual([]);
  });

  it('never sets paragraphs in a display face, whatever a document, an agent or an edit asks for', () => {
    const asked = { ...base.type, body: 'bebas-neue' };
    // An old document or an agent's theme.
    expect(parseTheme({ ...base, type: asked }, base).type.body).toBe('inter');
    expect(
      parseTheme({ ...base, type: { ...asked, body: 'cormorant-garamond' } }, base).type.body,
    ).toBe('source-serif-4');
    // An edit.
    expect(editType(base, { body: 'space-mono' }).type.body).toBe('inter');
    // A theme that slipped past both is still drawn in a text face, and loads that face.
    const slipped = withType(asked);
    expect(themeVariables(slipped)['--ls-body-font']).toBe(siteFont('inter').stack);
    expect(themeFonts(slipped)).not.toContain('bebas-neue');
  });

  it('draws a body under 16px, from an older document, at 16px', () => {
    const old = withType({ ...base.type, baseSize: 15 });
    expect(textStyleSpec(old, 'body').desktop).toBe(16);
    expect(parseTheme(old, base).type.baseSize).toBe(16);
  });
});
