// The site model's rules (docs/specs/030-site/site-model.md), one block per section of the spec.
import { describe, expect, it } from 'vitest';
import {
  checkPalette,
  checkRoute,
  contrastRatio,
  dropRedundant,
  fixContrast,
  compactNodeCss,
  sectionCss,
  fixPalette,
  makeHomePage,
  overriddenKeys,
  palettePasses,
  paletteFromPixels,
  remixCandidates,
  resetOverride,
  resolveProps,
  setPropsAt,
  shuffleTheme,
  suggestRoute,
  textStyleSpec,
  themeVariables,
  colourCss,
  resolveColour,
  THEME_PRESETS,
  tidyRoute,
  defaultSiteTheme,
  type SiteNode,
  type SitePage,
} from './index';

const node = (over: Partial<SiteNode> = {}): SiteNode => ({
  id: 'n1',
  type: 'text',
  props: { text: 'Hello', textStyle: 'h1', textAlign: 'start' },
  ...over,
});

describe('breakpoint overrides cascade Desktop -> Tablet -> Phone', () => {
  it('reads Desktop at every breakpoint with no overrides', () => {
    const n = node();
    expect(resolveProps(n, 'desktop')).toBe(n.props);
    expect(resolveProps(n, 'tablet')).toEqual(n.props);
    expect(resolveProps(n, 'phone')).toEqual(n.props);
  });

  it('carries a Tablet override down to Phone, and a Phone override only to Phone', () => {
    let n = setPropsAt(node(), 'tablet', { textStyle: 'h2' });
    n = setPropsAt(n, 'phone', { textAlign: 'center' });
    expect(resolveProps(n, 'desktop').textStyle).toBe('h1');
    expect(resolveProps(n, 'tablet').textStyle).toBe('h2');
    expect(resolveProps(n, 'phone')).toMatchObject({ textStyle: 'h2', textAlign: 'center' });
    expect(resolveProps(n, 'tablet').textAlign).toBe('start');
  });

  it('drops an override that restates what the cascade gives', () => {
    const n = setPropsAt(node(), 'phone', { textStyle: 'h1' });
    expect(n.overrides).toBeUndefined();
    const t = setPropsAt(setPropsAt(node(), 'tablet', { textStyle: 'h2' }), 'phone', {
      textStyle: 'h3',
    });
    // Phone set back to Tablet's value drops Phone's override.
    expect(setPropsAt(t, 'phone', { textStyle: 'h2' }).overrides).toEqual({
      tablet: { textStyle: 'h2' },
    });
  });

  it('writes the base at Desktop and clears Phone overrides the new base now equals', () => {
    const n = setPropsAt(node(), 'phone', { textStyle: 'h3' });
    expect(setPropsAt(n, 'desktop', { textStyle: 'h3' }).overrides).toBeUndefined();
  });

  it('Reset to Desktop removes one override and marks nothing', () => {
    const n = setPropsAt(node(), 'phone', { textStyle: 'h3', textAlign: 'center' });
    expect(overriddenKeys(n, 'phone')).toEqual(new Set(['textStyle', 'textAlign']));
    const r = resetOverride(n, 'phone', 'textStyle');
    expect(overriddenKeys(r, 'phone')).toEqual(new Set(['textAlign']));
    expect(resolveProps(r, 'phone').textStyle).toBe('h1');
    expect(overriddenKeys(resetOverride(r, 'phone', 'textAlign'), 'phone').size).toBe(0);
  });

  it('dropRedundant keeps a node with no redundant override as it is', () => {
    const n = setPropsAt(node(), 'tablet', { textStyle: 'h2' });
    expect(dropRedundant(n)).toBe(n);
  });
});

describe('routes', () => {
  const pages: SitePage[] = [
    { id: 'a', route: '/', title: 'Home' },
    { id: 'b', route: '/menu', title: 'Menu' },
    { id: 'c', route: '/journal/[slug]', title: 'Story' },
  ];
  it.each([
    ['', 'empty'],
    ['menu', 'no-slash'],
    ['/menu/', 'trailing-slash'],
    ['/Menu', 'bad-segment'],
    ['/our--story', 'bad-segment'],
    ['/-x', 'bad-segment'],
    ['/a/b/c/d', 'too-deep'],
    ['/menu', 'taken'],
    ['/', 'home-taken'],
    ['/api', 'reserved'],
    ['/_next', 'reserved'],
    ['/[slug]', 'collection-not-last'],
    ['/a/[slug]/b', 'collection-not-last'],
    [`/${'a'.repeat(90)}`, 'too-long'],
  ])('refuses %s as %s', (route, problem) => {
    expect(checkRoute(route, pages, 'new')).toBe(problem);
  });
  it('accepts good routes, and a page keeps its own', () => {
    expect(checkRoute('/our-story', pages, 'new')).toBeNull();
    expect(checkRoute('/visit/opening-hours', pages, 'new')).toBeNull();
    expect(checkRoute('/menu', pages, 'b')).toBeNull();
    expect(checkRoute('/news/[slug]', pages, 'new')).toBeNull();
  });
  it('suggests a free route from a title', () => {
    expect(suggestRoute('Our Story', pages)).toBe('/our-story');
    expect(suggestRoute('Menu', pages)).toBe('/menu-2');
    expect(suggestRoute('Café & Bar', pages)).toBe('/cafe-and-bar');
    expect(suggestRoute('!!!', pages)).toBe('/page');
  });
  it('tidies a typed route', () => {
    expect(tidyRoute(' Our Story ')).toBe('/our-story');
    expect(tidyRoute('/a//b/')).toBe('/a/b');
  });
  it('moves the home page, giving the old one a route from its title', () => {
    const next = makeHomePage(pages, 'b');
    expect(next.find((p) => p.id === 'b')!.route).toBe('/');
    expect(next.find((p) => p.id === 'a')!.route).toBe('/home');
    expect(next.filter((p) => p.route === '/')).toHaveLength(1);
  });
});

describe('theme tokens', () => {
  const theme = defaultSiteTheme();
  it('resolves a token to the palette and a raw colour to itself', () => {
    expect(resolveColour(theme, { token: 'accent' })).toBe(theme.palette.accent);
    expect(resolveColour(theme, { hex: '#123456' })).toBe('#123456');
    expect(colourCss({ token: 'accent-ink' })).toBe('var(--ls-accent-ink)');
  });
  it('sets every role and the shape and motion as variables', () => {
    const vars = themeVariables(theme);
    expect(vars['--ls-accent']).toBe(theme.palette.accent);
    expect(vars['--ls-r']).toBe('14px');
    expect(Object.keys(vars)).toContain('--ls-heading-font');
  });
  it('steps text styles up the contrast scale, smaller at Phone', () => {
    const body = textStyleSpec(theme, 'body');
    const h1 = textStyleSpec(theme, 'h1');
    const display = textStyleSpec(theme, 'display');
    expect(body.desktop).toBe(theme.type.baseSize);
    expect(h1.desktop).toBeGreaterThan(body.desktop * 2);
    expect(display.desktop).toBeGreaterThan(h1.desktop);
    expect(display.phone).toBeLessThan(display.desktop);
    const wider = textStyleSpec({ ...theme, type: { ...theme.type, scale: 1.6 } }, 'h1');
    expect(wider.desktop).toBeGreaterThan(h1.desktop);
  });
});

describe('contrast check', () => {
  it('every preset passes WCAG AA on every pair', () => {
    for (const p of THEME_PRESETS) {
      const failing = checkPalette(p.theme.palette).filter((r) => !r.pass);
      expect(failing.map((f) => `${p.id}: ${f.label} ${f.ratio.toFixed(2)}`)).toEqual([]);
    }
  });
  it('fixes a failing pair by moving the foreground in lightness, the nearest pass', () => {
    const palette = { ...defaultSiteTheme().palette, muted: '#b0b0b0' };
    const pair = { fg: 'muted' as const, bg: 'background' as const, min: 4.5 };
    const fixed = fixContrast(palette, pair);
    expect(contrastRatio(fixed.muted, fixed.background)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(fixed.muted, fixed.background)).toBeLessThan(5.2);
    expect(fixed.background).toBe(palette.background);
  });
  it('moves the background when the foreground is locked, and nothing when both are', () => {
    const palette = { ...defaultSiteTheme().palette, text: '#888888' };
    const pair = { fg: 'text' as const, bg: 'background' as const, min: 4.5 };
    const fixed = fixContrast(palette, pair, ['text']);
    expect(fixed.text).toBe('#888888');
    expect(contrastRatio(fixed.text, fixed.background)).toBeGreaterThanOrEqual(4.5);
    expect(fixContrast(palette, pair, ['text', 'background'])).toBe(palette);
  });
  it('fixPalette makes a poor palette pass', () => {
    const poor = {
      background: '#ffffff',
      surface: '#eeeeee',
      text: '#999999',
      muted: '#cccccc',
      accent: '#ffcc00',
      'accent-ink': '#ffffff',
    };
    expect(palettePasses(poor)).toBe(false);
    expect(palettePasses(fixPalette(poor))).toBe(true);
  });
});

describe('Shuffle and Remix', () => {
  const theme = { ...defaultSiteTheme(), locks: ['accent' as const] };
  it('keeps locked palette roles and passes contrast', () => {
    for (let seed = 1; seed < 40; seed++) {
      const next = shuffleTheme(theme, {}, seed);
      expect(next.palette.accent).toBe(theme.palette.accent);
      expect(palettePasses(next.palette)).toBe(true);
    }
  });
  it('never greys the page to fit a locked mid-tone accent', () => {
    const blue = { ...theme, palette: { ...theme.palette, accent: '#6b96ff' } };
    for (let seed = 1; seed < 40; seed++) {
      const next = shuffleTheme(blue, {}, seed);
      expect(next.palette.accent).toBe('#6b96ff');
      const ratio = contrastRatio(next.palette.text, next.palette.background);
      expect(ratio).toBeGreaterThanOrEqual(4.5);
      expect(palettePasses(next.palette)).toBe(true);
    }
    // A light page that cannot carry it keeps its background and shows the failing pair.
    const kept = fixPalette({ ...blue.palette, background: '#ffffff', text: '#141414' }, [
      'accent',
    ]);
    expect(kept.background).toBe('#ffffff');
  });
  it('keeps what the chips keep', () => {
    const next = shuffleTheme(theme, { type: true, shape: true }, 7);
    expect(next.type).toEqual(theme.type);
    expect(next.shape).toBe(theme.shape);
    expect(next.motion).toBe(theme.motion);
    const colours = shuffleTheme(theme, { colours: true }, 7);
    expect(colours.palette).toEqual(theme.palette);
    expect(colours.type.heading + colours.type.body).not.toBe(theme.type.heading + theme.type.body);
  });
  it('is the same for a seed and different across seeds', () => {
    expect(shuffleTheme(theme, {}, 3)).toEqual(shuffleTheme(theme, {}, 3));
    const takes = remixCandidates(theme, {}, 5, 6);
    expect(new Set(takes.map((t) => JSON.stringify(t))).size).toBe(6);
  });
});

describe('From a Photo', () => {
  const pixelsOf = (colours: [number, number, number][], each = 200) => {
    const out: number[] = [];
    for (const [r, g, b] of colours) for (let i = 0; i < each; i++) out.push(r, g, b, 255);
    return out;
  };
  it('takes a light ground and a vivid accent from a light picture, passing contrast', () => {
    const px = pixelsOf([
      [245, 240, 232],
      [240, 236, 228],
      [200, 80, 40],
      [60, 50, 40],
    ]);
    const p = paletteFromPixels(px, defaultSiteTheme().palette)!;
    expect(contrastRatio(p.background, '#ffffff')).toBeLessThan(1.2);
    expect(palettePasses(p)).toBe(true);
  });
  it('goes dark for a dark picture and keeps locked roles', () => {
    const current = defaultSiteTheme().palette;
    const px = pixelsOf([
      [10, 12, 20],
      [20, 22, 30],
      [40, 120, 220],
    ]);
    const p = paletteFromPixels(px, current, ['accent'])!;
    expect(contrastRatio(p.background, '#000000')).toBeLessThan(2);
    expect(p.accent).toBe(current.accent);
    expect(palettePasses(p)).toBe(true);
  });
  it('gives null for a picture with nothing opaque', () => {
    expect(paletteFromPixels([0, 0, 0, 0], defaultSiteTheme().palette)).toBeNull();
  });
});

describe('page CSS', () => {
  it('writes a repeated block once and keeps overrides after every base rule, wider first', () => {
    const css = [
      '.n-a{gap:8px}',
      '@container ls-page (max-width: 639px){.n-a{gap:4px}}',
      '.n-b{gap:8px}',
      '@container ls-page (max-width: 1023px){.n-b{gap:6px}}',
    ].join('\n');
    expect(compactNodeCss(css)).toBe(
      '.n-a,.n-b{gap:8px}\n@container ls-page (max-width: 1023px){.n-b{gap:6px}}\n@container ls-page (max-width: 639px){.n-a{gap:4px}}',
    );
  });
  it('keeps a nowrap text on one line', () => {
    const css = sectionCss({
      id: 's',
      type: 'section',
      props: {},
      children: [{ id: 'p', type: 'text', props: { text: '£5.20', nowrap: true } }],
    });
    expect(css).toContain('white-space:nowrap');
  });
});
