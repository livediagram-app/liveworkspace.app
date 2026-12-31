// The editor's render of a page, section by section (docs/specs/030-site/site-model.md "Rendering"): the same HTML and
// CSS the published site gets, cached per section so an edit renders only the section it changed and a theme change
// renders none (sections name the theme's variables, so its new values restyle them). Each render is measured
// (`performance.measure('livesites:render-section')`) so a slow section shows in a profile. A connected section also
// keys on what its source read (docs/specs/050-connected-content/blueprints/editor.md), so a read redraws only it; a
// post page draws its first post where the published site draws each one.
import {
  articlesForPostPage,
  conceptSectionCss,
  CONNECTED_KINDS,
  hasConceptDrawer,
  connectedCss,
  DARK_CLASS,
  designCss,
  designFillsIn,
  type SiteDesignFill,
  pageSections,
  postHtml,
  postsBase,
  type ConnectedState,
  type ConnectedSectionKind,
  renderSectionHtml,
  resolveProps,
  isChromeSlot,
  rootOpenTag,
  sectionCss,
  stickyHeaderCss,
  sectionRoot,
  siteSharedCss,
  type Breakpoint,
  type Site,
  type SiteNode,
  type SiteSection,
} from '@livesites/design/site';

export type RenderedSection = {
  id: string;
  kind: SiteSection['kind'];
  html: string;
  css: string;
  /** The breakpoints its Visibility switch hides it at, each with the display it has where shown: the canvas draws
   *  it there faded with a Hidden tag (site-editor.md "Visibility"), where Preview and the published page leave it
   *  out. */
  hiddenAt?: Partial<Record<Breakpoint, 'block' | 'flex'>>;
};

/** Where a section's root is switched off, and the display it would have there. */
function hiddenAtOf(root: SiteNode): RenderedSection['hiddenAt'] {
  let out: RenderedSection['hiddenAt'];
  for (const bp of ['desktop', 'tablet', 'phone'] as const) {
    const p = resolveProps(root, bp);
    if (p.hidden) (out ??= {})[bp] = p.tall ? 'flex' : 'block';
  }
  return out;
}

type Entry = {
  pages: Site['pages'];
  /** A Concept Graphic's picture is drawn in the theme's colours, and once its drawer is in. */
  theme: Site['theme'];
  drawn: boolean;
  components: Site['components'];
  pageId: string;
  /** Whether it held the page's one `<h1>` (its first section after the header). */
  h1: boolean;
  content: ConnectedState | undefined;
  out: RenderedSection;
};

export type ConnectedReads = Readonly<Record<string, ConnectedState>>;
const NO_READS: ConnectedReads = {};

const cache = new WeakMap<SiteSection, Entry>();
const OPTIONS = { editor: true } as const;

function renderSection(
  site: Site,
  section: SiteSection,
  pageId: string,
  connected: ConnectedReads,
  h1: boolean,
): RenderedSection {
  const hit = cache.get(section);
  const content = connected[section.id];
  // A header's links and a section's page links read the site's pages; a component's tree is the site's.
  if (
    hit &&
    hit.pageId === pageId &&
    hit.h1 === h1 &&
    hit.content === content &&
    hit.pages === site.pages &&
    hit.components === site.components &&
    (section.kind !== 'concept' || (hit.theme === site.theme && hit.drawn === hasConceptDrawer()))
  )
    return hit.out;
  const t0 = performance.now();
  const root = sectionRoot(site, section);
  const out: RenderedSection = {
    id: section.id,
    kind: section.kind,
    html: renderSectionHtml(site, section, { ...OPTIONS, pageId, connected, h1 }),
    css: [
      sectionCss(root, section.variant),
      section.kind === 'header' ? stickyHeaderCss(root, OPTIONS) : '',
    ]
      .filter(Boolean)
      .join('\n'),
  };
  const hiddenAt = hiddenAtOf(root);
  if (hiddenAt) out.hiddenAt = hiddenAt;
  measure(t0);
  cache.set(section, {
    pages: site.pages,
    components: site.components,
    theme: site.theme,
    drawn: hasConceptDrawer(),
    pageId,
    h1,
    content,
    out,
  });
  return out;
}

function measure(start: number): void {
  try {
    performance.measure('livesites:render-section', { start, end: performance.now() });
  } catch {
    // An old browser without measure options: nothing to record.
  }
}

export type EditorPageRender = {
  /** The root element's opening tag: the theme's variables and fonts. */
  open: string;
  /** The rules every section shares: base, text styles. */
  shared: string;
  sections: RenderedSection[];
};

const sharedCache = new WeakMap<Site['theme'], string>();

const ALL_CONNECTED = Object.keys(CONNECTED_KINDS) as ConnectedSectionKind[];

/** Whether the frames draw the dark palette: Dark Mode for Visitors is Always, or the preview's switch is on Dark
 *  (with Off too, to see the palette before visitors get it). */
export function framesDark(theme: Site['theme'], scheme: 'light' | 'dark'): boolean {
  return theme.darkMode === 'always' || scheme === 'dark';
}

/** A page as the editor draws it: header, the page's sections, footer; on a post page, its first post after the
 *  header. */
export function renderEditorPage(
  site: Site,
  pageId: string,
  connected: ConnectedReads = NO_READS,
  scheme: 'light' | 'dark' = 'light',
): EditorPageRender {
  let shared = sharedCache.get(site.theme);
  if (shared === undefined) {
    // Every connected kind's rules: small, and a section connected later draws without a new sheet.
    // The animation rules too, so entrances, Play and a changed animation play on the canvas, and the theme's Motion
    // as the published page draws it (animation.md "The editor and Preview").
    const motion = site.theme.motion !== 'none';
    shared = `${siteSharedCss(site, { motion, editor: true, animation: true, logos: true, itemLinks: true, pictures: true, media: true })}\n${connectedCss(ALL_CONNECTED)}\n${conceptSectionCss(site.theme, { editor: true })}`;
    sharedCache.set(site.theme, shared);
  }
  // One `<h1>` a page, as published (site-model.md): its first section after the header's, none on a post page.
  const post = postOf(site, pageId, connected);
  const all = pageSections(site, pageId);
  const first = post ? undefined : all.find((s) => !isChromeSlot(s.pageId));
  const sections = all.map((s) => renderSection(site, s, pageId, connected, s === first));
  if (post) sections.splice(sections[0]?.kind === 'header' ? 1 : 0, 0, post);
  const designs = editorDesignCss(site, pageId);
  if (designs) shared = `${shared}\n${designs}`;
  return {
    open: rootOpenTag(
      site.theme,
      framesDark(site.theme, scheme) ? DARK_CLASS : '',
      site.settings.language,
    ),
    shared,
    sections,
  };
}

// The Design backgrounds' pictures by theme, then by the set of designs a page shows: drawn again only when the theme
// or the set changes (site-designs.ts), never for an edit that keeps them.
const designCache = new WeakMap<Site['theme'], Map<string, string>>();

function editorDesignCss(site: Site, pageId: string): string {
  const fills = new Map<string, SiteDesignFill>();
  for (const s of pageSections(site, pageId)) designFillsIn(sectionRoot(site, s), fills);
  if (!fills.size) return '';
  const key = [...fills.keys()].sort().join(',');
  let byTheme = designCache.get(site.theme);
  if (!byTheme) designCache.set(site.theme, (byTheme = new Map<string, string>()));
  let css = byTheme.get(key);
  if (css === undefined) {
    css = designCss(site.theme, fills.values(), {
      editor: true,
      motion: site.theme.motion !== 'none',
    });
    byTheme.set(key, css);
  }
  return css;
}

const postCache = new WeakMap<object, RenderedSection>();

/** The first post of the Articles section a post page holds, as the editor shows it: real, and not edited here. */
function postOf(site: Site, pageId: string, connected: ConnectedReads): RenderedSection | null {
  const section = articlesForPostPage(site, pageId);
  const content = section ? connected[section.id] : undefined;
  if (!section || typeof content !== 'object' || !('kind' in content)) return null;
  if (content.kind !== 'articles' || !content.articles[0]) return null;
  const hit = postCache.get(content);
  if (hit) return hit;
  const list = site.pages.find((p) => p.id === section.pageId);
  const out: RenderedSection = {
    id: `post-${section.id}`,
    kind: 'articles',
    html: postHtml(section, content.articles[0], {
      editor: true,
      postsBase: postsBase(site, section),
      listHref: list?.route ?? null,
    }),
    css: '',
  };
  postCache.set(content, out);
  return out;
}
