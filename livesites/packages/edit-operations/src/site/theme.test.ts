// A `theme` change in Theme Studio's order (docs/specs/024-agents/site-for-agents.md "Theme"): each control through
// the editor's own theme edits, each value refused naming its list.
import { describe, expect, it } from 'vitest';
import {
  BASE_SIZE_MAX,
  PALETTE_ROLES,
  SITE_FONTS,
  THEME_PRESETS,
  type SiteTheme,
} from '@livesites/design/site';
import { SITE_TEMPLATES, buildSiteFromTemplate } from '@livesites/templates/site';
import { SiteRefused } from './refused';
import { fixedContrast, themeAfter } from './theme';
import { blankSite } from '@livesites/templates/site';

const theme = buildSiteFromTemplate(SITE_TEMPLATES.find((t) => t.id === 'bakery')!).theme;
const after = (change: Record<string, unknown>, from: SiteTheme = theme) =>
  themeAfter(from, { op: 'theme', ...change });

function refusal(change: Record<string, unknown>, from: SiteTheme = theme) {
  try {
    after(change, from);
  } catch (err) {
    if (err instanceof SiteRefused) return { code: err.code, message: err.message };
    throw err;
  }
  throw new Error('not refused');
}

describe('typography', () => {
  const face = SITE_FONTS[0]!;

  it('sets the heading face, keeping its weight where the face has it and the last weight where not', () => {
    const kept = after(
      { heading: face.id },
      {
        ...theme,
        type: { ...theme.type, headingWeight: face.weights[0]! },
      },
    );
    expect(kept.theme.type.headingWeight).toBe(face.weights[0]);
    expect(kept.said).toEqual([`headings in ${face.label}`]);
    const moved = after(
      { heading: face.id },
      {
        ...theme,
        type: { ...theme.type, headingWeight: 12345 },
      },
    );
    expect(moved.theme.type.headingWeight).toBe(face.weights.at(-1));
  });

  it('sets the body face, the heading weight, capitals, scale and body size', () => {
    const text = SITE_FONTS.find((f) => f.text && f.id !== theme.type.body)!;
    expect(after({ body: text.id }).theme.type.body).toBe(text.id);
    const heading = SITE_FONTS.find((f) => f.id === theme.type.heading)!;
    const weight = heading.weights[0]!;
    expect(after({ headingWeight: weight }).said).toEqual([`heading weight ${weight}`]);
    expect(after({ capitals: true }).said).toEqual(['headings in capitals']);
    expect(after({ capitals: false }).said).toEqual(['headings in mixed case']);
    expect(after({ scale: 1.25 }).theme.type.scale).toBe(1.25);
    expect(after({ baseSize: 17 }).theme.type.baseSize).toBe(17);
  });

  it('refuses a face, weight, flag or number off its list, naming it', () => {
    expect(refusal({ heading: 'comic' }).message).toMatch(/^heading takes a face: /);
    expect(refusal({ body: 'comic' }).message).toMatch(/^body takes a face: /);
    // A display face sets headings only (theme-studio.md "Readable type").
    expect(refusal({ body: 'anton' }).message).toMatch(
      /^Anton is for headings only; body takes newsreader, .*inter, /,
    );
    expect(refusal({ headingWeight: 12345 }).message).toMatch(
      /^headingWeight takes .*'s weights: /,
    );
    expect(refusal({ capitals: 'yes' }).message).toBe('capitals takes true or false.');
    for (const scale of ['big', Number.NaN, 0.1, 99])
      expect(refusal({ scale }).message).toMatch(/^scale takes a number from /);
    expect(refusal({ baseSize: BASE_SIZE_MAX + 1 }).message).toMatch(
      /^baseSize takes a number from /,
    );
  });
});

describe('faces no longer offered', () => {
  it('refuses one, naming the nearest on offer', () => {
    expect(refusal({ heading: 'syne' }).message).toBe(
      'Syne is no longer offered; the nearest is Red Hat Display (red-hat-display).',
    );
    expect(refusal({ body: 'space-mono' }).message).toContain('JetBrains Mono');
    expect(refusal({ heading: 'comic' }).message).not.toMatch(/syne|unbounded|bebas|space-mono/);
  });

  it('still sets the weight of a site already in one', () => {
    const syne = { ...theme, type: { ...theme.type, heading: 'syne', headingWeight: 700 } };
    expect(after({ headingWeight: 600 }, syne).theme.type).toMatchObject({
      heading: 'syne',
      headingWeight: 600,
    });
  });
});

describe('heading sizes', () => {
  it('takes a scale up to 1.4 and warns where headings come out very large', () => {
    expect(refusal({ scale: 1.5 }).message).toBe('scale takes a number from 1.125 to 1.4.');
    expect(after({ scale: 1.25 }).said).toEqual(['scale 1.25']);
    expect(after({ scale: 1.4 }).said[1]).toBe(
      'headings come out very large (the biggest 64 px on a desktop, 40 px on a phone): most sites suit a scale of 1.25 to 1.33',
    );
  });

  it('turns Poster Headings on and off', () => {
    const on = after({ posterHeadings: true });
    expect(on.said).toEqual(['poster headings on']);
    expect(on.theme.type.posterHeadings).toBe(true);
    const off = after({ posterHeadings: false }, on.theme);
    expect(off.theme.type.posterHeadings).toBeUndefined();
    expect(off.said).toEqual(['poster headings off']);
    expect(refusal({ posterHeadings: 'yes' }).message).toBe('posterHeadings takes true or false.');
  });
});

describe('colour and the rest', () => {
  it('applies a preset, then colours, then locks', () => {
    const preset = THEME_PRESETS[0]!;
    expect(after({ preset: preset.id }).said).toEqual([`${preset.label} theme`]);
    const role = PALETTE_ROLES[0];
    const coloured = after({ palette: { [role]: '#123456' } });
    expect(coloured.theme.palette[role]).toBe('#123456');
    expect(coloured.said).toEqual([`palette ${role}`]);
    const locked = after({ locks: [role, role] });
    expect(locked.theme.locks).toEqual([role]);
    expect(locked.said).toEqual([`locked ${role}`]);
    const unlocked = after({ locks: [] }, locked.theme);
    expect(unlocked.theme.locks).toBeUndefined();
    expect(unlocked.said).toEqual(['no roles locked']);
  });

  it('refuses a preset, palette or lock it does not know', () => {
    expect(refusal({ preset: 'neon' }).message).toMatch(/^preset takes /);
    expect(refusal({ palette: 'red' }).message).toBe('palette is { role: "#rrggbb" }.');
    expect(refusal({ palette: null }).message).toBe('palette is { role: "#rrggbb" }.');
    expect(refusal({ palette: { nonsense: '#123456' } }).message).toMatch(/^palette takes /);
    const role = PALETTE_ROLES[0];
    expect(refusal({ palette: { [role]: 'red' } }).message).toBe(
      `palette.${role} takes a colour as #rrggbb.`,
    );
    expect(refusal({ palette: { [role]: 5 } }).code).toBe('theme_invalid');
    expect(refusal({ locks: 'all' }).message).toMatch(/^locks takes a list of /);
    expect(refusal({ locks: ['nonsense'] }).message).toMatch(/^locks takes /);
  });

  it('sets shape, motion and dark mode, and refuses a value off the list', () => {
    expect(after({ shape: 'square' }).said).toEqual(['square corners']);
    expect(after({ motion: 'none' }).said).toEqual(['motion none']);
    expect(after({ darkMode: 'system' }).said).toEqual(['dark mode for visitors system']);
    for (const field of ['shape', 'motion', 'darkMode'])
      expect(refusal({ [field]: 'nope' }).code).toBe('theme_invalid');
  });

  it('sets the page transition and its speed, and refuses a value off the list', () => {
    const done = after({ transition: 'rise', transitionSpeed: 'slow' });
    expect(done.said).toEqual(['page transition rise', 'page transition speed slow']);
    expect(done.theme).toMatchObject({ transition: 'rise', transitionSpeed: 'slow' });
    expect(refusal({ transition: 'spin' }).message).toMatch(/^transition takes none, fade, /);
    expect(refusal({ transitionSpeed: 'warp' }).message).toBe(
      'transitionSpeed takes quick, standard, slow.',
    );
  });

  it('fixes contrast only where something is hard to read, saying what it fixed', () => {
    const site = blankSite('Shop');
    expect(fixedContrast(site)).toEqual({ site, said: 'contrast already passes' });
    const failing: SiteTheme = {
      ...theme,
      palette: { ...theme.palette, muted: theme.palette.surface },
    };
    const fixed = fixedContrast({ ...site, theme: failing });
    expect(fixed.site.theme.palette.muted).not.toBe(failing.palette.muted);
    expect(fixed.said).toBe('contrast fixed for 2 colour pairs');
    // Alone it is a change, though the theme's own controls set nothing.
    expect(after({ fixContrast: true })).toEqual({ theme, said: [] });
  });

  it('counts one fixed pair as one', () => {
    const palette = { ...theme.palette, 'accent-ink': theme.palette.accent };
    const site = { ...blankSite('Shop'), theme: { ...theme, palette } };
    expect(fixedContrast(site).said).toBe('contrast fixed for 1 colour pair');
  });

  it('says plainly what it can’t fix', () => {
    const p = theme.palette;
    const locked: SiteTheme = {
      ...theme,
      palette: { ...p, muted: p.surface },
      locks: ['muted', 'background', 'surface'],
    };
    const { said } = fixedContrast({ ...blankSite('Shop'), theme: locked });
    expect(said).toMatch(/^contrast it can't fix: .*Muted Text on Surfaces.*unlock a colour/);
  });

  it('refuses a change that changes nothing', () => {
    expect(refusal({})).toMatchObject({ code: 'invalid_change' });
  });
});
