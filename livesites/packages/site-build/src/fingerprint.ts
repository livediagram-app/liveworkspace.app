// "Changes to publish" (docs/specs/040-publishing/publishing.md "Changes to publish"): a fingerprint per page, for the
// site-wide header and footer, the Theme and the settings, recorded with each build and compared with the saved site.
// Each differing part is one change, however many edits made it. Pure.

import { SITE_FOOTER, SITE_HEADER, type Site } from '@livesites/design/site';
import { fnv1a } from './hash';
import { rootOf } from './pictures';
import type { Fingerprints } from './types';

/** JSON with object keys sorted, so the same value always reads the same. */
export function stableJson(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value) ?? 'null';
  if (Array.isArray(value)) return `[${value.map(stableJson).join(',')}]`;
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${stableJson(v)}`).join(',')}}`;
}

function sectionsOf(site: Site, pageId: string): unknown[] {
  return site.sections
    .filter((s) => s.pageId === pageId)
    .map((s) => ({ kind: s.kind, root: rootOf(site, s), source: s.source }));
}

export function fingerprints(site: Site): Fingerprints {
  const pages: Record<string, string> = {};
  for (const page of site.pages)
    pages[page.id] = fnv1a(stableJson({ page, sections: sectionsOf(site, page.id) }));
  return {
    pages,
    header: fnv1a(stableJson(sectionsOf(site, SITE_HEADER))),
    footer: fnv1a(stableJson(sectionsOf(site, SITE_FOOTER))),
    theme: fnv1a(stableJson(site.theme)),
    // The page order is the navigation's, so it is part of the settings' change.
    settings: fnv1a(stableJson({ settings: site.settings, order: site.pages.map((p) => p.id) })),
  };
}

/** How many changes `now` is ahead of `live`: pages added, removed or edited, and the header, footer, Theme and
 *  settings each once. */
export function countChanges(live: Fingerprints, now: Fingerprints): number {
  let changes = 0;
  const ids = new Set([...Object.keys(live.pages), ...Object.keys(now.pages)]);
  for (const id of ids) if (live.pages[id] !== now.pages[id]) changes++;
  for (const key of ['header', 'footer', 'theme', 'settings'] as const)
    if (live[key] !== now[key]) changes++;
  return changes;
}

const PARTS = {
  header: 'the header',
  footer: 'the footer',
  theme: 'the Theme',
  settings: 'the settings',
} as const;

/** What differs between `live` and `now`, each once and in the site's order: its pages by title, then the header, the
 *  footer, the Theme and the settings. With nothing live yet, every page. */
export function changedParts(
  live: Fingerprints | null,
  now: Fingerprints,
  pages: readonly { id: string; title: string; route: string }[],
): string[] {
  const out = pages
    .filter((p) => live?.pages[p.id] !== now.pages[p.id])
    .map((p) => p.title.trim() || p.route);
  if (!live) return out;
  const removed = Object.keys(live.pages).filter((id) => now.pages[id] === undefined).length;
  if (removed) out.push(removed === 1 ? 'a removed page' : `${removed} removed pages`);
  for (const key of ['header', 'footer', 'theme', 'settings'] as const)
    if (live[key] !== now[key]) out.push(PARTS[key]);
  return out;
}
