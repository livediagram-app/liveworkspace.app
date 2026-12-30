// A library tile's picture (docs/specs/030-site/section-library.md "The panel"): the variant built from its kind's
// sample, or a saved component, alone on a page of a stand-in site that has the site's own theme, drawn by the editor's
// own render. Memoised per variant and theme, so reopening the panel or scrolling back draws nothing again, and a theme
// change redraws each tile once.
import {
  hasConceptDrawer,
  isConnectedKind,
  type Site,
  type SiteSection,
  type SiteTheme,
} from '@livesites/design/site';
import { buildSection, connectedShowOf } from '@livesites/templates/site';
import { renderEditorPage, type EditorPageRender } from '../site-render-cache';
import { sampleContent, sampleSource } from '../connected/connected-samples';

const PREVIEW_PAGE = 'preview';
// The stand-in site's pages: the tile's own page is its Home, and the others give a header's or footer's links
// something real-looking to list (section-library.md), never one lone "Preview".
const PREVIEW_PAGES: Site['pages'] = [
  { id: PREVIEW_PAGE, route: '/', title: 'Home' },
  { id: 'preview-work', route: '/work', title: 'Work' },
  { id: 'preview-about', route: '/about', title: 'About' },
  { id: 'preview-contact', route: '/contact', title: 'Contact' },
];
const builtSections = new Map<string, SiteSection>();
const renders = new WeakMap<SiteTheme, Map<string, EditorPageRender>>();
const drawnConcepts = new WeakSet<EditorPageRender>();

function previewSection(site: Site, key: string): SiteSection | null {
  if (key.startsWith('component:')) {
    const c = site.components?.find((x) => `component:${x.id}` === key);
    // A component's tree is read from the site's components (`sectionRoot`).
    return c
      ? {
          id: `preview-${c.id}`,
          pageId: PREVIEW_PAGE,
          kind: c.kind,
          // A Concept Graphic's graphic; its rows are the component's (conceptOf).
          ...(c.variant ? { variant: c.variant } : {}),
          root: c.root,
          componentId: c.id,
        }
      : null;
  }
  let s = builtSections.get(key);
  if (!s) {
    s = { ...buildSection(key), pageId: PREVIEW_PAGE };
    // A Connected kind's tile draws a stand-in source in its card's Show (connected-samples.ts).
    if (isConnectedKind(s.kind)) s = { ...s, source: sampleSource(s.kind, connectedShowOf(key)) };
    builtSections.set(key, s);
  }
  return s;
}

/** The tile's key for a variant id or a saved component. */
export const componentKey = (componentId: string) => `component:${componentId}`;

/** The render of one variant (or `componentKey`) in the site's theme, or null for one the site does not have. */
export function previewRender(site: Site, key: string): EditorPageRender | null {
  let byKey = renders.get(site.theme);
  if (!byKey) {
    byKey = new Map();
    renders.set(site.theme, byKey);
  }
  const hit = byKey.get(key);
  // A component's tree changes when it is edited; a variant's sample never does. A Concept Graphic drawn before its
  // drawer was in is drawn again once it is.
  if (
    hit &&
    !key.startsWith('component:') &&
    !(key.startsWith('concept.') && !drawnConcepts.has(hit))
  )
    return hit;
  const section = previewSection(site, key);
  if (!section) return null;
  const out = renderEditorPage(
    {
      ...site,
      pages: PREVIEW_PAGES,
      sections: [section],
    },
    PREVIEW_PAGE,
    isConnectedKind(section.kind)
      ? { [section.id]: sampleContent(section.kind, section.source) }
      : undefined,
  );
  if (hasConceptDrawer()) drawnConcepts.add(out);
  if (hit && hit.sections[0]?.html === out.sections[0]?.html) return hit;
  byKey.set(key, out);
  return out;
}
