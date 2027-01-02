// The site's first-load budget (liveworkspace/docs/specs/010-site/blueprints/site.md "Performance and limits"): the
// gzipped size of every script a page's prebuilt HTML asks for, read from the export after `next build`. The build
// fails when a page goes over (scripts/first-load-budget.ts), so a static import that drags lazy code into every
// page's first load is caught where it lands, not weeks later.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

/** Each watched page's export file and its budget in gzipped KiB (measured, plus a few KiB of room). */
export const FIRST_LOAD_BUDGETS: Readonly<Record<string, number>> = {
  // The front door: 208.7 KiB measured (2026-11-12, Work Item 341); 214.3 KiB on Next 16.5 (2026-12-06, site.md
  // "Next 16.5 raises / to 216 KiB"); 216.5 KiB with the apps' tour previews (2026-12-12, site.md "The apps' tours raise
  // / to 217 KiB").
  'index.html': 217,
  // The Explorer, where most people land once signed in: 371.1 KiB measured (2026-11-12, Work Item 341); 382.3 KiB
  // with Home's Add Widget (2026-12-02, site.md "Add Widget raises /explorer to 384 KiB"); 384.4 KiB on Next 16.5;
  // 388.2 KiB with the header's lazy Product and Support menus (2026-12-08, site.md "The Explorer's header menus").
  // 394.9 KiB with files (2027-01-01, Work Tracker 1709, site.md "Files raise /explorer to 397 KiB").
  'explorer.html': 397,
  // The blog's front page and a guide, the pages search brings people to: 208.1 and 208.8 KiB measured (2026-12-29,
  // Work Tracker 2035, site.md "The Blog"); a guide adds only On This Page's marker to the site's shared first load. 216.2 and
  // 217.3 KiB with the search box (2026-12-31, site.md "The blog's search raises its pages to 218 and 219 KiB").
  'blog.html': 218,
  'blog/sprint-retrospective.html': 219,
};

/** Code that once came into the pages a visitor lands on and has no use there (site.md "livemanage's rows leave every
 *  page", Work Tracker 2221): a string only that code holds, which no script of these pages' first load may contain. A
 *  budget alone lets it back in while there is room. */
const LANDING_PAGES = ['index.html', 'blog.html', 'blog/sprint-retrospective.html'] as const;
export const KEPT_OUT: readonly { text: string; what: string; pages: readonly string[] }[] = [
  {
    text: 'collaboration/sharing/share-link-expiry',
    what: 'APP_ITEMS, every app’s items and addresses (packages/sites/src/app-items.ts)',
    pages: LANDING_PAGES,
  },
  {
    text: 'user-preferences:unsynced',
    what: 'the apps’ settings keys (packages/settings/src/device.ts)',
    pages: LANDING_PAGES,
  },
];

type FirstLoad = { page: string; scripts: number; gzipBytes: number };

/** Every script's src in a page's HTML, once each, in order. */
export function scriptSources(html: string): string[] {
  const found: string[] = [];
  for (const tag of html.split('<script').slice(1)) {
    const end = tag.indexOf('>');
    const attrs = end < 0 ? tag : tag.slice(0, end);
    const at = attrs.indexOf(' src="');
    if (at < 0) continue;
    const src = attrs.slice(at + 6, attrs.indexOf('"', at + 6));
    if (src.endsWith('.js') && !found.includes(src)) found.push(src);
  }
  return found;
}

/** A page's first load from the export in `out`: the scripts its HTML asks for and their gzipped total. */
export function firstLoad(out: string, page: string): FirstLoad {
  const sources = scriptSources(readFileSync(join(out, page), 'utf8'));
  let gzipBytes = 0;
  for (const src of sources) {
    gzipBytes += gzipSync(readFileSync(join(out, src.replace(/^\//, ''))), { level: 9 }).length;
  }
  return { page, scripts: sources.length, gzipBytes };
}

const kib = (bytes: number) => (bytes / 1024).toFixed(1);

/** One line per watched page, and whether every one is within its budget and free of what is kept out of it. */
export function checkFirstLoad(
  out: string,
  budgets: Readonly<Record<string, number>> = FIRST_LOAD_BUDGETS,
  keptOut: typeof KEPT_OUT = KEPT_OUT,
): { ok: boolean; lines: string[] } {
  const lines: string[] = [];
  let ok = true;
  for (const [page, budget] of Object.entries(budgets)) {
    const load = firstLoad(out, page);
    const over = load.gzipBytes > budget * 1024;
    if (over) ok = false;
    lines.push(
      `[first-load] ${over ? 'over' : 'ok'}: ${page} ${kib(load.gzipBytes)} KiB gzip in ${load.scripts} scripts (budget ${budget} KiB)`,
    );
    for (const { text, what, pages } of keptOut) {
      if (!pages.includes(page)) continue;
      const src = scriptSources(readFileSync(join(out, page), 'utf8')).find((file) =>
        readFileSync(join(out, file.replace(/^\//, '')), 'utf8').includes(text),
      );
      if (!src) continue;
      ok = false;
      lines.push(`[first-load] over: ${page} carries ${what}, in ${src}`);
    }
  }
  return { ok, lines };
}
