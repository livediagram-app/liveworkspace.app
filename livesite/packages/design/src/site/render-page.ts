// A whole page (docs/specs/030-site/site-model.md "Rendering"): the header, the page's sections and the footer inside
// the page root, with every rule they need, the faces to load and the page's title and description. The editor's
// frames and the static build both call this.
import { googleFontsHref } from './fonts';
import { baseCss, ROOT_CLASS, sectionCss, textStylesCss } from './render-css';
import { escapeHtml, renderSectionHtml, sectionRoot, type RenderOptions } from './render-html';
import { HOME_ROUTE } from './routes';
import { darkPalette, paletteVariables, themeFonts, themeVariables } from './theme';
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

/** The class an editor frame's root takes to draw the site's dark palette (the frames' light and dark switch). */
export const DARK_CLASS = 'ls-dark';

/** The page root's opening tag, its theme as custom properties on it, in the site's language (`lang`, so the browser
 *  hyphenates its words by that language's rules). */
export function rootOpenTag(theme: SiteTheme, extraClass = '', lang = 'en-GB'): string {
  const vars = Object.entries(themeVariables(theme))
    .map(([k, v]) => `${k}:${v}`)
    .join(';');
  return `<div class="${ROOT_CLASS}${extraClass ? ` ${extraClass}` : ''}" lang="${escapeHtml(lang)}" style="${escapeHtml(vars)}">`;
}

/** Dark Mode for Visitors (docs/specs/030-site/theme-studio.md): the dark palette's variables over the root's own. A
 *  published page follows the visitor's system (`prefers-color-scheme`) or is always dark; an editor frame draws it
 *  only while its root has DARK_CLASS, whatever the editor's own scheme. Empty when the theme's dark mode is off. The
 *  root's light variables are inline, so these are `!important` to win over them. */
export function darkModeCss(theme: SiteTheme, options: { editor?: boolean } = {}): string {
  const mode = theme.darkMode ?? 'off';
  if (mode === 'off') return '';
  const decls = `${Object.entries(paletteVariables(darkPalette(theme)))
    .map(([k, v]) => `${k}:${v}!important`)
    .join(';')};color-scheme:dark`;
  if (options.editor) return `.${ROOT_CLASS}.${DARK_CLASS}{${decls}}`;
  if (mode === 'always') return `.${ROOT_CLASS}{${decls}}`;
  return `.${ROOT_CLASS}{color-scheme:light dark}@media (prefers-color-scheme: dark){.${ROOT_CLASS}{${decls}}}`;
}

/** The rules every page of `site` shares (base, text styles and the dark palette). */
export function siteSharedCss(
  site: Pick<Site, 'theme'>,
  options: { motion: boolean; editor?: boolean },
): string {
  const dark = darkModeCss(site.theme, { editor: options.editor });
  return `${baseCss(options)}\n${textStylesCss(site.theme)}\n.${ROOT_CLASS}{--ls-body-size:${site.theme.type.baseSize}px}${dark ? `\n${dark}` : ''}`;
}

const NODE_RULE = /^(\.n-[\w-]+)\{([^{}]*)\}$/;
const QUERY_BLOCK = /^@container ([^{]+)\{(.*)\}$/;

/** The page's node rules with every repeated declaration block written once for all its selectors, and each width's
 *  overrides gathered into one block after every base rule (each node has one base rule, so an override still comes
 *  after its own base, and the wider width before the narrower). A page's CSS is a third the size for it; what any
 *  node gets is unchanged. Lines it does not recognise stay as they are, in place. */
export function compactNodeCss(css: string): string {
  const base = new Map<string, string[]>();
  const queries = new Map<string, Map<string, string[]>>();
  const kept: string[] = [];
  const queryLines: string[] = [];
  const add = (into: Map<string, string[]>, sel: string, decls: string) => {
    const list = into.get(decls);
    if (list) list.push(sel);
    else into.set(decls, [sel]);
  };
  for (const line of css.split('\n')) {
    const rule = NODE_RULE.exec(line);
    if (rule) {
      add(base, rule[1]!, rule[2]!);
      continue;
    }
    if (line.startsWith('@')) queryLines.push(line);
    else if (line) kept.push(line);
  }
  // The width overrides merge only when every one is plain node rules; else they stay as written, in order.
  let mergeable = true;
  for (const line of queryLines) {
    const q = QUERY_BLOCK.exec(line);
    const inner = q?.[2]?.match(/\.n-[\w-]+\{[^{}]*\}/g);
    if (!q || !inner || inner.join('') !== q[2]) {
      mergeable = false;
      break;
    }
    const into = queries.get(q[1]!) ?? new Map<string, string[]>();
    queries.set(q[1]!, into);
    for (const r of inner) {
      const m = NODE_RULE.exec(r)!;
      add(into, m[1]!, m[2]!);
    }
  }
  const write = (rules: Map<string, string[]>) =>
    [...rules].map(([decls, sels]) => `${sels.join(',')}{${decls}}`).join('');
  const out = [...kept, write(base)];
  if (!mergeable) return [...out, ...queryLines].filter(Boolean).join('\n');
  // Widest first: a narrower width's override wins where both apply.
  const order = [...queries.keys()].sort((a, b) => widthOf(b) - widthOf(a));
  for (const q of order) out.push(`@container ${q}{${write(queries.get(q)!)}}`);
  return out.filter(Boolean).join('\n');
}

const widthOf = (query: string) => Number(/max-width:\s*(\d+)/.exec(query)?.[1] ?? 0);

export function renderSitePage(
  site: Site,
  pageId: string,
  options: RenderOptions = {},
): RenderedPage {
  const page = site.pages.find((p) => p.id === pageId);
  const sections = pageSections(site, pageId);
  const opts = { ...options, pageId };
  // One `<h1>` a page: in its first section after the header (the hero, where there is one).
  const first = sections.find((s) => s.pageId !== SITE_HEADER && s.pageId !== SITE_FOOTER);
  const body = sections
    .map((s) => renderSectionHtml(site, s, { ...opts, h1: s === first }))
    .join('');
  const seen = new Set<string>();
  const shared = siteSharedCss(site, {
    motion: !options.editor && site.theme.motion !== 'none',
    editor: options.editor,
  });
  const own: string[] = [];
  for (const s of sections) {
    const root = sectionRoot(site, s);
    // A component's tree is shared by every section that shows it: its rules once.
    if (seen.has(root.id)) continue;
    seen.add(root.id);
    own.push(sectionCss(root));
  }
  const css = [shared, compactNodeCss(own.join('\n'))];
  const fonts = themeFonts(site.theme);
  const name = site.settings.name.trim();
  const title =
    !page || page.route === HOME_ROUTE || !name ? page?.title || name : `${page.title} | ${name}`;
  return {
    html: `${rootOpenTag(site.theme, '', site.settings.language)}${body}</div>`,
    css: css.join('\n'),
    fonts,
    fontsHref: googleFontsHref(fonts),
    title: title || 'Untitled Site',
    description: page?.seo?.description ?? site.settings.description ?? '',
  };
}
