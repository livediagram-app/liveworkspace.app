// A whole page (docs/specs/030-site/site-model.md "Rendering"): the header, the page's sections and the footer inside
// the page root, with every rule they need, the faces to load and the page's title and description. The editor's
// frames and the static build both call this.
import {
  articlesForPostPage,
  isConnected,
  isConnectedKind,
  postsBase,
  type ConnectedSectionKind,
} from './connected';
import { connectedCss, contactFormCss } from './connected-css';
import { isContactForm } from './contact';
import { postHtml } from './connected-html';
import { siteFontsHref } from './site-fonts';
import { darkScope } from './dark-scope';
import { conceptCss } from './concept-graphic';
import { isDark } from './colour';
import { designCss, designFillsIn, type SiteDesignFill } from './site-designs';
import { animationCss, treeAnimates } from './animation';
import { LINKED_ITEM_MARK } from './item-link';
import { PICTURE_MARK } from './pictures';
import { treeHasLogos } from './render-logo';
import { treeHasMedia } from './render-media';
import { atMost, baseCss, BASE_LAYER, ROOT_CLASS, sectionCss, textStylesCss } from './render-css';
import { escapeHtml, renderSectionHtml, type RenderOptions } from './render-html';
import { HOME_ROUTE } from './routes';
import {
  bandDarkVariables,
  darkPalette,
  paletteVariables,
  themeFonts,
  themeVariables,
} from './theme';
import { stickyHeaderCss } from './sticky-header';
import { sectionRoot } from './tree';
import {
  SITE_FOOTER,
  SITE_HEADER,
  isChromeSlot,
  type Site,
  type SiteSection,
  type SiteTheme,
} from './types';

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
 *  root's light variables are inline, so these are `!important` to win over them. A published page's build hoists that
 *  inline style into a class rule that is `!important` too (site-build's hoist), so the published rules are written
 *  `html .ls-site`: one step more specific than the hoisted class, they win wherever it lands in the sheet. */
export function darkModeCss(theme: SiteTheme, options: { editor?: boolean } = {}): string {
  const dark = darkScope(theme, options);
  if (!dark) return '';
  const decls = `${Object.entries(paletteVariables(darkPalette(theme)))
    .map(([k, v]) => `${k}:${v}!important`)
    .join(';')};color-scheme:dark`;
  const rule = dark(decls);
  // With the visitor's system, the page offers both schemes.
  return !options.editor && theme.darkMode === 'system'
    ? `.${ROOT_CLASS}{color-scheme:light dark}${rule}`
    : rule;
}

/** A header band in the text colour (the Bar header, `.ls-hd-band`) where the palette drawn is dark (section-library.md
 *  "Header"): the theme's surface with the text colour, never a light strip over a dark page, and the page's own accent
 *  again (the band's would be picked for a dark band). Always for a theme whose own palette is dark; under the dark
 *  palette's scope otherwise. */
const HEADER_BAND_DARK =
  'background:var(--ls-surface);color:var(--ls-text);--ls-accent:inherit;--ls-accent-ink:inherit;--ls-at:inherit;--ls-atl:inherit';
export function headerBandCss(theme: SiteTheme, options: { editor?: boolean } = {}): string {
  if (isDark(theme.palette.background)) return `.${ROOT_CLASS} .ls-hd-band{${HEADER_BAND_DARK}}`;
  return darkScope(theme, options)?.(HEADER_BAND_DARK, '.ls-hd-band') ?? '';
}

/** A band in the text colour (a Statement hero, a Big footer, an Inset Card) where the dark palette is drawn on a light
 *  theme (theme-studio.md "Dark Mode for Visitors"): its text and background colours swap to the dark palette's
 *  surface and text, so it stays a dark band with light words rather than turning into a near-white slab, and its
 *  accent is the dark palette's where that shows on the surface. A theme whose own palette is dark draws its bands as
 *  they are (sites.test.ts keeps them out of its templates). */
export function bandDarkCss(theme: SiteTheme, options: { editor?: boolean } = {}): string {
  if (isDark(theme.palette.background)) return '';
  const scope = darkScope(theme, options);
  if (!scope) return '';
  const decls = Object.entries(bandDarkVariables(darkPalette(theme)));
  return scope(decls.map(([k, v]) => `${k}:${v}`).join(';'), '.ls-band');
}

/** A Concept Graphic section's rules (section-library.md "Concept graphics"): its picture's width, and its dark
 *  picture under the theme's dark scope. */
export function conceptSectionCss(theme: SiteTheme, options: { editor?: boolean } = {}): string {
  return conceptCss(`.${ROOT_CLASS}`, darkScope(theme, options), atMost('phone'));
}

/** The rules every page of `site` shares (base, text styles and the dark palette). */
export function siteSharedCss(
  site: Pick<Site, 'theme'>,
  options: {
    motion: boolean;
    editor?: boolean;
    animation?: boolean;
    logos?: boolean;
    itemLinks?: boolean;
    pictures?: boolean;
    media?: boolean;
  },
): string {
  const dark = [
    darkModeCss(site.theme, { editor: options.editor }),
    headerBandCss(site.theme, options),
    bandDarkCss(site.theme, options),
  ]
    .filter(Boolean)
    .join('\n');
  // A node's own animations' rules, only where a node animates (animation.md "Rendering"); the editor's always.
  const anim = options.animation
    ? `\n${animationCss(site.theme, { root: `.${ROOT_CLASS}`, layer: BASE_LAYER })}`
    : '';
  return `${baseCss(options)}\n${textStylesCss(site.theme)}\n.${ROOT_CLASS}{--ls-body-size:${site.theme.type.baseSize}px}${dark ? `\n${dark}` : ''}${anim}`;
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

/** The article a post page draws, when `options.item` names one of its Articles section's. */
function postOf(site: Site, pageId: string, options: RenderOptions) {
  const section = articlesForPostPage(site, pageId);
  if (!section || options.item?.sectionId !== section.id) return null;
  const content = options.connected?.[section.id];
  if (
    !content ||
    typeof content !== 'object' ||
    !('kind' in content) ||
    content.kind !== 'articles'
  )
    return null;
  const article = content.articles.find((a) => a.id === options.item!.itemId);
  const list = site.pages.find((p) => p.id === section.pageId);
  return article ? { section, article, listHref: list?.route ?? null } : null;
}

export function renderSitePage(
  site: Site,
  pageId: string,
  options: RenderOptions = {},
): RenderedPage {
  const page = site.pages.find((p) => p.id === pageId);
  // A docs page beyond the front one draws only its Docs section between the header and the footer.
  const docsItem = options.item
    ? site.sections.find(
        (s) => s.id === options.item!.sectionId && s.kind === 'docs' && s.pageId === pageId,
      )
    : undefined;
  const sections = pageSections(site, pageId).filter(
    (s) => !docsItem || s === docsItem || isChromeSlot(s.pageId),
  );
  const opts = { ...options, pageId };
  const post = postOf(site, pageId, options);
  // One `<h1>` a page: the post's title on a post, else in its first section after the header (the hero).
  const first = post ? undefined : sections.find((s) => !isChromeSlot(s.pageId));
  // One outline for the whole page, so its sections' headings never skip a level and it keeps one `<h1>` (a post's is
  // its title, drawn in postHtml).
  const outline = post ? { last: 1, h1: true } : { last: 0, h1: false };
  // The header and footer keep their own, under the page's `<h1>`: their words never take it.
  const drawn = sections.map((s) =>
    isChromeSlot(s.pageId)
      ? renderSectionHtml(site, s, { ...opts, h1: false })
      : renderSectionHtml(site, s, { ...opts, h1: s === first, outline }),
  );
  if (post) {
    const at = sections.findIndex((s) => s.pageId !== SITE_HEADER);
    drawn.splice(
      at < 0 ? drawn.length : at,
      0,
      postHtml(post.section, post.article, {
        editor: !!options.editor,
        postsBase: postsBase(site, post.section),
        listHref: post.listHref,
      }),
    );
  }
  const body = drawn.join('');
  const seen = new Set<string>();
  const shared = siteSharedCss(site, {
    motion: site.theme.motion !== 'none',
    editor: options.editor,
    animation: sections.some((s) => treeAnimates(sectionRoot(site, s))),
    logos: sections.some((s) => treeHasLogos(sectionRoot(site, s))),
    itemLinks: body.includes(LINKED_ITEM_MARK),
    pictures: PICTURE_MARK.test(body),
    media: sections.some((s) => treeHasMedia(sectionRoot(site, s))),
  });
  const own: string[] = [];
  const kinds = new Set<ConnectedSectionKind>(post ? ['articles'] : []);
  const designs = new Map<string, SiteDesignFill>();
  for (const s of sections) {
    if (isConnectedKind(s.kind)) kinds.add(s.kind);
    const root = sectionRoot(site, s);
    // A component's tree is shared by every section that shows it: its rules once.
    if (seen.has(root.id)) continue;
    seen.add(root.id);
    own.push(sectionCss(root, s.variant));
    designFillsIn(root, designs);
  }
  // The Design backgrounds' pictures, in the theme's colours (site-designs.ts).
  const designRules = designCss(site.theme, designs.values(), {
    editor: options.editor,
    motion: site.theme.motion !== 'none',
  });
  // A Concept Graphic's picture, only on a page that shows one (concept-graphic.ts).
  const concepts = sections.some((s) => s.kind === 'concept')
    ? conceptSectionCss(site.theme, { editor: options.editor })
    : '';
  // A published Contact form's messages (contact.ts).
  const contact =
    !options.editor && sections.some((s) => isContactForm(site, s)) ? contactFormCss() : '';
  const header = sections.find((s) => s.pageId === SITE_HEADER);
  const css = [
    shared,
    connectedCss(kinds),
    // A header that stays in view, only on a site that has one (sticky-header.ts).
    header
      ? stickyHeaderCss(sectionRoot(site, header), {
          editor: options.editor,
          columns: kinds.has('docs') || kinds.has('form'),
        })
      : '',
    concepts,
    contact,
    designRules,
    compactNodeCss(own.join('\n')),
  ].filter(Boolean);
  const fonts = themeFonts(site.theme);
  const name = site.settings.name.trim();
  const docs = docsPageOf(sections, options);
  const ownTitle = post?.article.title ?? docs?.title ?? page?.title;
  const title =
    !page || (page.route === HOME_ROUTE && !docs) || !name
      ? ownTitle || name
      : `${ownTitle} | ${name}`;
  return {
    html: `${rootOpenTag(site.theme, '', site.settings.language)}${body}</div>`,
    css: css.join('\n'),
    fonts,
    fontsHref: siteFontsHref(site),
    title: title || 'Untitled Site',
    description:
      post?.article.excerpt ??
      docs?.description ??
      page?.seo?.description ??
      site.settings.description ??
      '',
  };
}

/** The docs page a page draws when `options.item` names one of its Docs section's pages. */
function docsPageOf(sections: readonly SiteSection[], options: RenderOptions) {
  const section = sections.find((s) => s.id === options.item?.sectionId);
  if (!section || !isConnected(section) || section.kind !== 'docs') return null;
  const content = options.connected?.[section.id];
  if (!content || typeof content !== 'object' || !('kind' in content) || content.kind !== 'docs')
    return null;
  return content.pages.find((p) => p.id === options.item!.itemId) ?? null;
}
