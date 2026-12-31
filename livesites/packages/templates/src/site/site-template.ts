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
  type SiteTheme,
  type SiteLink,
  type SitePage,
  type SiteSection,
} from '@livesites/design/site';
import type { SectionContent } from './section-content';
import { buildSection } from './section-library';
import { TEMPLATE_TRANSITIONS } from './sites/template-transitions';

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

/** The Start a Site gallery's groups, in its category rail's order after All (docs/specs/030-site/site-templates.md
 *  "Categories"): who the site is for, as they would name their trade. */
export const SITE_TEMPLATE_CATEGORIES = [
  'Food & Drink',
  'Local Services',
  'Health & Wellness',
  'Shops & Makers',
  'Creative',
  'Business',
  'Events',
  'Community',
  'Property & Travel',
  'Personal',
] as const;
export type SiteTemplateCategory = (typeof SITE_TEMPLATE_CATEGORIES)[number];

/** A category's id, as links, the agents' catalogue and the marketing hub name it: "Food & Drink" is `food-drink`. */
export const siteTemplateCategoryId = (category: string): string =>
  category
    .toLowerCase()
    .replace(/&/g, ' ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

export type SiteTemplate = {
  id: string;
  /** The site's name, and the template's title in the gallery ("Harbour & Hearth"). */
  name: string;
  /** What it is for, in the gallery ("Bakery or cafe"). */
  label: string;
  /** One sentence on what it holds. */
  blurb: string;
  category: SiteTemplateCategory;
  /** Other words people search for it by in Start a Site ("cafe", "sourdough", "coffee shop"), lower case. */
  keywords: readonly string[];
  /** A THEME_PRESETS id, or a whole theme of its own (`templateTheme`, ./sites/theme-kit.ts). */
  theme: string | SiteTheme;
  /** Its own theme's name, one or two words ("Copper Night"), where the marketing page names a preset's. */
  look?: string;
  description: string;
  header: TemplateSection;
  footer: TemplateSection;
  pages: TemplatePage[];
};

/** The theme a template's site starts in: its own with its page transition (TEMPLATE_TRANSITIONS), or a copy of the
 *  preset it names, the preset's transition with it. */
export function siteTemplateTheme(t: Pick<SiteTemplate, 'theme'> & { id?: string }): SiteTheme {
  if (typeof t.theme === 'string')
    return structuredClone(themePreset(t.theme)?.theme ?? defaultSiteTheme());
  const theme = structuredClone(t.theme);
  const own = t.id ? TEMPLATE_TRANSITIONS[t.id] : undefined;
  if (own && !theme.transition && own.transition !== 'none') {
    theme.transition = own.transition;
    if (own.speed && own.speed !== 'standard') theme.transitionSpeed = own.speed;
  }
  return theme;
}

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

/** A new site's header stays in view (section-library.md "A header that stays in view"). */
const NEW_HEADER = { sticky: true } as const;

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
    build({ ...t.header, content: { ...t.header.content, look: NEW_HEADER } }, SITE_HEADER),
    ...t.pages.flatMap((p) => p.sections.map((s) => build(s, ids.get(p.key)!))),
    build(t.footer, SITE_FOOTER),
  ];
  return {
    v: 1,
    settings: { name: t.name, description: t.description, template: t.id },
    theme: siteTemplateTheme(t),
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
      {
        ...buildSection('header.classic', { brand: name, buttons: [], look: NEW_HEADER }),
        pageId: SITE_HEADER,
      },
      {
        ...buildSection('footer.simple', { brand: name, note: `\u00a9 ${name}`, items: [] }),
        pageId: SITE_FOOTER,
      },
    ],
  };
}

export { siteNodeId };
