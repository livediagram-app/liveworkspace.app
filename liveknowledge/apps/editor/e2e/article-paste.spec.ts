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
