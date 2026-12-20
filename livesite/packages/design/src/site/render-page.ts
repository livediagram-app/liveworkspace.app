// A whole page (docs/specs/030-site/site-model.md "Rendering"): the header, the page's sections and the footer inside
// the page root, with every rule they need, the faces to load and the page's title and description. The editor's
// frames and the static build both call this.
import { googleFontsHref } from './fonts';
import { baseCss, ROOT_CLASS, sectionCss, textStylesCss } from './render-css';
import { escapeHtml, renderSectionHtml, sectionRoot, type RenderOptions } from './render-html';
import { HOME_ROUTE } from './routes';
import { themeFonts, themeVariables } from './theme';
import { SITE_FOOTER, SITE_HEADER, type Site, type SiteSection, type SiteTheme } from './types';

export type RenderedPage = {
  /** The page's body: one `.ls-site` root holding the header, the sections and the footer. */
  html: string;
  /** Every rule the body needs: the shared rules, the theme's text styles and each section's. */
  css: string;
  /** The theme's faces (SITE_FONTS ids) and the stylesheet that loads them. */
  fonts: string[];
  fontsHref: string;
  /** The browser tab's title and the meta description. */
  title: string;
  description: string;
};

/** The sections drawn on a page, in order: the header, the page's own, the footer. */
export function pageSections(site: Pick<Site, 'sections'>, pageId: string): SiteSection[] {
  const header = site.sections.filter((s) => s.pageId === SITE_HEADER);
  const own = site.sections.filter((s) => s.pageId === pageId);
  const footer = site.sections.filter((s) => s.pageId === SITE_FOOTER);
  return [...header.slice(0, 1), ...own, ...footer.slice(0, 1)];
}

/** The page root's opening tag, its theme as custom properties on it. */
export function rootOpenTag(theme: SiteTheme, extraClass = ''): string {
  const vars = Object.entries(themeVariables(theme))
    .map(([k, v]) => `${k}:${v}`)
    .join(';');
  return `<div class="${ROOT_CLASS}${extraClass ? ` ${extraClass}` : ''}" style="${escapeHtml(vars)}">`;
}

/** The rules every page of `site` shares (base and text styles). */
export function siteSharedCss(site: Pick<Site, 'theme'>, options: { motion: boolean }): string {
  return `${baseCss(options)}\n${textStylesCss(site.theme)}\n.${ROOT_CLASS}{--ls-body-size:${site.theme.type.baseSize}px}`;
}

export function renderSitePage(
  site: Site,
  pageId: string,
  options: RenderOptions = {},
): RenderedPage {
  const page = site.pages.find((p) => p.id === pageId);
  const sections = pageSections(site, pageId);
  const opts = { ...options, pageId };
  const body = sections.map((s) => renderSectionHtml(site, s, opts)).join('');
  const seen = new Set<string>();
  const css = [siteSharedCss(site, { motion: !options.editor && site.theme.motion !== 'none' })];
  for (const s of sections) {
    const root = sectionRoot(site, s);
    // A component's tree is shared by every section that shows it: its rules once.
    if (seen.has(root.id)) continue;
    seen.add(root.id);
    css.push(sectionCss(root));
  }
  const fonts = themeFonts(site.theme);
  const name = site.settings.name.trim();
  const title =
    !page || page.route === HOME_ROUTE || !name ? page?.title || name : `${page.title} | ${name}`;
  return {
    html: `${rootOpenTag(site.theme)}${body}</div>`,
    css: css.join('\n'),
    fonts,
    fontsHref: googleFontsHref(fonts),
    title: title || 'Untitled Site',
    description: page?.seo?.description ?? site.settings.description ?? '',
  };
}
