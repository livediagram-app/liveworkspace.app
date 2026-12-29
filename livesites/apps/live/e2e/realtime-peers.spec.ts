import type { Browser, Page } from '@playwright/test';
import { blankSite } from '@livesites/templates/site';
import {
  addSection,
  expect,
  test,
  adoptGuest,
  canvasFrame,
  designHeaders,
  frameSections,
  mintGuest,
  seedDesign,
} from './fixtures';

// Two people on one shared site (docs/specs/012-collaboration/realtime-conflict-resolution.md): each sees
// the other online, a section one adds reaches the other side live, the autosave keeps everyone's edits (a peer's is
// never saved back over or reverted).

const apiBase = process.env.NEXT_PUBLIC_API_BASE ?? '/api';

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
      if (o) localStorage.setItem('livesites:v2:name-confirmed', '1');
    },
    { o: owner },
  );
  const page = await ctx.newPage();
  await page.goto(url);
  return page;
}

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
        elements: [],
        site: blankSite('Room'),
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
  await canvasFrame(ownerPage).waitFor();
  const peerPage = await openAs(browser, baseURL!, `/design/shared?s=${code}`, null);
  // An edit link makes the visitor an Editor, who joins at once under a defaulted name (first-edit.md); Keep It
  // confirms it.
  await peerPage.getByRole('button', { name: 'Keep It' }).click();
  await canvasFrame(peerPage).waitFor();
  await expect.poll(() => frameSections(ownerPage)).toBe(2);

  // Presence: the owner sees two people online, the peer among them.
  const online = ownerPage.locator('[role="img"][aria-label$="(Online)"]');
  await expect.poll(() => online.count()).toBeGreaterThanOrEqual(2);

  // A peer's section reaches the owner live.
  await addSection(peerPage);
  await expect.poll(() => frameSections(ownerPage)).toBe(3);

  // The owner edits too; the autosave keeps both, and a reload shows both.
  await addSection(ownerPage);
  await expect.poll(() => frameSections(peerPage)).toBe(4);
  await expect
    .poll(async () => {
      const res = await ownerPage.request.get(`${apiBase}/designs/${id}/tabs/${tabId}`, {
        headers,
      });
      return res.ok()
        ? (((await res.json()) as { tab?: { site?: { sections?: unknown[] } } }).tab?.site?.sections
            ?.length ?? 0)
        : 0;
    })
    .toBe(4);
  await ownerPage.reload();
  await expect.poll(() => frameSections(ownerPage)).toBe(4);

  await ownerPage.context().close();
  await peerPage.context().close();
});
