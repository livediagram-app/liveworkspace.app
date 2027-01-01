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

// article-pages.md "Drawings on the clipboard": shapes copied from a canvas used to land wherever their old place on the
// canvas fell on the page. Real layout decides where they stand, so a real browser checks it.
test('shapes copied from a canvas land where the caret is, all of them inside however far apart', async ({
  page,
  pageErrors,
}) => {
  await page.goto('/new?template=article');
  const editor = page.locator('.ProseMirror').first();
  await editor.waitFor({ timeout: 30_000 });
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
      ['livedocuments.elements', far] as const,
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
