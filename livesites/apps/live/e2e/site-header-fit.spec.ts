import { renderSitePage } from '@livesites/design/site';
import { SITE_TEMPLATES, buildSiteFromTemplate, variantsOf } from '@livesites/templates/site';
// Plain Playwright: the shared fixture mints a guest from the stack, and this needs none.
import { expect, test } from '@playwright/test';

// Headers fit every breakpoint (docs/specs/030-site/section-library.md "Headers fit every breakpoint"): every header
// variant, with every site template's words, drawn by the published renderer at Desktop, Tablet and Phone. Its brand,
// its navigation's links and its button each stay on one line, nothing in it touches, and it never scrolls sideways.
// Rendered straight into the page (no stack needed): the editor's frames and a published site share these rules.

const WIDTHS = { Desktop: 1440, Tablet: 834, Phone: 402 } as const;
const HEADERS = variantsOf('header').map((v) => v.id);

/** A template's home page with its header swapped for `variant`, as a whole document. */
function page(templateId: string, variant: string): string {
  const t = SITE_TEMPLATES.find((x) => x.id === templateId)!;
  const site = buildSiteFromTemplate({ ...t, header: { ...t.header, variant } });
  const r = renderSitePage(site, site.pages[0]!.id);
  return `<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="${r.fontsHref}"><style>body{margin:0}${r.css}</style></head><body>${r.html}</body></html>`;
}

for (const [bp, width] of Object.entries(WIDTHS)) {
  test(`every header fits at ${bp} with every template's words`, async ({ page: p }) => {
    test.setTimeout(90_000);
    await p.setViewportSize({ width, height: 800 });
    const problems: string[] = [];
    for (const t of SITE_TEMPLATES)
      for (const variant of HEADERS) {
        await p.setContent(page(t.id, variant), { waitUntil: 'load' });
        // The theme's faces when the network has them; the fallback faces otherwise (still a fair check).
        await p.evaluate(() =>
          Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 3000))]),
        );
        const found = await p.evaluate(() => {
          const out: string[] = [];
          const header = document.querySelector('.ls-site > *')!;
          const shown = (e: Element) =>
            e.getClientRects().length > 0 && !e.closest('.ls-menu-links');
          const lines = (e: Element) => {
            const range = document.createRange();
            range.selectNodeContents(e);
            return new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size;
          };
          for (const e of header.querySelectorAll('.ls-link, .ls-btn'))
            if (shown(e) && lines(e) > 1) out.push(`"${e.textContent}" wraps`);
          const links = header.querySelector('.ls-nav-links');
          if (links && shown(links)) {
            const tops = new Set(
              [...links.children].map((a) => Math.round(a.getBoundingClientRect().top)),
            );
            if (tops.size > 1) out.push('the navigation wraps');
          }
          if (header.scrollWidth > header.clientWidth + 1) out.push('it scrolls sideways');
          // Side by side on one line, at least 8px apart.
          const parts = [
            ...header.querySelectorAll('.ls-link, .ls-btn, .ls-menu > summary, .ls-nav-links'),
          ]
            .filter(shown)
            .map((e) => ({ e, r: e.getBoundingClientRect() }))
            .sort((a, b) => a.r.left - b.r.left);
          for (let i = 0; i < parts.length; i++)
            for (let j = i + 1; j < parts.length; j++) {
              const a = parts[i]!;
              const b = parts[j]!;
              if (a.e.contains(b.e) || b.e.contains(a.e)) continue;
              const sameLine = a.r.top < b.r.bottom && b.r.top < a.r.bottom;
              if (sameLine && b.r.left - a.r.right < 8)
                out.push(
                  `"${a.e.textContent?.trim() || 'menu'}" and "${b.e.textContent?.trim() || 'menu'}" touch`,
                );
            }
          return out;
        });
        for (const f of found) problems.push(`${t.name}, ${variant}: ${f}`);
      }
    expect(problems).toEqual([]);
  });
}
