// Heading sizes (docs/specs/030-site/theme-studio.md "Heading sizes", "Long headings", "Poster Headings", "One big
// heading a page"): a limit on each device whatever the scale, long words stepping down, a short hero heading as a
// poster where the theme says so, and one Display heading a page.
import { describe, expect, it } from 'vitest';
import { duplicateSection, insertSection, placeSection } from './edit';
import { withOneDisplay } from './one-display';
import { parseTheme } from './parse';
import { THEME_PRESETS } from './presets';
import { sectionCss, textStylesCss } from './render-css';
import { renderSitePage } from './render-page';
import { isPoster, longHeading, posterSizes, READABLE_TYPE, textStyleSpec } from './theme';
import { setPosterHeadings } from './theme-edit';
import type { Site, SiteNode, SiteSection, SiteTheme } from './types';

const base = THEME_PRESETS.find((p) => p.id === 'clean-saas')!.theme;
const at = (scale: number, extra: Partial<SiteTheme['type']> = {}): SiteTheme => ({
  ...base,
  type: { ...base.type, scale, ...extra },
});
const sizes = (t: SiteTheme, id: 'display' | 'h1' | 'h2' | 'h3') => {
  const s = textStyleSpec(t, id);
  return [s.phone, s.tablet, s.desktop];
};

const heading = (id: string, text: string, props: SiteNode['props'] = {}, name = 'Heading') =>
  ({ id, type: 'text', name, props: { text, textStyle: 'display', ...props } }) as SiteNode;
const section = (id: string, kind: SiteSection['kind'], ...children: SiteNode[]): SiteSection => ({
  id,
  pageId: 'home',
  kind,
  root: { id: `${id}r`, type: 'section', props: {}, children },
});
const siteOf = (theme: SiteTheme, ...sections: SiteSection[]): Site => ({
  v: 1,
  settings: { name: 'Shop' },
  theme,
  pages: [{ id: 'home', route: '/', title: 'Home' }],
  sections,
});

describe('heading sizes', () => {
  it('draws the decided limits at the steepest scale, and at any stored one above it', () => {
    for (const scale of [1.4, 1.6, 1.75])
      for (const id of ['display', 'h1', 'h2', 'h3'] as const)
        expect(sizes(at(scale, { baseSize: 20 }), id)).toEqual([...READABLE_TYPE.headingMax[id]!]);
    expect(parseTheme(at(1.75), base).type.scale).toBe(1.75);
  });

  it('keeps each heading’s least on a phone at the gentlest scale', () => {
    const t = at(1.2);
    for (const id of ['display', 'h1', 'h2'] as const)
      expect(textStyleSpec(t, id).phone).toBe(READABLE_TYPE.phoneMin[id]);
    // Never larger on a phone than on a desktop.
    const h2 = textStyleSpec(at(1.125, { baseSize: 16 }), 'h2');
    expect(h2.phone).toBe(h2.desktop);
  });

  it('follows the curve between them', () => {
    expect(textStyleSpec(at(1.3), 'display').desktop).toBeCloseTo(17 * 1.3 ** 4, 0);
    expect(textStyleSpec(at(1.3), 'h2').desktop).toBeCloseTo(17 * 1.3 ** 2.4, 0);
    expect(textStyleSpec(at(1.3), 'display').lineHeight).toBe(1.06);
    expect(textStyleSpec(at(1.3, { headingUpper: true }), 'display').lineHeight).toBe(1);
    expect(textStyleSpec(at(1.3, { headingUpper: true }), 'h2').lineHeight).toBe(1.1);
  });
});

const LONG = 'A heading that is well over thirty letters';
const LONGER = 'A heading that goes on and on until it is well past sixty letters long';

describe('long headings', () => {
  it('steps down past 30 letters and again, wider, past 60', () => {
    expect(longHeading('x'.repeat(30))).toBeNull();
    expect(longHeading(undefined)).toBeNull();
    expect(longHeading('x'.repeat(31))).toMatchObject({ size: 0.92, measure: 1 });
    expect(longHeading('x'.repeat(61))).toMatchObject({ size: 0.85, measure: 1.35 });
    const css = sectionCss(
      section(
        's',
        'hero',
        heading('a', LONG, { measure: 20 }),
        heading('b', LONGER, { measure: 20 }),
      ).root,
    );
    expect(css).toMatch(/\.n-a\{[^}]*min\(20ch/);
    expect(css).toMatch(/\.n-b\{[^}]*min\(27ch/);
    expect(textStylesCss(base)).toContain(
      'font-size:max(var(--ls-t-display-fl),calc(var(--ls-t-display-fs)*var(--ls-hs,1)))',
    );
  });

  it('marks a section’s heading alone: never an item’s title, a figure or a small heading', () => {
    const { html } = renderSitePage(
      siteOf(
        base,
        section(
          's',
          'stats',
          heading('a', LONG),
          heading('b', LONGER),
          heading('c', LONGER, {}, 'Item Title'),
          heading('d', LONGER, { textStyle: 'h3' }),
        ),
      ),
      'home',
    );
    expect(html).toMatch(/class="ls-text ls-t-display ls-long n-a"/);
    expect(html).toMatch(/class="ls-text ls-t-display ls-longer n-b"/);
    expect(html).toMatch(/class="ls-text ls-t-display n-c"/);
    expect(html).toMatch(/class="ls-text ls-t-h3 n-d"/);
  });
});

describe('Poster Headings', () => {
  const on = setPosterHeadings(at(1.4), true);
  it('is off by default, and reaches 54, 72 and 96 at most', () => {
    expect(isPoster(base, 'Short')).toBe(false);
    expect(isPoster(on, 'Twenty-four letters here')).toBe(true);
    expect(isPoster(on, 'Twenty five letters here.')).toBe(false);
    // A word that would break across two lines on a phone.
    expect(isPoster(on, 'Unforgettable nights')).toBe(false);
    expect(isPoster(on, ' ')).toBe(false);
    expect(posterSizes(on)).toEqual({ phone: 54, tablet: 72, desktop: 96 });
    expect(parseTheme(on, base).type.posterHeadings).toBe(true);
    expect(setPosterHeadings(on, false).type).not.toHaveProperty('posterHeadings');
  });

  it('draws a hero’s short Display heading alone as one', () => {
    const draw = (theme: SiteTheme, kind: SiteSection['kind'], props = {}) =>
      renderSitePage(
        siteOf(theme, section('s', kind, heading('a', 'Salt & Tallow', props))),
        'home',
      );
    expect(draw(on, 'hero').html).toContain('ls-poster');
    expect(draw(on, 'hero').css).toContain('.ls-t-display.ls-poster{font-size:clamp(54px');
    expect(draw(on, 'text').html).not.toContain('ls-poster');
    expect(draw(on, 'hero', { textStyle: 'h1' }).html).not.toContain('ls-poster');
    expect(draw(base, 'hero').css).not.toContain('ls-poster');
  });
});

describe('one Display heading a page', () => {
  const styles = (s: Site) =>
    s.sections.map((x) => x.root.children!.map((c) => c.props.textStyle).join());
  const first = section('one', 'hero', heading('a', 'First'));
  const second = section('two', 'hero', {
    id: 'g',
    type: 'stack',
    props: {},
    children: [heading('b', 'Second')],
  });

  it('gives a second big heading Heading 1, wherever it lands, and a copy too', () => {
    const { pageId: _p, ...rest } = second;
    const site = insertSection(siteOf(base, first), 'home', rest, 0);
    expect(site.sections[0]!.root.children![0]!.children![0]!.props.textStyle).toBe('h1');
    expect(styles(duplicateSection(siteOf(base, first), 'one').site)).toEqual(['display', 'h1']);
  });

  it('leaves the first one, a page whose other is hidden, a component’s and a move alone', () => {
    const { pageId: _p, ...rest } = first;
    expect(styles(insertSection(siteOf(base), 'home', rest))).toEqual(['display']);
    const hidden = section('h', 'hero', heading('c', 'Hidden', { hidden: true }));
    expect(withOneDisplay(siteOf(base, hidden), first)).toBe(first);
    const used = { ...second, componentId: 'k' };
    expect(withOneDisplay(siteOf(base, first), used)).toBe(used);
    // Two set by hand stay two, moved or not.
    const both = siteOf(base, first, section('three', 'text', heading('d', 'Third')));
    expect(styles(placeSection(both, 'three', 'home', 0))).toEqual(['display', 'display']);
  });
});
