import type { Browser, Locator, Page } from '@playwright/test';
import {
  adoptGuest,
  documentHeaders,
  expect,
  markModeToursSeen,
  mintGuest,
  serverNewUrl,
  test,
} from './fixtures';

// A Space walked by two people (docs/specs/003-system-architecture/e2e-smoke.md "The smoke"): a Spaces template opens
// walking as it lands (docs/specs/008-canvas/avatar-mode.md), a second person joins from a share link and walks in
// too, and each sees the other's character move as they steer with the arrows. The relay between them is the room's
// avatar fan-out (apps/api room-avatar-track.ts on the shared presence relay), so this is the one browser check of it
// end to end.

const apiBase = process.env.NEXT_PUBLIC_API_BASE ?? '/api';
const CANVAS = '[data-canvas-a11y-root]';
// A Spaces template: a small pod with an Avatar Pad in its middle (packages/templates template-builders-spaces.ts).
const SPACE = 'team-pod';

async function personIn(browser: Browser, baseURL: string, owner: string | null): Promise<Page> {
  const ctx = await browser.newContext({ baseURL, viewport: { width: 1440, height: 860 } });
  if (owner) await adoptGuest(ctx, owner);
  await ctx.addInitScript(
    ({ o }) => {
      // The owner has a name; the second person keeps the defaulted one from the name tray.
      if (o) localStorage.setItem('livehuddle:v2:name-confirmed', '1');
    },
    { o: owner },
  );
  // The Receptionist's welcome stays away; its bubble would take the arrows.
  await markModeToursSeen(ctx);
  return ctx.newPage();
}

const self = (page: Page) => page.locator('[data-avatar="self"]');
const peer = (page: Page) => page.locator('[data-avatar="peer"]');

async function leftOf(avatar: Locator): Promise<number> {
  // Placed by a transform (docs/specs/008-canvas/canvas-performance.md "Walking renders the characters, not the
  // canvas"): its x is the translate's first length.
  return avatar.evaluate((el) =>
    parseFloat(/translate\(([-\d.]+)px/.exec((el as HTMLElement).style.transform)?.[1] ?? 'NaN'),
  );
}

// Steer with an arrow held down, as a person walks, until the other person sees the character move: how far it goes
// in a set time depends on how busy the machine is.
async function walkRightUntilSeen(page: Page, seen: Locator): Promise<void> {
  const from = await leftOf(seen);
  await page.keyboard.down('ArrowRight');
  try {
    await expect.poll(() => leftOf(seen), { timeout: 10_000 }).toBeGreaterThan(from + 20);
  } finally {
    await page.keyboard.up('ArrowRight');
  }
}

test('two people walk a Space and each sees the other move', async ({ page, browser, baseURL }) => {
  test.setTimeout(60_000);
  const owner = await mintGuest(page.request);
  const ownerPage = await personIn(browser, baseURL!, owner);
  await ownerPage.goto(await serverNewUrl(ownerPage, `/new?template=${SPACE}`));
  await ownerPage.locator(CANVAS).waitFor({ timeout: 30_000 });
  // A Spaces template opens walking as it lands.
  await expect(self(ownerPage)).toHaveCount(1, { timeout: 15_000 });
  await expect(ownerPage).toHaveURL(/\/document\/[^/?]+/);
  const id = new URL(ownerPage.url()).pathname.split('/').filter(Boolean).pop()!;

  const headers = await documentHeaders(page.request, owner, id, {
    Origin: new URL(baseURL!).origin,
  });
  const share = await page.request.post(`${apiBase}/documents/${id}/share`, {
    headers,
    data: { role: 'edit' },
  });
  expect(share.ok(), `share: ${share.status()}`).toBe(true);
  const code = ((await share.json()) as { link: { code: string } }).link.code;
  // The owner's page learns of the link it was shared by on its next open, as after sharing from the Share dialog and
  // coming back: presence goes out only on a shared Space. The Space opens walking again.
  await ownerPage.reload();
  await ownerPage.locator(CANVAS).waitFor();
  await expect(self(ownerPage)).toHaveCount(1, { timeout: 15_000 });

  const guestPage = await personIn(browser, baseURL!, null);
  await guestPage.goto(`/document/shared?s=${code}`);
  // The second person joins at once under their defaulted name (first-edit.md) and keeps it from the name tray.
  await guestPage
    .getByRole('status')
    .filter({ hasText: /You.re .+ here/ })
    .getByRole('button', { name: 'Keep It' })
    .click();
  await guestPage.locator(CANVAS).waitFor();
  // The Space opens walking for the second person too, and each sees the other's character.
  await expect(self(guestPage)).toHaveCount(1, { timeout: 15_000 });
  await expect(peer(ownerPage)).toHaveCount(1, { timeout: 15_000 });
  await expect(peer(guestPage)).toHaveCount(1, { timeout: 15_000 });

  // The owner walks right: the guest sees the owner's character move.
  await walkRightUntilSeen(ownerPage, peer(guestPage));

  // And the other way round.
  await walkRightUntilSeen(guestPage, peer(ownerPage));

  // Each side as its person sees it, for the report.
  await ownerPage.screenshot({ path: test.info().outputPath('owner.png') });
  await guestPage.screenshot({ path: test.info().outputPath('guest.png') });

  await ownerPage.context().close();
  await guestPage.context().close();
});
