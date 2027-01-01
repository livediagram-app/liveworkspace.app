// Site templates (docs/specs/030-site/site-templates.md "Quality bar"): every template builds, routes and links
// hold, its theme passes the contrast check in light and dark and looks like no other, and its words are its own.
import { describe, expect, it } from 'vitest';
import {
  ART_KINDS,
  BASE_SIZE_MAX,
  BASE_SIZE_MIN,
  SCALE_MAX,
  SCALE_MIN,
  SITE_ICON_IDS,
  THEME_PRESETS,
  checkPalette,
  checkRoutes,
  darkPalette,
  isBodyFont,
  isSiteFont,
  luminance,
  renderSitePage,
  textStyleSpec,
  type SectionKind,
} from '@livesites/design/site';
import {
  SITE_TEMPLATE_CATEGORIES,
  buildSiteFromTemplate,
  siteTemplateTheme,
  type SiteTemplate,
  type TemplateSection,
} from '../site-template';
import { SECTION_SAMPLES } from '../section-samples';
import { HERO_VARIANTS } from '../variants/hero';
import { FOOTER_VARIANTS, HEADER_VARIANTS } from '../variants/chrome';
import { FEATURES_VARIANTS } from '../variants/features';
import { WORK_VARIANTS } from '../variants/work';
import { TEXT_VARIANTS } from '../variants/text';
import { GALLERY_VARIANTS } from '../variants/gallery';
import { TESTIMONIALS_VARIANTS } from '../variants/testimonials';
import { TEAM_VARIANTS } from '../variants/team';
import { PRICING_VARIANTS } from '../variants/pricing';
import { FAQ_VARIANTS } from '../variants/faq';
import { CONTACT_VARIANTS } from '../variants/contact';
import { CTA_VARIANTS } from '../variants/cta';
import { LOGOS_VARIANTS } from '../variants/logos';
import { STATS_VARIANTS } from '../variants/stats';
import { templateKindOf } from '../../templates';
import { SITE_TEMPLATES, siteTemplate, siteTemplateCreateHref } from './index';

/** The variants templates may name: the library's own layouts (a Connected one needs a person's item). */
const VARIANT_IDS = new Set(
  [
    HERO_VARIANTS,
    HEADER_VARIANTS,
    FOOTER_VARIANTS,
    FEATURES_VARIANTS,
    WORK_VARIANTS,
    TEXT_VARIANTS,
    GALLERY_VARIANTS,
    TESTIMONIALS_VARIANTS,
    TEAM_VARIANTS,
    PRICING_VARIANTS,
    FAQ_VARIANTS,
    CONTACT_VARIANTS,
    CTA_VARIANTS,
    LOGOS_VARIANTS,
    STATS_VARIANTS,
  ].flatMap((list) => list.map((v) => v.id)),
);

const kindOf = (variant: string) => variant.split('.')[0] as SectionKind;
const allSections = (t: SiteTemplate): TemplateSection[] => [
  t.header,
  t.footer,
  ...t.pages.flatMap((p) => p.sections),
];

/** Every string a value holds, deep. */
function strings(value: unknown, out: string[] = []): string[] {
  if (typeof value === 'string') out.push(value);
  else if (Array.isArray(value)) value.forEach((v) => strings(v, out));
  else if (value && typeof value === 'object') Object.values(value).forEach((v) => strings(v, out));
  return out;
}

/** Every `{ kind, ... }` object a value holds, deep. */
function objects(value: unknown, out: Record<string, unknown>[] = []): Record<string, unknown>[] {
  if (Array.isArray(value)) value.forEach((v) => objects(v, out));
  else if (value && typeof value === 'object') {
    out.push(value as Record<string, unknown>);
    Object.values(value).forEach((v) => objects(v, out));
  }
  return out;
}

/** The largest a template's headings are drawn at Desktop, px (site-templates.md "Themes"): Display 96 (6rem),
 *  Heading 1 72, Heading 2 52, and Display 86 where Home's headline runs past 50 characters. */
const TYPE_CEILING = { display: 96, h1: 72, h2: 52, longHeadline: 50, longDisplay: 86 } as const;

// American spellings a British template would never use (whole words, any case).
const AMERICAN =
  /\b(color|colors|colored|favorite|favorites|center|centered|organize|organized|organization|behavior|neighbor|neighborhood|realize|realized|catalog|theater|jewelry|traveling|traveled|licensed to practice|program me|mom)\b/i;

describe('site templates', () => {
  it('offers at least forty, at least three in every category, with unique ids and names', () => {
    expect(SITE_TEMPLATES.length).toBeGreaterThanOrEqual(40);
    expect(new Set(SITE_TEMPLATES.map((t) => t.id)).size).toBe(SITE_TEMPLATES.length);
    expect(new Set(SITE_TEMPLATES.map((t) => t.name)).size).toBe(SITE_TEMPLATES.length);
    for (const c of SITE_TEMPLATE_CATEGORIES)
      expect(SITE_TEMPLATES.filter((t) => t.category === c).length, c).toBeGreaterThanOrEqual(3);
  });

  it('lists each category’s templates together, in the categories’ order', () => {
    const order = SITE_TEMPLATES.map((t) => SITE_TEMPLATE_CATEGORIES.indexOf(t.category));
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });

  it('gives no two templates the same look: palette, accent and heading face', () => {
    const looks = SITE_TEMPLATES.map((t) => {
      const theme = siteTemplateTheme(t);
      return { id: t.id, theme };
    });
    const palettes = new Map<string, string>();
    const faces = new Map<string, string>();
    for (const { id, theme } of looks) {
      const p = theme.palette;
      const palette = `${p.background}|${p.accent}`;
      expect(palettes.get(palette), `${id} shares its palette`).toBeUndefined();
      palettes.set(palette, id);
      const face = `${theme.type.heading}|${theme.type.body}|${p.accent}`;
      expect(faces.get(face), `${id} shares its type and accent`).toBeUndefined();
      faces.set(face, id);
    }
  });

  it('opens no two Home pages in one category with the same hero and picture, side by side in the picker', () => {
    const seen = new Map<string, string>();
    for (const t of SITE_TEMPLATES) {
      const hero = t.pages[0]!.sections[0]!;
      const art = JSON.stringify(hero.content).match(/"art":"([a-z-]+)"/)?.[1] ?? '';
      const key = `${t.category}|${hero.variant}|${art}`;
      expect(seen.get(key), `${t.id} looks like ${seen.get(key)}`).toBeUndefined();
      seen.set(key, t.id);
    }
  });

  it('gives no two templates the same label or blurb', () => {
    expect(new Set(SITE_TEMPLATES.map((t) => t.label.toLowerCase())).size).toBe(
      SITE_TEMPLATES.length,
    );
    expect(new Set(SITE_TEMPLATES.map((t) => t.blurb)).size).toBe(SITE_TEMPLATES.length);
  });

  describe.each(SITE_TEMPLATES.map((t) => [t.id, t] as const))('%s', (_, t) => {
    it('is listed, with a category, a label, a blurb and words to search by', () => {
      expect(SITE_TEMPLATE_CATEGORIES).toContain(t.category);
      expect(siteTemplate(t.id)).toBe(t);
      expect(t.blurb.length).toBeGreaterThan(40);
      expect(t.blurb.length).toBeLessThanOrEqual(140);
      expect(t.label.length).toBeLessThanOrEqual(32);
      expect(t.keywords.length).toBeGreaterThanOrEqual(4);
      for (const k of t.keywords) expect(k, k).toBe(k.toLowerCase());
    });

    it('keeps a dark-first theme free of the bands that turn its page light (hero.statement, header.bar, footer.big)', () => {
      // Those three paint their band in the text colour, which on a dark page is near white: a glaring slab.
      if (luminance(siteTemplateTheme(t).palette.background) >= 0.2) return;
      const used = [
        t.header.variant,
        t.footer.variant,
        ...t.pages.flatMap((p) => p.sections.map((s) => s.variant)),
      ];
      for (const v of ['hero.statement', 'header.bar', 'footer.big'])
        expect(used, v).not.toContain(v);
    });

    it('has a theme that passes the contrast check, light and dark, in faces and sizes the studio offers', () => {
      if (typeof t.theme === 'string') {
        expect(
          THEME_PRESETS.some((p) => p.id === t.theme),
          t.theme,
        ).toBe(true);
        return;
      }
      const theme = siteTemplateTheme(t);
      expect(t.look?.trim(), 'an own theme has a name').toBeTruthy();
      expect(theme.preset, 'an own theme names no preset').toBeUndefined();
      expect(theme.dark, 'an own theme has its own dark pair').toBeDefined();
      for (const [mode, palette] of [
        ['light', theme.palette],
        ['dark', darkPalette(theme)],
      ] as const) {
        for (const r of checkPalette(palette))
          expect(r.pass, `${mode}: ${r.label} is ${r.ratio.toFixed(2)}`).toBe(true);
      }
      expect(isSiteFont(theme.type.heading), theme.type.heading).toBe(true);
      expect(isBodyFont(theme.type.body), theme.type.body).toBe(true);
      expect(theme.type.scale).toBeGreaterThanOrEqual(SCALE_MIN);
      expect(theme.type.scale).toBeLessThanOrEqual(SCALE_MAX);
      expect(theme.type.baseSize).toBeGreaterThanOrEqual(BASE_SIZE_MIN);
      expect(theme.type.baseSize).toBeLessThanOrEqual(BASE_SIZE_MAX);
      expect(theme.type.headingWeight).toBeGreaterThanOrEqual(400);
      expect(theme.type.headingWeight).toBeLessThanOrEqual(900);
    });

    it('sizes its headings to its words: no giant display type, and a long headline smaller still', () => {
      const theme = siteTemplateTheme(t);
      const size = (id: 'display' | 'h1' | 'h2') => textStyleSpec(theme, id).desktop;
      expect(size('display'), 'Display at Desktop').toBeLessThanOrEqual(TYPE_CEILING.display);
      expect(size('h1'), 'Heading 1 at Desktop').toBeLessThanOrEqual(TYPE_CEILING.h1);
      expect(size('h2'), 'Heading 2 at Desktop').toBeLessThanOrEqual(TYPE_CEILING.h2);
      const headline = t.pages[0]!.sections[0]!.content.heading ?? '';
      if (headline.length > TYPE_CEILING.longHeadline)
        expect(size('display'), `"${headline}" at Desktop`).toBeLessThanOrEqual(
          TYPE_CEILING.longDisplay,
        );
    });

    it('names only library variants, a header and a footer', () => {
      expect(kindOf(t.header.variant)).toBe('header');
      expect(kindOf(t.footer.variant)).toBe('footer');
      for (const s of allSections(t)) expect(VARIANT_IDS.has(s.variant), s.variant).toBe(true);
    });

    it('renders each page with one h1 and within the 60 KB page budget (HTML and CSS)', () => {
      const site = buildSiteFromTemplate(t);
      for (const page of site.pages) {
        const out = renderSitePage(site, page.id);
        expect((out.html.match(/<h1[\s>]/g) ?? []).length, page.route).toBeLessThanOrEqual(1);
        const kb =
          (new TextEncoder().encode(out.html).length + new TextEncoder().encode(out.css).length) /
          1024;
        // 56 here leaves room under the 60 KB budget for the self-hosted font CSS the static build adds, which lists only
        // the weights a site uses (siteFontWeights): under 3 KB for two faces.
        expect(kb, `${t.id} ${page.route}`).toBeLessThan(56);
      }
    });

    it('builds a site whose routes all pass, Home first and two to five pages after it', () => {
      const site = buildSiteFromTemplate(t);
      expect(site.pages.length).toBe(t.pages.length);
      expect(t.pages.length).toBeGreaterThanOrEqual(3);
      expect(t.pages.length).toBeLessThanOrEqual(6);
      expect(site.pages[0]!.route).toBe('/');
      expect(kindOf(t.pages[0]!.sections[0]!.variant), 'Home opens with a hero').toBe('hero');
      expect(site.pages.filter((p) => p.route === '/')).toHaveLength(1);
      expect([...checkRoutes(site.pages)]).toEqual([]);
      expect(site.settings.template).toBe(t.id);
    });

    it('gives every page a title, description and at least three sections, never one variant twice running', () => {
      expect(new Set(t.pages.map((p) => p.key)).size).toBe(t.pages.length);
      for (const p of t.pages) {
        expect(p.title, p.key).toBeTruthy();
        expect(p.description?.length ?? 0, p.key).toBeGreaterThan(50);
        expect(p.sections.length, p.key).toBeGreaterThanOrEqual(3);
        p.sections.forEach((s, i) => {
          if (i > 0)
            expect(s.variant, `${p.key} section ${i}`).not.toBe(p.sections[i - 1]!.variant);
        });
      }
    });

    it('fills every part of a section its sample has, so no sample words leak in', () => {
      for (const s of allSections(t)) {
        const sample = SECTION_SAMPLES[kindOf(s.variant)] ?? {};
        // An eyebrow is optional: a section without one never takes the sample's (section-library.md "Content").
        for (const key of Object.keys(sample).filter((k) => k !== 'eyebrow')) {
          expect(
            s.content,
            `${s.variant} ${s.content.heading ?? s.content.brand ?? ''} lacks ${key}`,
          ).toHaveProperty(key);
        }
      }
    });

    it('describes every section picture and every gallery picture', () => {
      for (const s of allSections(t)) {
        if (s.content.image)
          expect(s.content.image.alt?.trim(), `${s.variant} ${s.content.heading}`).toBeTruthy();
        if (kindOf(s.variant) === 'gallery')
          for (const item of s.content.items ?? [])
            expect(item.image?.alt?.trim(), `${s.variant} ${item.title}`).toBeTruthy();
      }
    });

    it('has no placeholder text, em dashes or American spellings', () => {
      for (const text of strings(t)) {
        expect(text.toLowerCase(), text).not.toContain('lorem');
        expect(text, text).not.toContain('\u2014');
        expect(text, text).not.toMatch(AMERICAN);
      }
    });

    it('links only to pages it has, and uses known art and icons', () => {
      const keys = new Set(t.pages.map((p) => p.key));
      for (const o of objects(t)) {
        if (o.kind === 'page') {
          expect(String(o.pageId).startsWith('@'), String(o.pageId)).toBe(true);
          expect(keys.has(String(o.pageId).slice(1)), String(o.pageId)).toBe(true);
        }
        if ('art' in o) expect(ART_KINDS as readonly unknown[]).toContain(o.art);
        if ('icon' in o) expect(SITE_ICON_IDS).toContain(o.icon);
      }
    });
  });
});

describe('a site template as a link', () => {
  it('is made by /new?template=<id>, an id no template kind shares', () => {
    for (const t of SITE_TEMPLATES) {
      expect(siteTemplateCreateHref(t.id)).toBe(`/new?template=${t.id}`);
      // /new reads a site template's id before a kind's, so a kind of the same name could never be made by link.
      expect(templateKindOf(t.id), t.id).toBeNull();
      expect(t.id).toMatch(/^[a-z][a-z-]*$/);
    }
  });
});
