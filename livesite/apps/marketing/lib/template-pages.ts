import { ctaHref, type CtaSource } from '@livesite/api-schema';
import { SITE_TEMPLATE_CATEGORIES } from '@livesite/templates/site';
import { siteTemplateCreateHref } from '@livesite/templates/site/link';
import { SITE_URL } from '@livesite/ui';
import {
  relatedTemplates,
  templateComparison,
  templateGroups,
  templatePageOf,
  templatePages,
  templateSitemap,
  type TemplatePage,
  type TemplatePictureOf,
} from '@liveworkspace/marketing-site/lib/template-pages';
import { COMPARISONS } from './alternatives';
import { categoryIdOf, galleryTemplates } from './template-gallery';
import { TEMPLATE_COPY } from './template-copy';
import { TEMPLATE_SHOT_SIZE, templateShot, templateShotSrcSet } from './template-shots';

// livesite's template pages (docs/specs/019-marketing/marketing-site.md "Template pages"): one per site template, at
// its id, in Start a Site's category order, with its own copy (lib/template-copy.ts) and its real home page for a
// picture (lib/template-shots.ts). The pages themselves are @liveworkspace/marketing-site's; this feeds them.

export const PRODUCT = 'livesite';
export const NOUN = 'website';

export const TEMPLATE_PAGES: readonly TemplatePage[] = templatePages(
  galleryTemplates(),
  (t) => ({
    kind: t.id,
    title: t.title,
    line: t.blurb,
    categories: [{ id: t.categoryId, label: t.category }],
  }),
  TEMPLATE_COPY,
  SITE_TEMPLATE_CATEGORIES.map(categoryIdOf),
);

/** Every template's picture: its home page at Desktop, a photograph (never re-lit in dark). */
export const templatePicture: TemplatePictureOf = (id) => ({
  src: templateShot(id, 'desktop-640'),
  srcSet: templateShotSrcSet(id),
  ...TEMPLATE_SHOT_SIZE.desktop,
});

export const TEMPLATE_GROUPS = templateGroups(TEMPLATE_PAGES);

export const templatePage = (id: string) => templatePageOf(TEMPLATE_PAGES, id);

export const relatedTo = (page: TemplatePage) => relatedTemplates(page, TEMPLATE_PAGES);

/** Use this template: the site made straight away from it, counted under the page's slot. */
export const templateUseHref = (id: string, source: Extract<CtaSource, `Template.${string}`>) =>
  ctaHref(siteTemplateCreateHref(id), source);

// The comparison that fits each category: Webflow, the builder people most often weigh against livesite, for every
// site template's category.
const COMPARISON_BY_CATEGORY: Readonly<Record<string, string>> = Object.fromEntries(
  SITE_TEMPLATE_CATEGORIES.map((c) => [categoryIdOf(c), 'webflow']),
);

export const comparisonFor = (page: TemplatePage) =>
  templateComparison(page, COMPARISON_BY_CATEGORY, COMPARISONS.alternatives);

/** How it works: from this page to working on it. */
export const TEMPLATE_STEPS = [
  'Press Use this template: a new site opens with every page, its words and its look in place.',
  'Change anything: the words, the pictures, the sections and the whole theme are yours.',
  'Publish it at a free address, or share the link and build it together live.',
] as const;

export const TEMPLATE_CLOSING_LEAD =
  'It opens as a new site with every page in place, free and ready to make your own.';

export const templatesSitemap = (now: Date) => templateSitemap(SITE_URL, TEMPLATE_PAGES, now);
