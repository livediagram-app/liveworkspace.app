import { dismissQuickTour, expect, expectNoPageErrors, test } from './fixtures';

// A Sync writes the server's copy before it removes this browser's, so a page closed between the two would leave both
// (docs/specs/006-document/offline-mode.md "Save to server"): the browser asks first, only while one runs.
test('the browser asks before a page closes on a running Sync', async ({ page, pageErrors }) => {
  test.setTimeout(60_000);
  await page.goto('/new?template=mindmap');
  await page.waitForURL(/\/document\/[^/?#]+/, { timeout: 30_000 });
  await page.locator('[data-canvas-a11y-root]').waitFor({ timeout: 30_000 });
  await dismissQuickTour(page);

  // The upload waits here until the test lets it go.
  let letGo!: () => void;
  const held = new Promise<void>((resolve) => (letGo = resolve));
  let uploading = false;
  await page.route(/\/documents$/, async (route) => {
    if (route.request().method() === 'POST') {
      uploading = true;
      await held;
    }
    await route.fallback();
  });
  await page.getByRole('button', { name: 'Share, Offline' }).click();
  await page.getByRole('button', { name: 'Sync Canvas' }).click();
  await expect.poll(() => uploading).toBe(true);

  const asked = page.waitForEvent('dialog');
  await page.close({ runBeforeUnload: true });
  const prompt = await asked;
  expect(prompt.type()).toBe('beforeunload');
  await prompt.dismiss();

  letGo();
  await expect(page.getByText(/^Synced\./)).toBeVisible();
  expectNoPageErrors(pageErrors);
  // Synced: it closes without a word.
  let askedAgain = false;
  page.on('dialog', (dialog) => {
    askedAgain = true;
    void dialog.accept();
  });
  const closed = page.waitForEvent('close');
  await page.close({ runBeforeUnload: true });
  await closed;
  expect(askedAgain).toBe(false);
});
