// Writes HTML previews of the Section Library's variants and the site templates, each page at Desktop, Tablet and
// Phone side by side, for checking by eye in a browser (docs/specs/030-site/section-library.md "Quality bar").
//   node --import ../../../scripts/ts-source-hooks.mjs scripts/preview-site.ts <out dir> [theme preset]
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  renderSitePage,
  themePreset,
  SITE_HEADER,
  SITE_FOOTER,
  type Site,
} from '@livesite/design/site';
import {
  LIBRARY_KINDS,
  variantsOf,
  buildSection,
  blankSite,
  buildSiteFromTemplate,
  SITE_TEMPLATES,
} from '../src/site';

const out = process.argv[2] ?? 'site-previews';
const preset = process.argv[3];
mkdirSync(out, { recursive: true });

function page(site: Site, pageId: string, title: string): string {
  const r = renderSitePage(site, pageId);
  const frame = (w: number) =>
    `<div class="f"><div class="l">${w}</div><iframe style="width:${w}px" srcdoc="${escapeAttr(doc(r))}"></iframe></div>`;
  return `<!doctype html><meta charset="utf-8"><title>${title}</title><style>body{margin:0;background:#e5e7eb;font:13px system-ui}.row{display:flex;gap:24px;align-items:flex-start;padding:24px}.f{display:flex;flex-direction:column;gap:6px}.l{color:#334155}iframe{border:0;height:3200px;background:#fff;box-shadow:0 2px 12px rgb(0 0 0/.15)}</style><h3 style="padding:0 24px">${title}</h3><div class="row">${frame(1280)}${frame(834)}${frame(390)}</div>`;
}
const doc = (r: ReturnType<typeof renderSitePage>) =>
  `<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="${r.fontsHref}"><style>body{margin:0}${r.css}</style></head><body>${r.html}</body></html>`;
const escapeAttr = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;');

const index: string[] = [];
for (const k of LIBRARY_KINDS) {
  for (const v of variantsOf(k.kind)) {
    const site = blankSite('Fieldwork');
    if (preset && themePreset(preset)) site.theme = structuredClone(themePreset(preset)!.theme);
    const s = buildSection(v.id);
    const pageId = site.pages[0]!.id;
    const chrome = k.kind === 'header' ? SITE_HEADER : k.kind === 'footer' ? SITE_FOOTER : pageId;
    site.sections = [...site.sections.filter((x) => x.pageId !== chrome), { ...s, pageId: chrome }];
    const file = `variant-${v.id}.html`;
    writeFileSync(join(out, file), page(site, pageId, `${k.label}: ${v.label} (${v.id})`));
    index.push(`<li><a href="${file}">${v.id}</a></li>`);
  }
}
for (const t of SITE_TEMPLATES) {
  const site = buildSiteFromTemplate(t);
  for (const p of site.pages) {
    const file = `site-${t.id}-${p.route === '/' ? 'home' : p.route.slice(1).replace(/\//g, '_')}.html`;
    writeFileSync(join(out, file), page(site, p.id, `${t.name}: ${p.title} ${p.route}`));
    index.push(`<li><a href="${file}">${t.id} ${p.route}</a></li>`);
  }
}
writeFileSync(
  join(out, 'index.html'),
  `<!doctype html><meta charset="utf-8"><ul>${index.join('')}</ul>`,
);
console.log(`Wrote ${index.length} previews to ${out}`);
