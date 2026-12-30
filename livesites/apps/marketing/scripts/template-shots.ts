// Takes the site templates' pictures (docs/specs/019-marketing/marketing-site.md "Template pictures"): every site
// template's home page, built as Start a Site builds it and drawn by the site renderer in the template's own theme and
// fonts, photographed at Desktop 1440 (the editor's Desktop width, with a half-scale 720 copy) and Phone into
// public/template-shots/. Run it again whenever a template, a theme
// preset or a section's look changes:
//
//   corepack pnpm --filter @livesites/marketing shots
//
// It needs the network for the themes' Google Fonts, and Playwright's Chromium.
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium, type Browser } from '@playwright/test';
import { renderSitePage, type Site } from '@livesites/design/site';
import { SITE_TEMPLATES, buildSiteFromTemplate } from '@livesites/templates/site';
import {
  TEMPLATE_SHOTS_DIR,
  TEMPLATE_SHOT_SIZE,
  templateShotFile,
  type TemplateShotKind,
} from '../lib/template-shots';

const OUT = fileURLToPath(new URL(`../public/${TEMPLATE_SHOTS_DIR}/`, import.meta.url));
const QUALITY = 82;

/** The home page as a page of its own: the renderer's HTML and CSS, its fonts linked, still (no reveal motion). */
function homePageHtml(site: Site): string {
  const still: Site = { ...site, theme: { ...site.theme, motion: 'none' } };
  const page = renderSitePage(still, still.pages[0]!.id);
  return `<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="${page.fontsHref}"><style>html,body{margin:0}${page.css}</style></head><body>${page.html}</body></html>`;
}

/** Each picture: the page's width in CSS pixels, and how many device pixels to each. */
const SHOTS: readonly { kind: TemplateShotKind; width: number; scale: number; mobile: boolean }[] =
  [
    { kind: 'desktop', width: 1440, scale: 1, mobile: false },
    { kind: 'desktop-720', width: 1440, scale: 0.5, mobile: false },
    { kind: 'phone', width: 402, scale: 1.5, mobile: true },
  ];

async function shoot(browser: Browser, html: string, id: string) {
  for (const shot of SHOTS) {
    const size = TEMPLATE_SHOT_SIZE[shot.kind];
    const context = await browser.newContext({
      viewport: { width: shot.width, height: Math.round(size.height / shot.scale) },
      deviceScaleFactor: shot.scale,
      isMobile: shot.mobile,
      hasTouch: shot.mobile,
      colorScheme: 'light',
      reducedMotion: 'reduce',
    });
    const page = await context.newPage();
    await page.setContent(html, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    const jpeg = await page.screenshot({ type: 'jpeg', quality: QUALITY });
    writeFileSync(`${OUT}${templateShotFile(id, shot.kind)}`, jpeg);
    await context.close();
  }
}

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
try {
  for (const template of SITE_TEMPLATES) {
    await shoot(browser, homePageHtml(buildSiteFromTemplate(template)), template.id);
    console.log(`template-shots: ${template.id}`);
  }
} finally {
  await browser.close();
}
