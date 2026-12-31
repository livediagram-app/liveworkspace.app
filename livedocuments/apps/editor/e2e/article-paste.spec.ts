import { expect, expectNoPageErrors, test } from './fixtures';

// Pasting into an article (docs/specs/016-platform/trusted-types.md, "ProseMirror (the article editor)"): the editor
// parses the clipboard's HTML through its own ProseMirrorClipboard policy. It used to ask the page's `default` policy
// first, which refuses HTML, so a rich paste from anywhere (a web page, a document, another article) pasted nothing
// and logged a refusal. Only a real page with the enforced header shows it, hence an end-to-end test.
test('a rich paste into an article keeps its text and formatting', async ({ page, pageErrors }) => {
  await page.goto('/new?template=article');
  const editor = page.locator('.ProseMirror').first();
  await editor.waitFor({ timeout: 30_000 });
  // The writing's box spans every page of the article, its middle the gap between two pages: click its first line.
  await editor.locator('[data-block-id]').first().click();
  await page.keyboard.press('End');
  await page.keyboard.press('Enter');
  await page.evaluate(() => {
    const data = new DataTransfer();
    data.setData(
      'text/html',
      '<meta charset="utf-8"><p>Pasted <strong>in bold</strong> and <em>italic</em></p>',
    );
    data.setData('text/plain', 'Pasted in bold and italic');
    document.activeElement?.dispatchEvent(
      new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }),
    );
  });
  await expect(editor.locator('strong', { hasText: 'in bold' })).toBeVisible();
  await expect(editor.locator('em', { hasText: 'italic' })).toBeVisible();
  expectNoPageErrors(pageErrors);
});

// article-pages.md "Drawings on the clipboard": a drawing's shapes are the page's own and go with its block, so a cut one
// used to paste as nothing. Real keys over the real clipboard, which only a browser has.
test('a drawing cut and pasted comes back with what is in it, and again as a second', async ({
  page,
  pageErrors,
}) => {
  await page.goto('/new?template=article');
  const editor = page.locator('.ProseMirror').first();
  await editor.waitFor({ timeout: 30_000 });
  await editor.locator('[data-block-id]').first().click();
  await page.keyboard.press('End');
  await page.keyboard.press('Enter');
  const before = await editor.locator('.article-zone').count();
  // Shapes copied from a canvas land in the writing as a drawing.
  await page.evaluate((kind) => {
    const box = (id: string, x: number) => ({
      id,
      type: 'shape',
      shape: 'square',
      x,
      y: 0,
      width: 120,
      height: 60,
      label: id,
    });
    const data = new DataTransfer();
    data.setData(
      'text/plain',
      JSON.stringify({
        kind,
        schemaVersion: 2,
        copiedAt: 0,
        elements: [box('Cut Me One', 0), box('Cut Me Two', 200)],
      }),
    );
    document.activeElement?.dispatchEvent(
      new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }),
    );
  }, 'livedocuments.elements');
  const zones = editor.locator('.article-zone');
  const shapes = page
    .locator('[data-canvas-a11y-root] [data-element-id]')
    .filter({ hasText: /^Cut Me/ });
  await expect(zones).toHaveCount(before + 1);
  await expect(shapes).toHaveCount(2);
  // A press on its empty edge picks the drawing itself.
  await zones.first().click({ position: { x: 8, y: 8 } });
  await expect(editor.locator('.article-zone.ProseMirror-selectednode')).toHaveCount(1);
  await page.keyboard.press('ControlOrMeta+x');
  await expect(zones).toHaveCount(before);
  await expect(shapes).toHaveCount(0);
  await page.keyboard.press('ControlOrMeta+v');
  await expect(zones).toHaveCount(before + 1);
  await expect(shapes).toHaveCount(2);
  await page.keyboard.press('ControlOrMeta+v');
  await expect(zones).toHaveCount(before + 2);
  await expect(shapes).toHaveCount(4);
  // Each paste is a step of its own, and the cut another.
  await page.keyboard.press('ControlOrMeta+z');
  await expect(shapes).toHaveCount(2);
  await page.keyboard.press('ControlOrMeta+z');
  await expect(shapes).toHaveCount(0);
  await page.keyboard.press('ControlOrMeta+z');
  await expect(shapes).toHaveCount(2);
  await expect(zones).toHaveCount(before + 1);
  await page.keyboard.press('ControlOrMeta+Shift+z');
  await expect(shapes).toHaveCount(0);
  expectNoPageErrors(pageErrors);
});
