import type { Browser, Page } from '@playwright/test';
import {
  dismissQuickTour,
  expect,
  test,
  adoptGuest,
  designHeaders,
  mintGuest,
  seedDesign,
  paletteTile,
  putStartSiteAway,
  onPage,
} from './fixtures';

// Two people on one shared design (docs/specs/012-collaboration/realtime-conflict-resolution.md): each sees
// the other online, an edit reaches the other side live, the autosave keeps everyone's edits (a peer's is
// never saved back over or reverted).

const apiBase = process.env.NEXT_PUBLIC_API_BASE ?? '/api';
const CANVAS = '[data-canvas-a11y-root]';

async function openAs(
  browser: Browser,
  baseURL: string,
  url: string,
  owner: string | null,
): Promise<Page> {
  const ctx = await browser.newContext({ baseURL, viewport: { width: 1440, height: 860 } });
  if (owner) await adoptGuest(ctx, owner);
  await ctx.addInitScript(
    ({ o }) => {
      if (o) localStorage.setItem('livesite:v2:name-confirmed', '1');
      // The Pages tour would offer itself over the board (fixtures markModeToursSeen, which this own context skips);
      // its overlay would take the presses.
      localStorage.setItem(
        'livesite:user-preferences:v1',
        JSON.stringify({
          pagesTourSeen: true,
          pagesTourKinds: ['wireframe'],
        }),
      );
    },
    { o: owner },
  );
  const page = await ctx.newPage();
  await page.goto(url);
  return page;
}

const squares = (page: Page) => page.locator(CANVAS).getByRole('img', { name: /Square/ });

test('two peers see each other, edit live, and every edit is kept', async ({
  page,
  browser,
  baseURL,
}) => {
  const owner = await mintGuest(page.request);
  const id = crypto.randomUUID();
  const tabId = crypto.randomUUID();
  const seeded = await seedDesign(page.request, owner, {
    id,
    name: 'Room',
    tabs: [
      {
        id: tabId,
        name: 'Board',
        elements: [
          { id: 'a', type: 'shape', shape: 'square', x: 100, y: 100, width: 200, height: 100 },
        ],
      },
    ],
  });
  expect(seeded.ok()).toBe(true);
  const headers = await designHeaders(page.request, owner, id, {
    Origin: new URL(baseURL!).origin,
  });
  const share = await page.request.post(`${apiBase}/designs/${id}/share`, {
    headers,
    data: { role: 'edit' },
  });
  const code = ((await share.json()) as { link: { code: string } }).link.code;

  const ownerPage = await openAs(browser, baseURL!, `/design/${id}`, owner);
  await ownerPage.locator(CANVAS).waitFor();
  await putStartSiteAway(ownerPage);
  const peerPage = await openAs(browser, baseURL!, `/design/shared?s=${code}`, null);
  // An edit link makes the visitor an Editor: the seeded tab has no site, so Start a Site comes first, over the
  // name tray. Put away, then the visitor joins at once under a defaulted name (first-edit.md); Keep It confirms it.
  await putStartSiteAway(peerPage);
  await peerPage.getByRole('button', { name: 'Keep It' }).click();
  await peerPage.locator(CANVAS).waitFor();
  await dismissQuickTour(ownerPage);
  await dismissQuickTour(peerPage);

  // Presence: the owner sees two people online, the peer among them.
  const online = ownerPage.locator('[role="img"][aria-label$="(Online)"]');
  await expect.poll(() => online.count()).toBeGreaterThanOrEqual(2);

  // A peer's edit reaches the owner live.
  await (
    await paletteTile(peerPage, 'Square')
  )
    // On the page (onPage): a drop off every page places nothing, wherever the chrome leaves the page.
    .dragTo(peerPage.locator(CANVAS), { targetPosition: await onPage(peerPage, 0.6, 0.4) });
  await peerPage.keyboard.press('Escape');
  await expect(squares(ownerPage)).toHaveCount(2);

  // The owner edits too; the autosave keeps both, and a reload shows both.
  await (
    await paletteTile(ownerPage, 'Square')
  ).dragTo(ownerPage.locator(CANVAS), {
    targetPosition: await onPage(ownerPage, 0.3, 0.75),
  });
  await ownerPage.keyboard.press('Escape');
  await expect
    .poll(async () => {
      const res = await ownerPage.request.get(`${apiBase}/designs/${id}/tabs/${tabId}`, {
        headers,
      });
      return res.ok()
        ? (((await res.json()) as { tab?: { elements?: unknown[] } }).tab?.elements?.length ?? 0)
        : 0;
    })
    .toBe(3);
  await ownerPage.reload();
  await ownerPage.locator(CANVAS).waitFor();
  await putStartSiteAway(ownerPage);
  await expect(squares(ownerPage)).toHaveCount(3);

  await ownerPage.context().close();
  await peerPage.context().close();
});
