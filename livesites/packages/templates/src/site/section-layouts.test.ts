// Every library layout reads and reflows in every Style (docs/specs/030-site/section-library.md "Variants" and
// "Quality bar"): its words keep their contrast against what they sit on in each preset, light and dark, a primary
// button never melts into an accent card, and its tree stays inside the site's limits and narrows its grids at
// Tablet and Phone.
import { describe, expect, it } from 'vitest';
import {
  SITE_LIMITS,
  THEME_PRESETS,
  bandAccent,
  contrastRatio,
  darkPalette,
  effectiveLayout,
  type PaletteRole,
  type SiteNode,
  type ThemePalette,
  groundOf,
} from '@livesites/design/site';
import { LIBRARY_KINDS, SECTION_VARIANTS, buildSection } from './index';

const LIBRARY = SECTION_VARIANTS.filter((v) => LIBRARY_KINDS.some((k) => k.kind === v.kind));

type Paint = { fg: PaletteRole; bg: PaletteRole; band: boolean };
const roleOf = (c: SiteNode['props']['color']) => (c && 'token' in c ? c.token : undefined);

/** Each text, icon and primary button with the colours it is drawn in: its own or its nearest ancestor's. */
function painted(root: SiteNode): { node: SiteNode; paint: Paint; under: PaletteRole }[] {
  const out: { node: SiteNode; paint: Paint; under: PaletteRole }[] = [];
  const walk = (n: SiteNode, at: Paint) => {
    if (n.props.hidden) return;
    const bg = roleOf(groundOf(n.props.background));
    // A new background brings its own ink: the node's colour, else the text colour (a band in the text colour has
    // the page's background as its ink in every layout that uses one).
    const here: Paint = {
      bg: bg ?? at.bg,
      fg: roleOf(n.props.color) ?? (bg ? (bg === 'text' ? 'background' : 'text') : at.fg),
      band: bg ? bg === 'text' : at.band,
    };
    // An icon is drawn in the accent unless it names its own colour (the base rules).
    if (n.type === 'icon')
      out.push({
        node: n,
        paint: { ...here, fg: roleOf(n.props.color) ?? 'accent' },
        under: here.bg,
      });
    if (n.type === 'text') out.push({ node: n, paint: here, under: here.bg });
    if (n.type === 'button' && (n.props.variant ?? 'primary') === 'primary')
      out.push({ node: n, paint: { ...here, fg: bg ?? 'accent' }, under: at.bg });
    for (const c of n.children ?? []) walk(c, here);
  };
  walk(root, { fg: 'text', bg: 'background', band: false });
  return out;
}

const colour = (p: ThemePalette, role: PaletteRole, band: boolean) => {
  if (!band || (role !== 'accent' && role !== 'accent-ink')) return p[role];
  const b = bandAccent(p);
  return role === 'accent' ? b['--ls-band-accent']! : b['--ls-band-accent-ink']!;
};

const depth = (n: SiteNode): number => 1 + Math.max(0, ...(n.children ?? []).map(depth));
const count = (n: SiteNode): number => 1 + (n.children ?? []).reduce((a, c) => a + count(c), 0);
const nodes = (n: SiteNode): SiteNode[] => [n, ...(n.children ?? []).flatMap(nodes)];

describe('every library layout', () => {
  it.each(LIBRARY.map((v) => [v.id]))(
    '%s keeps its words readable in every preset, light and dark',
    (id) => {
      const root = buildSection(id).root;
      const problems: string[] = [];
      for (const preset of THEME_PRESETS)
        for (const [mode, p] of [
          ['light', preset.theme.palette],
          ['dark', darkPalette(preset.theme)],
        ] as const)
          for (const { node, paint, under } of painted(root)) {
            const fg = colour(p, paint.fg, paint.band);
            const bg = colour(p, under, paint.band);
            if (node.type === 'button') {
              // A primary button needs a ground of its own on an accent card.
              if (paint.fg === 'accent' && under === 'accent')
                problems.push(`${preset.id} ${mode}: a primary button on the accent`);
              continue;
            }
            const ratio = contrastRatio(fg, bg);
            if (ratio < 3)
              problems.push(
                `${preset.id} ${mode}: ${node.name ?? node.type} ${paint.fg} on ${paint.bg} is ${ratio.toFixed(2)}`,
              );
          }
      expect(problems).toEqual([]);
    },
  );

  it.each(LIBRARY.map((v) => [v.id]))('%s stays inside the limits and narrows its grids', (id) => {
    const root = buildSection(id).root;
    expect(count(root)).toBeLessThanOrEqual(SITE_LIMITS.nodes);
    expect(depth(root)).toBeLessThanOrEqual(SITE_LIMITS.depth);
    for (const n of nodes(root)) {
      if (n.type !== 'stack') continue;
      const tablet = effectiveLayout(n, 'tablet');
      const phone = effectiveLayout(n, 'phone');
      if (tablet.direction === 'grid')
        expect(tablet.columns, `${id} tablet`).toBeLessThanOrEqual(4);
      if (phone.direction === 'grid') expect(phone.columns, `${id} phone`).toBeLessThanOrEqual(2);
      // A row that stays a row on a phone holds few things (a picture and its words, a number and its line), unless it
      // wraps (a run of names).
      // A marquee scrolls instead.
      if (phone.direction === 'row' && !n.props.wrap && !n.props.marquee)
        expect((n.children ?? []).length, `${id} phone row`).toBeLessThanOrEqual(3);
    }
  });
});
