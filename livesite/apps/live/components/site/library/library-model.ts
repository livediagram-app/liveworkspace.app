// The Section Library panel's pure part (docs/specs/030-site/section-library.md "The panel"): the kinds it lists with
// their counts (and Saved, the site's own components, when there are some), the kind it opens on, where a press
// inserts, which variants the current page already uses, and the content a new header or footer is built from.
import {
  SITE_FOOTER,
  SITE_HEADER,
  isChromeSlot,
  sectionRoot,
  sectionsOf,
  type SectionKind,
  type Site,
} from '@livesite/design/site';
import {
  CONNECTED_LIBRARY_KINDS,
  LIBRARY_KINDS,
  extractContent,
  variantsOf,
  type SectionContent,
} from '@livesite/templates/site';
import type { SiteEditorState } from '../site-editor-store';

/** The panel's own kind for the site's saved components. */
export const SAVED_KIND = 'saved' as const;
export type LibraryKindId = SectionKind | typeof SAVED_KIND;

export type LibraryKindRow = {
  id: LibraryKindId;
  label: string;
  icon: string;
  count: number;
  /** A Connected kind (docs/specs/050-connected-content): the app it reads, whose logo it wears. */
  app?: (typeof CONNECTED_LIBRARY_KINDS)[number]['app'];
};

/** The kinds in the panel's order with their variant counts, then the Connected group; Saved last, only when the site
 *  has components. */
export function libraryKinds(site: Pick<Site, 'components'>): LibraryKindRow[] {
  const rows: LibraryKindRow[] = LIBRARY_KINDS.map((k) => ({
    id: k.kind,
    label: k.label,
    icon: k.icon,
    count: variantsOf(k.kind).length,
  }));
  for (const k of CONNECTED_LIBRARY_KINDS)
    rows.push({
      id: k.kind,
      label: k.label,
      icon: 'link',
      count: variantsOf(k.kind).length,
      app: k.app,
    });
  const saved = site.components?.length ?? 0;
  if (saved > 0) rows.push({ id: SAVED_KIND, label: 'Saved', icon: 'bookmark', count: saved });
  return rows;
}

/** The kind the panel opens on: the selected section's, else Hero. */
export function defaultKind(
  site: Pick<Site, 'sections'>,
  selection: SiteEditorState['selection'],
): LibraryKindId {
  const kind = selection
    ? site.sections.find((s) => s.id === selection.sectionId)?.kind
    : undefined;
  return kind &&
    (LIBRARY_KINDS.some((k) => k.kind === kind) ||
      CONNECTED_LIBRARY_KINDS.some((k) => k.kind === kind))
    ? kind
    : 'hero';
}

/** The page the panel works on: the store's, else the first. Null for a site with no pages. */
export function currentPageId(site: Pick<Site, 'pages'>, pageId: string | null): string | null {
  if (pageId && site.pages.some((p) => p.id === pageId)) return pageId;
  return site.pages[0]?.id ?? null;
}

export type Placement = { pageId: string; index?: number };

/** Where a pressed tile goes: the aimed place (an Add Section line), else after the selected section on the current
 *  page, else the end of the current page. A header or footer goes in its slot, replacing the site's one. */
export function placementFor(
  site: Pick<Site, 'sections' | 'pages'>,
  kind: SectionKind,
  state: Pick<SiteEditorState, 'insertAt' | 'selection' | 'pageId'>,
): Placement | null {
  if (kind === 'header') return { pageId: SITE_HEADER };
  if (kind === 'footer') return { pageId: SITE_FOOTER };
  const { insertAt } = state;
  if (insertAt && site.pages.some((p) => p.id === insertAt.pageId))
    return { pageId: insertAt.pageId, index: insertAt.index };
  const page = currentPageId(site, state.pageId);
  if (!page) return null;
  const selected = state.selection
    ? site.sections.find((s) => s.id === state.selection!.sectionId)
    : undefined;
  if (selected && !isChromeSlot(selected.pageId) && selected.pageId === page) {
    const at = sectionsOf(site, page).findIndex((s) => s.id === selected.id);
    if (at >= 0) return { pageId: page, index: at + 1 };
  }
  return { pageId: page };
}

/** What the current page shows already: variant ids and component ids, its header and footer included. */
export function inUseOn(site: Pick<Site, 'sections'>, pageId: string | null): Set<string> {
  const out = new Set<string>();
  for (const s of site.sections) {
    if (s.pageId !== pageId && !isChromeSlot(s.pageId)) continue;
    if (s.variant) out.add(s.variant);
    if (s.componentId) out.add(s.componentId);
  }
  return out;
}

/** A new header or footer keeps the words of the site's own: its content, read from its tree. */
export function chromeContent(site: Site, kind: SectionKind): SectionContent | undefined {
  if (kind !== 'header' && kind !== 'footer') return undefined;
  const slot = kind === 'header' ? SITE_HEADER : SITE_FOOTER;
  const own = site.sections.find((s) => s.pageId === slot);
  return own ? extractContent(sectionRoot(site, own)) : undefined;
}
