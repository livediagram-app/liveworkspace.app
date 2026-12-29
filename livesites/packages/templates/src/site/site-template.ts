// Site templates (docs/specs/030-site/section-library.md "Site templates"): whole, multi-page websites in their own
// words, each a theme preset and pages of library sections with content. Start a Site's From a Template builds one
// (`buildSiteFromTemplate`); its pages, sections and words are then the person's to change.
import {
  SITE_FOOTER,
  SITE_HEADER,
  siteNodeId,
  themePreset,
  defaultSiteTheme,
  type Site,
  type SiteLink,
  type SitePage,
  type SiteSection,
} from '@livesites/design/site';
import type { SectionContent } from './section-content';
import { buildSection } from './section-library';

export type TemplateSection = { variant: string; content: SectionContent };

export type TemplatePage = {
  /** A key the template's own links name (`{ kind: 'page', pageId: '@menu' }` becomes the built page's id). */
  key: string;
  title: string;
  route: string;
  description?: string;
  /** Left out of the header's navigation. */
  hidden?: true;
  sections: TemplateSection[];
};

/** The Start a Site gallery's groups (one word each). */
export const SITE_TEMPLATE_CATEGORIES = [
  'Business',
  'Products',
  'Portfolios',
  'Events',
  'Blogs',
  'Personal',
] as const;
export type SiteTemplateCategory = (typeof SITE_TEMPLATE_CATEGORIES)[number];

export type SiteTemplate = {
  id: string;
  /** The site's name, and the template's title in the gallery ("Harbour & Hearth"). */
  name: string;
  /** What it is for, in the gallery ("Bakery or cafe"). */
  label: string;
  /** One sentence on what it holds. */
  blurb: string;
  category: SiteTemplateCategory;
  /** THEME_PRESETS id. */
  theme: string;
  description: string;
  header: TemplateSection;
  footer: TemplateSection;
  pages: TemplatePage[];
};

/** A template's page key as a link: `pageLink('menu')` in a template's content. */
export const pageLink = (key: string): SiteLink => ({ kind: 'page', pageId: `@${key}` });

/** Links in content that name a page key, pointed at the built page's id. */
function relink<T>(value: T, ids: Map<string, string>): T {
  if (Array.isArray(value)) return (value as unknown[]).map((v) => relink(v, ids)) as T;
  if (!value || typeof value !== 'object') return value;
  const o = value as Record<string, unknown>;
  if (o.kind === 'page' && typeof o.pageId === 'string' && o.pageId.startsWith('@')) {
    const id = ids.get(o.pageId.slice(1));
    return (id ? { kind: 'page', pageId: id } : { kind: 'url', url: '/' }) as T;
  }
  return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, relink(v, ids)])) as T;
}

/** The site a template makes: its theme, pages, header, footer and sections, every id fresh. With `sample: false`
 *  no section takes its kind's sample words for what it leaves out. */
export function buildSiteFromTemplate(t: SiteTemplate, opts: { sample?: boolean } = {}): Site {
  const ids = new Map(t.pages.map((p) => [p.key, siteNodeId('p')]));
  const pages: SitePage[] = t.pages.map((p) => ({
    id: ids.get(p.key)!,
    route: p.route,
    title: p.title,
    ...(p.description ? { seo: { description: p.description } } : {}),
    ...(p.hidden ? { nav: false as const } : {}),
  }));
  const build = (s: TemplateSection, pageId: string): SiteSection => ({
    ...buildSection(s.variant, relink(s.content, ids), opts),
    pageId,
  });
  const sections: SiteSection[] = [
    build(t.header, SITE_HEADER),
    ...t.pages.flatMap((p) => p.sections.map((s) => build(s, ids.get(p.key)!))),
    build(t.footer, SITE_FOOTER),
  ];
  return {
    v: 1,
    settings: { name: t.name, description: t.description, template: t.id },
    theme: structuredClone(themePreset(t.theme)?.theme ?? defaultSiteTheme()),
    pages,
    sections,
  };
}

/** A blank site: one empty home page, a header and a footer in the default theme. */
export function blankSite(name = 'Untitled Site'): Site {
  const home = siteNodeId('p');
  return {
    v: 1,
    settings: { name },
    theme: defaultSiteTheme(),
    pages: [{ id: home, route: '/', title: 'Home' }],
    sections: [
      { ...buildSection('header.classic', { brand: name, buttons: [] }), pageId: SITE_HEADER },
      {
        ...buildSection('footer.simple', { brand: name, note: `\u00a9 ${name}`, items: [] }),
        pageId: SITE_FOOTER,
      },
    ],
  };
}

export { siteNodeId };
