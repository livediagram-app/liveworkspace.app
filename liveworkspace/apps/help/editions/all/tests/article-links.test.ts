import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { allAppsHref } from '@liveworkspace/help-site/lib/all-apps-href';
import { readScoped, scopedPageFiles } from '@/lib/testing/scoped-articles';

// The links into the product inside the pages All Apps shows, as www.liveworkspace.app/help draws them
// (liveworkspace/docs/specs/017-help/help-centre.md "An app's own pages, from All Apps"): every one lands on a page
// of liveworkspace's site. An app's own page (/new, /offline, /home) goes to the Explorer's; anything else must be
// one of the site's routes. `/new` from All Apps was a 404 on every article that offered "a new canvas".

const SITE_APP_DIR = fileURLToPath(new URL('../../../../site/app', import.meta.url));
// Served on the site's address by another Worker (the community service), so the site has no page for it.
const OTHER_WORKERS = new Set(['/community']);

/** Links to the product's own routes ([label](/path), href="/path"), /help ones left out, as written. */
function productLinksIn(source: string): string[] {
  const out: string[] = [];
  for (const m of source.matchAll(/(?:\]\(|href=")(\/[a-z][^)"\s]*)/g)) {
    if (m[1]!.startsWith('/help')) continue;
    out.push(m[1]!);
  }
  return out;
}

function siteRouteExists(href: string): boolean {
  const path = href.replace(/[?#].*$/, '').replace(/\/$/, '');
  if (OTHER_WORKERS.has(path)) return true;
  return existsSync(`${SITE_APP_DIR}${path}/page.tsx`);
}

describe('All Apps links into the product', () => {
  const pages = scopedPageFiles().map((file) => ({ file, source: readScoped(file) }));

  it('sees the corpus, the /new links among it (guard against a regex gone blind)', () => {
    const links = pages.flatMap((p) => productLinksIn(p.source));
    expect(links.length).toBeGreaterThan(10);
    expect(links).toContain('/new');
  });

  it('lands every one on a page of the site', () => {
    const broken = pages.flatMap(({ file, source }) =>
      productLinksIn(source)
        .filter((link) => !siteRouteExists(allAppsHref(link)))
        .map((link) => `${file} -> ${link} (as ${allAppsHref(link)})`),
    );
    expect(broken).toEqual([]);
  });
});
