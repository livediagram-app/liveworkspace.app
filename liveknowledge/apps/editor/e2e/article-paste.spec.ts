import { expect, expectNoPageErrors, test } from './fixtures';
import { ensureEditing } from './knowledgebase';

// Pasting into an article (docs/specs/016-platform/trusted-types.md, "ProseMirror (the article editor)"): the editor
// parses the clipboard's HTML through its own ProseMirrorClipboard policy. It used to ask the page's `default` policy
// first, which refuses HTML, so a rich paste from anywhere (a web page, a document, another article) pasted nothing
// and logged a refusal. Only a real page with the enforced header shows it, hence an end-to-end test.
test('a rich paste into an article keeps its text and formatting', async ({ page, pageErrors }) => {
  await page.goto('/new?template=article');
  const editor = page.locator('.ProseMirror').first();
  await editor.waitFor({ timeout: 30_000 });
  // A template's page opens to read (docs/specs/030-knowledgebase/editing.md): Edit, then the paste.
  await ensureEditing(page);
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

// article-pages.md "Tables": cells pasted over a table's own take the kind of the row they land in, so the header row
// stays a header whatever was copied, and the table grows to hold the rest.
test('cells pasted over a table keep its header row and grow it', async ({ page, pageErrors }) => {
  await page.goto('/new?template=article');
  const editor = page.locator('.ProseMirror').first();
  await editor.waitFor({ timeout: 30_000 });
  await ensureEditing(page);
  await editor.locator('[data-block-id]').first().click();
  await page.keyboard.press('End');
  await page.keyboard.press('Enter');
  const paste = (html: string) =>
    page.evaluate((markup) => {
      const data = new DataTransfer();
      data.setData('text/html', markup);
      document.activeElement?.dispatchEvent(
        new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }),
      );
    }, html);
  await paste('<table><tr><th>Day</th><th>Job</th></tr><tr><td>Mon</td><td>Shop</td></tr></table>');
  const table = editor.locator('table').filter({ hasText: 'Job' }).first();
  await expect(table.locator('th')).toHaveText(['Day', 'Job']);
  // Plain cells, over the first one.
  await table.locator('th').first().click();
  await paste(
    '<table><tr><td>When</td><td>What</td></tr><tr><td>Tue</td><td>Cook</td></tr><tr><td>Wed</td><td>Rest</td></tr></table>',
  );
  const pasted = editor.locator('table').filter({ hasText: 'What' }).first();
  await expect(pasted.locator('th')).toHaveText(['When', 'What']);
  await expect(pasted.locator('td')).toHaveText(['Tue', 'Cook', 'Wed', 'Rest']);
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
  await ensureEditing(page);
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
  }, 'liveknowledge.elements');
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
