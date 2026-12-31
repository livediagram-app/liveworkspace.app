// Every library layout reads and reflows in every Style (docs/specs/030-site/section-library.md "Variants" and
// "Quality bar"): a primary button never melts into an accent card (its words' contrast is section-contrast.test.ts's),
// and its tree stays inside the site's limits and narrows its grids at
// Tablet and Phone.
import { describe, expect, it } from 'vitest';
import {
  SITE_LIMITS,
  effectiveLayout,
  type PaletteRole,
  type SiteNode,
  groundOf,
} from '@livesites/design/site';
import { LIBRARY_KINDS, SECTION_VARIANTS, buildSection } from './index';

const LIBRARY = SECTION_VARIANTS.filter((v) => LIBRARY_KINDS.some((k) => k.kind === v.kind));

const roleOf = (c: SiteNode['props']['color']) => (c && 'token' in c ? c.token : undefined);

/** Each primary button with the ground it sits on: its nearest painted ancestor's. */
function primaries(root: SiteNode): { fill: PaletteRole; under: PaletteRole }[] {
  const out: { fill: PaletteRole; under: PaletteRole }[] = [];
  const walk = (n: SiteNode, under: PaletteRole) => {
    if (n.props.hidden) return;
    const own = roleOf(groundOf(n.props.background));
    if (n.type === 'button' && (n.props.variant ?? 'primary') === 'primary')
      out.push({ fill: own ?? 'accent', under });
    for (const c of n.children ?? []) walk(c, own ?? under);
  };
  walk(root, 'background');
  return out;
}

const depth = (n: SiteNode): number => 1 + Math.max(0, ...(n.children ?? []).map(depth));
const count = (n: SiteNode): number => 1 + (n.children ?? []).reduce((a, c) => a + count(c), 0);
const nodes = (n: SiteNode): SiteNode[] => [n, ...(n.children ?? []).flatMap(nodes)];

describe('every library layout', () => {
  it.each(LIBRARY.map((v) => [v.id]))(
    '%s never melts a primary button into an accent card',
    (id) => {
      for (const { fill, under } of primaries(buildSection(id).root)) expect(fill).not.toBe(under);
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
