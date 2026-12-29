import type { Browser, Page } from '@playwright/test';
import { buildSiteFromTemplate, siteTemplate } from '@livesites/templates/site';
import {
  adoptGuest,
  designHeaders,
  expect,
  ownerHeaders,
  seedDesign as createDesign,
  test,
} from './fixtures';

// Screens the dark-mode audits (contrast, optical alignment) open: a seeded site shaped like a real one,
// a dark visitor, a share link, and a fresh identity-less visitor.

const apiBase = process.env.NEXT_PUBLIC_API_BASE ?? '/api';
export const CANVAS = '[data-canvas-a11y-root]';

// A minted guest (mintGuest) brings its guest token, so the browser is that guest on every page load.
export async function darkVisitor(page: Page, owner?: string): Promise<void> {
  if (owner) await adoptGuest(page, owner);
  await page.addInitScript(() => {
    localStorage.setItem('livesites:v2:ui-mode', 'dark');
    localStorage.setItem('livesites:v2:name-confirmed', '1');
  });
}

// A site shaped like a real one: the bakery template's pages, words and theme, on the tab the editor opens, so the
// audits read the site editor as an Editor first sees it (docs/specs/004-interface-design/site-editor.md).
export async function seedDesign(page: Page, owner: string, origin: string): Promise<string> {
  const id = crypto.randomUUID();
  const site = buildSiteFromTemplate(siteTemplate('bakery')!);
  const res = await createDesign(page.request, ownerHeaders(owner, { Origin: origin }), {
    id,
    name: 'Harbour & Hearth',
    tabs: [{ id: crypto.randomUUID(), name: 'Site', elements: [], site }],
  });
  expect(res.ok(), `seeding failed: ${res.status()}`).toBe(true);
  return id;
}

export async function shareLink(
  page: Page,
  owner: string,
  origin: string,
  id: string,
): Promise<string> {
  const res = await page.request.post(`${apiBase}/designs/${id}/share`, {
    headers: await designHeaders(page.request, owner, id, {
      Origin: origin,
      'Content-Type': 'application/json',
    }),
    data: {},
  });
  expect(res.ok()).toBe(true);
  return ((await res.json()) as { link: { code: string } }).link.code;
}

// A visitor with no identity yet, so the share link offers them the name tray, whose Change Name opens the card.
export async function freshDarkPage(browser: Browser, deviceScaleFactor = 1): Promise<Page> {
  const context = await browser.newContext({
    colorScheme: 'dark',
    reducedMotion: 'reduce',
    viewport: { width: 1440, height: 860 },
    deviceScaleFactor,
    baseURL: test.info().project.use.baseURL,
  });
  await context.addInitScript(() => localStorage.setItem('livesites:v2:ui-mode', 'dark'));
  return context.newPage();
}
