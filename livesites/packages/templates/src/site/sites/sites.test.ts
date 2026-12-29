// Site templates (docs/specs/030-site/section-library.md "Site templates"): every template builds, routes and links
// hold, and its words are its own.
import { describe, expect, it } from 'vitest';
import {
  ART_KINDS,
  SITE_ICON_IDS,
  THEME_PRESETS,
  checkRoutes,
  renderSitePage,
  type SectionKind,
} from '@livesites/design/site';
import {
  SITE_TEMPLATE_CATEGORIES,
  buildSiteFromTemplate,
  type SiteTemplate,
  type TemplateSection,
} from '../site-template';
import { SECTION_SAMPLES } from '../section-samples';
import { templateKindOf } from '../../templates';
import { SITE_TEMPLATES, siteTemplate, siteTemplateCreateHref } from './index';

/** The variants templates may name, by kind. */
const VARIANTS: Record<string, readonly string[]> = {
  hero: ['split', 'centred', 'statement', 'panel'],
  header: ['classic', 'centred', 'bar'],
  footer: ['simple', 'columns', 'big'],
  features: ['grid', 'list', 'alternating', 'cards'],
  work: ['grid', 'index', 'feature', 'carousel'],
  text: ['prose', 'split', 'image', 'quote'],
  gallery: ['grid', 'mosaic', 'strip'],
  testimonials: ['cards', 'single', 'columns'],
  team: ['grid', 'list', 'cards'],
  pricing: ['cards', 'table', 'simple'],
  faq: ['list', 'grid', 'stacked'],
  contact: ['split', 'form', 'details'],
  cta: ['band', 'centred', 'split'],
  logos: ['row', 'grid', 'band'],
  stats: ['row', 'cards', 'split'],
};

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

describe('site templates', () => {
  it('offers at least six, with unique ids, known categories and themes', () => {
    expect(SITE_TEMPLATES.length).toBeGreaterThanOrEqual(6);
    expect(new Set(SITE_TEMPLATES.map((t) => t.id)).size).toBe(SITE_TEMPLATES.length);
    expect(new Set(SITE_TEMPLATES.map((t) => t.name)).size).toBe(SITE_TEMPLATES.length);
    const themes = new Set(THEME_PRESETS.map((p) => p.id));
    for (const t of SITE_TEMPLATES) {
      expect(SITE_TEMPLATE_CATEGORIES).toContain(t.category);
      expect(themes.has(t.theme), `${t.id} theme ${t.theme}`).toBe(true);
      expect(siteTemplate(t.id)).toBe(t);
      expect(t.blurb.length).toBeGreaterThan(20);
    }
  });

  describe.each(SITE_TEMPLATES.map((t) => [t.id, t] as const))('%s', (_, t) => {
    it('names only library variants, a header and a footer', () => {
      expect(kindOf(t.header.variant)).toBe('header');
      expect(kindOf(t.footer.variant)).toBe('footer');
      for (const s of allSections(t)) {
        const [kind, name] = s.variant.split('.');
        expect(VARIANTS[kind!], s.variant).toContain(name);
      }
    });

    it('renders each page with one h1 and within the 60 KB page budget (HTML and CSS)', () => {
      const site = buildSiteFromTemplate(t);
      for (const page of site.pages) {
        const out = renderSitePage(site, page.id);
        expect((out.html.match(/<h1[\s>]/g) ?? []).length, page.route).toBeLessThanOrEqual(1);
        const kb =
          (new TextEncoder().encode(out.html).length + new TextEncoder().encode(out.css).length) /
          1024;
        // 54 here leaves room under the 60 KB budget for the self-hosted font CSS the static build adds.
        expect(kb, `${t.id} ${page.route}`).toBeLessThan(54);
      }
    });

    it('builds a site whose routes all pass', () => {
      const site = buildSiteFromTemplate(t);
      expect(site.pages.length).toBe(t.pages.length);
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
        for (const key of Object.keys(sample)) {
          expect(
            s.content,
            `${s.variant} ${s.content.heading ?? s.content.brand ?? ''} lacks ${key}`,
          ).toHaveProperty(key);
        }
      }
    });

    it('has no placeholder text or em dashes', () => {
      for (const text of strings(t)) {
        expect(text.toLowerCase(), text).not.toContain('lorem');
        expect(text, text).not.toContain('\u2014');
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
