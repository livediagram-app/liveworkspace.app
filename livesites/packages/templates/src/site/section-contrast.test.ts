// The contrast guard (docs/specs/030-site/section-library.md "Quality bar", site-model.md "Contrast check"): every
// layout and every template drawn in every theme preset, light and dark, with no words or icon too faint for the
// ground they are drawn on. The failure names the layout and the words.
import { describe, expect, it } from 'vitest';
import { cpuBudgetMs, cpuLeastMsOf } from '@liveworkspace/vitest-config/cpu-time';
import {
  THEME_PRESETS,
  contrastRatio,
  editColour,
  failWords,
  fixSiteContrast,
  setNodeProps,
  siteContrast,
  type Site,
  type SiteTheme,
} from '@livesites/design/site';
import {
  CONNECTED_LIBRARY_KINDS,
  CONCEPT_LIBRARY_KIND,
  SECTION_VARIANTS,
  SITE_TEMPLATES,
  blankSite,
  buildSection,
  buildSiteFromTemplate,
  kindLabel,
  variantsOf,
} from './index';

const LAYOUTS = [
  ...SECTION_VARIANTS.map((v) => v.id),
  ...[...CONNECTED_LIBRARY_KINDS, CONCEPT_LIBRARY_KIND].flatMap((k) =>
    variantsOf(k.kind).map((v) => v.id),
  ),
];

const siteOf = (layouts: readonly string[], theme: SiteTheme): Site => {
  const blank = blankSite('Harbour');
  const pageId = blank.pages[0]!.id;
  return {
    ...blank,
    theme,
    sections: layouts.map((id) => ({ ...buildSection(id), pageId })),
  };
};

const problems = (site: Site) =>
  siteContrast(site, ['light', 'dark']).map(
    (f) =>
      `${f.places[0]?.section.variant ?? 'palette'} ${f.scheme}: ${failWords(site, f, kindLabel).what} is ${f.ratio.toFixed(2)}, needs ${f.min}`,
  );

describe('every layout reads in every preset, light and dark', () => {
  it.each([...new Set(LAYOUTS)].map((id) => [id]))('%s', (id) => {
    const site = siteOf([id], THEME_PRESETS[0]!.theme);
    const found = THEME_PRESETS.flatMap((p) =>
      problems({ ...site, theme: p.theme }).map((line) => `${p.id}: ${line}`),
    );
    expect(found).toEqual([]);
  });

  it('finds a layout that breaks it, naming the layout and its words', () => {
    const site = siteOf(['cta.band'], THEME_PRESETS[0]!.theme);
    const section = site.sections[0]!;
    const heading = findText(site, 'Heading');
    const bad = setNodeProps(site, section.id, heading.id, 'desktop', {
      color: { token: 'accent' },
    });
    const [line] = problems(bad);
    expect(line).toMatch(/^cta\.band light: “/);
    expect(line).toContain(heading.props.text!.slice(0, 12));
    expect(line).toContain('in the Call to Action on Home is 1.00, needs');
  });
});

const findText = (site: Site, name: string, at = 0) => {
  const all: Site['sections'][number]['root'][] = [];
  const walk = (n: Site['sections'][number]['root']) => {
    if (n.name === name) all.push(n);
    n.children?.forEach(walk);
  };
  walk(site.sections[at]!.root);
  return all[0]!;
};

describe('every site template reads, light and dark', () => {
  it.each(SITE_TEMPLATES.map((t) => [t.id, t] as const))('%s', (_id, t) => {
    expect(problems(buildSiteFromTemplate(t))).toEqual([]);
  });
});

describe('the Statement hero on a cream band (Work Tracker 2128)', () => {
  // The site it was found on: a dark theme whose text is cream, its accent amber.
  const night = THEME_PRESETS.find((p) => p.id === 'night')!.theme;
  const cream: SiteTheme = {
    ...night,
    palette: {
      background: '#1b1410',
      surface: '#2a201a',
      text: '#f6efe3',
      muted: '#cdbba8',
      accent: '#f7a93b',
      'accent-ink': '#1b1410',
    },
  };

  it('draws the eyebrow in the band’s own words where the accent does not read', () => {
    expect(contrastRatio('#f7a93b', '#f6efe3')).toBeLessThan(2);
    expect(problems(siteOf(['hero.statement'], cream))).toEqual([]);
  });

  it('finds, names and fixes the same amber set as a colour of its own', () => {
    const site = siteOf(['hero.statement'], cream);
    const eyebrow = findText(site, 'Eyebrow');
    const bad = setNodeProps(site, site.sections[0]!.id, eyebrow.id, 'desktop', {
      color: { hex: '#f7a93b' },
    });
    const [fail] = siteContrast(bad);
    expect(fail).toMatchObject({ min: 4.5, places: [{ words: eyebrow.props.text }] });
    const fix = fixSiteContrast(bad);
    expect(fix).toMatchObject({ fixed: 1, left: [] });
    expect(fix.site.theme).toBe(bad.theme);
    expect(findText(fix.site, 'Eyebrow').props.color).toEqual({ token: 'background' });
  });
});

describe('the time it takes on a large site', () => {
  // 60 pages and 600 sections, the most a site holds, each its own tree.
  const large = (() => {
    const blank = blankSite('Large');
    const pages = Array.from({ length: 60 }, (_, i) => ({
      id: `p${i}`,
      route: i ? `/p${i}` : '/',
      title: `Page ${i}`,
    }));
    const body = SECTION_VARIANTS.filter((v) => v.kind !== 'header' && v.kind !== 'footer');
    const sections = Array.from({ length: 600 }, (_, i) => ({
      ...buildSection(body[i % body.length]!.id),
      pageId: `p${i % 60}`,
    }));
    return { ...blank, pages, sections, theme: { ...THEME_PRESETS[0]!.theme, darkMode: 'system' } };
  })() as Site;

  it('checks a colour being dragged in a few milliseconds, reading no section again', () => {
    siteContrast(large);
    let l = 0;
    const drag = () => {
      l = (l + 1) % 200;
      const hex = `#${(l + 40).toString(16).padStart(2, '0')}4a24`;
      siteContrast({ ...large, theme: editColour(large.theme, 'accent', hex) });
    };
    expect(cpuLeastMsOf(drag, 12)).toBeLessThan(cpuBudgetMs(12));
  });

  it('works out every fix of a site where most of it fails within a moment', () => {
    const faint = { ...large, theme: editColour(large.theme, 'accent', '#e8d5b0') };
    faint.theme.locks = ['accent'];
    siteContrast(faint);
    expect(cpuLeastMsOf(() => void fixSiteContrast(faint), 3)).toBeLessThan(cpuBudgetMs(1000));
  });
});
