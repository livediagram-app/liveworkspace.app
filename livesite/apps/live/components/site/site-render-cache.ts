// The editor's render of a page, section by section (docs/specs/030-site/site-model.md "Rendering"): the same HTML and
// CSS the published site gets, cached per section so an edit renders only the section it changed and a theme change
// renders none (sections name the theme's variables, so its new values restyle them). Each render is measured
// (`performance.measure('livesite:render-section')`) so a slow section shows in a profile.
import {
  DARK_CLASS,
  pageSections,
  renderSectionHtml,
  rootOpenTag,
  sectionCss,
  sectionRoot,
  siteSharedCss,
  type Site,
  type SiteSection,
} from '@livesite/design/site';

export type RenderedSection = { id: string; kind: SiteSection['kind']; html: string; css: string };

type Entry = {
  pages: Site['pages'];
  components: Site['components'];
  pageId: string;
  out: RenderedSection;
};

const cache = new WeakMap<SiteSection, Entry>();
const OPTIONS = { editor: true } as const;

function renderSection(site: Site, section: SiteSection, pageId: string): RenderedSection {
  const hit = cache.get(section);
  // A header's links and a section's page links read the site's pages; a component's tree is the site's.
  if (
    hit &&
    hit.pageId === pageId &&
    hit.pages === site.pages &&
    hit.components === site.components
  )
    return hit.out;
  const t0 = performance.now();
  const root = sectionRoot(site, section);
  const out: RenderedSection = {
    id: section.id,
    kind: section.kind,
    html: renderSectionHtml(site, section, { ...OPTIONS, pageId }),
    css: sectionCss(root),
  };
  measure(t0);
  cache.set(section, { pages: site.pages, components: site.components, pageId, out });
  return out;
}

function measure(start: number): void {
  try {
    performance.measure('livesite:render-section', { start, end: performance.now() });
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

/** Whether the frames draw the dark palette: the theme has Dark Mode for Visitors, and it is Always or the preview's
 *  switch is on Dark. */
export function framesDark(theme: Site['theme'], scheme: 'light' | 'dark'): boolean {
  const mode = theme.darkMode ?? 'off';
  return mode === 'always' || (mode === 'system' && scheme === 'dark');
}

/** A page as the editor draws it: header, the page's sections, footer. */
export function renderEditorPage(
  site: Site,
  pageId: string,
  scheme: 'light' | 'dark' = 'light',
): EditorPageRender {
  let shared = sharedCache.get(site.theme);
  if (shared === undefined) {
    shared = siteSharedCss(site, { motion: false, editor: true });
    sharedCache.set(site.theme, shared);
  }
  return {
    open: rootOpenTag(
      site.theme,
      framesDark(site.theme, scheme) ? DARK_CLASS : '',
      site.settings.language,
    ),
    shared,
    sections: pageSections(site, pageId).map((s) => renderSection(site, s, pageId)),
  };
}
