// What the open site has that only its rules name (docs/specs/013-workspace/automations.md "Steps of its own",
// "Triggers of its own"): its sections by the page they are on, and what its pages show from other apps. Read by the
// builder's panels and by the shortcuts, never by the editor's first load. Each answer is the same object until a name,
// a section or a link changes, so an edit elsewhere draws nothing again.

import { useMemo } from 'react';
import {
  SITE_FOOTER,
  SITE_HEADER,
  isCollectionRoute,
  isConnected,
  sectionTitle,
  type Site,
} from '@livesites/design/site';
import { KIND_APP } from '@/components/site/connected/connected-words';
import { useSite } from '@/components/site/useSite';

export type SiteSectionRef = { id: string; name: string; page: string };
export type SiteSourceRef = { id: string; name: string; app: string };
export type SiteRefs = { section: readonly SiteSectionRef[]; source: readonly SiteSourceRef[] };

/** The sections in the order of their pages, and each item or folder the pages show, once. */
export function siteRefs(site: Site | null): SiteRefs {
  if (!site) return { section: [], source: [] };
  const pages = [
    { id: SITE_HEADER, title: 'Every Page' },
    ...site.pages.map((p) => ({ id: p.id, title: p.title || p.route })),
    { id: SITE_FOOTER, title: 'Every Page' },
  ];
  const section = pages.flatMap((page) =>
    site.sections
      .filter((s) => s.pageId === page.id)
      .map((s) => ({ id: s.id, name: sectionTitle(site, s), page: page.title })),
  );
  // As a publish reads them: a page made once for each connected item has none of its own.
  const written = new Set(site.pages.filter((p) => !isCollectionRoute(p.route)).map((p) => p.id));
  const source = new Map<string, SiteSourceRef>();
  for (const s of site.sections) {
    if (!isConnected(s) || !written.has(s.pageId) || source.has(s.source.itemId)) continue;
    const app = KIND_APP[s.source.kind];
    source.set(s.source.itemId, { id: s.source.itemId, name: s.source.name || app, app });
  }
  return { section, source: [...source.values()] };
}

/** The open site's, held while nothing in them changes. */
export function useSiteRefs(): SiteRefs {
  const { site } = useSite();
  const key = useMemo(() => JSON.stringify(siteRefs(site)), [site]);
  return useMemo(() => JSON.parse(key) as SiteRefs, [key]);
}
