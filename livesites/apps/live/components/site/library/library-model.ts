// The Section Library's pure part in the editor (docs/specs/030-site/section-library.md "In the category bar"): the
// kind Add Section opens on, where a pressed card inserts, which variants the current page already uses, and the
// content a new header or footer is built from.
import {
  SITE_FOOTER,
  SITE_HEADER,
  isChromeSlot,
  sectionsOf,
  type SectionKind,
  type Site,
} from '@livesites/design/site';
import { CONNECTED_LIBRARY_KINDS, LIBRARY_KINDS } from '@livesites/templates/site';
import type { SiteEditorState } from '../site-editor-store';

/** The kind Add Section opens on: the selected section's, else Hero. */
export function defaultKind(
  site: Pick<Site, 'sections'>,
  selection: SiteEditorState['selection'],
): SectionKind {
  const kind = selection
    ? site.sections.find((s) => s.id === selection.sectionId)?.kind
    : undefined;
  return kind &&
    (LIBRARY_KINDS.some((k) => k.kind === kind) ||
      CONNECTED_LIBRARY_KINDS.some((k) => k.kind === kind))
    ? kind
    : 'hero';
}

/** The page new sections land on: the store's, else the first. Null for a site with no pages. */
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

export { chromeContent } from '@livesites/templates/site';

/** A section's drag from a card: its data type, carrying the variant's id (SiteCanvas drops it on a frame). */
export const VARIANT_DRAG_TYPE = 'application/x-livesites-variant';
