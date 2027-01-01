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

// article-pages.md "Drawings on the clipboard": shapes copied from a canvas used to land wherever their old place on the
// canvas fell on the page. Real layout decides where they stand, so a real browser checks it.
test('shapes copied from a canvas land where the caret is, all of them inside however far apart', async ({
  page,
  pageErrors,
}) => {
  await page.goto('/new?template=article');
  const editor = page.locator('.ProseMirror').first();
  await editor.waitFor({ timeout: 30_000 });
  await ensureEditing(page);
  const pasteShapes = (far: { x: number; y: number }) =>
    page.evaluate(
      ([kind, at]) => {
        const box = (id: string, x: number, y: number) => ({
          id,
          type: 'shape',
          shape: 'square',
          x,
          y,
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
            elements: [box('Paste One', 0, 0), box('Paste Two', at.x, at.y)],
          }),
        );
        document.activeElement?.dispatchEvent(
          new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }),
        );
      },
      ['liveknowledge.elements', far] as const,
    );
  const shapes = page
    .locator('[data-canvas-a11y-root] [data-element-id]')
    .filter({ hasText: /^Paste (One|Two)/ });
  const body = editor.locator('p.article-body').first();
  const words = (await body.textContent())!;
  for (const far of [
    { x: 240, y: 0 },
    { x: 1_500, y: 2_600 },
  ]) {
    await body.click({ position: { x: 4, y: 8 } });
    await page.keyboard.press('Home');
    for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowRight');
    await expect
      .poll(() => page.evaluate(() => getSelection()?.anchorOffset), 'the caret is five letters in')
      .toBe(5);
    // The editor hears of a caret moved by a key on the next frame.
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => setTimeout(done))));
    await pasteShapes(far);
    // The paragraph is cut in two round it.
    const zone = editor.locator('p.article-body + .article-zone').first();
    await expect(zone).toBeVisible();
    await expect(body).toHaveText(words.slice(0, 5));
    await expect(shapes).toHaveCount(2);
    await expect
      .poll(async () => {
        const z = (await zone.boundingBox())!;
        const boxes = await shapes.evaluateAll((els) =>
          els.map((el) => {
            const r = el.getBoundingClientRect();
            return [r.left, r.top, r.right, r.bottom] as const;
          }),
        );
        return boxes.every(
          ([l, t, r, b]) => l >= z.x && t >= z.y && r <= z.x + z.width && b <= z.y + z.height,
        );
      }, 'both shapes stand inside the drawing')
      .toBe(true);
    await page.keyboard.press('ControlOrMeta+z');
    await expect(shapes).toHaveCount(0);
    await expect(body).toHaveText(words);
  }
  expectNoPageErrors(pageErrors);
});

// article-pages.md "Zones" and editing.md "Cancel": a phone draws the page narrower, and what it measures there is never
// the drawing's size; and what was added while editing goes with Cancel.
test('typing on a phone leaves a drawing its size, and Cancel takes the drawing away whole', async ({
  page,
  pageErrors,
}) => {
  await page.goto('/new?template=article');
  const editor = page.locator('.ProseMirror').first();
  await editor.waitFor({ timeout: 30_000 });
  await ensureEditing(page);
  await editor.locator('p.article-body').first().click();
  await page.keyboard.press('End');
  await page.evaluate(() => {
    const box = (id: string, y: number) => ({
      id,
      type: 'shape',
      shape: 'square',
      x: 0,
      y,
      width: 120,
      height: 60,
      label: id,
    });
    const data = new DataTransfer();
    data.setData(
      'text/plain',
      JSON.stringify({
        kind: 'liveknowledge.elements',
        schemaVersion: 2,
        copiedAt: 0,
        elements: [box('Tall One', 0), box('Tall Two', 185)],
      }),
    );
    document.activeElement?.dispatchEvent(
      new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }),
    );
  });
  const zone = editor.locator('p.article-body + .article-zone').first();
  await expect(zone).toBeVisible();
  const height = () => zone.evaluate((el) => (el as HTMLElement).offsetHeight);
  const wide = await height();
  const size = page.viewportSize()!;
  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(height, 'drawn smaller on a phone').toBeLessThan(wide * 0.7);
  await editor.focus();
  await page.keyboard.press('ControlOrMeta+End');
  await page.keyboard.type(' Typed on a phone.');
  await expect(editor).toContainText('Typed on a phone.');
  await editor.blur();
  await page.setViewportSize(size);
  await expect.poll(height, 'its own size again').toBe(wide);
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await page.getByRole('button', { name: 'Discard Changes' }).click();
  await expect(
    page.locator('[data-canvas-a11y-root] [data-element-id]').filter({ hasText: /^Tall/ }),
  ).toHaveCount(0);
  await expect(editor).not.toContainText('Typed on a phone.');
  expectNoPageErrors(pageErrors);
});
