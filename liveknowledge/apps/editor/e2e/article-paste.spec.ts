import type { Page } from '@playwright/test';
import { holdLiveConnection } from '@liveworkspace/e2e-kit/connection';
import { settled } from '@liveworkspace/e2e-kit/settled';
import { expect, expectNoPageErrors, pageOwnerHeaders, serverNewUrl, test } from './fixtures';
import { ensureEditing } from './knowledgebase';

/** Two boxes copied from a canvas, pasted wherever the focus is: in the writing, or on the canvas with none there. */
const pasteBoxes = (
  page: Page,
  names: readonly [string, string],
  { x = 0, y = 0, height = 60 }: { x?: number; y?: number; height?: number } = {},
) =>
  page.evaluate(
    ([kind, labels, x, y, height]) => {
      const data = new DataTransfer();
      const elements = labels.map((label, i) => ({
        id: label,
        type: 'shape',
        shape: 'square',
        x: x + i * 200,
        y,
        width: 120,
        height,
        label,
      }));
      data.setData('text/plain', JSON.stringify({ kind, schemaVersion: 2, copiedAt: 0, elements }));
      (document.activeElement ?? document.body).dispatchEvent(
        new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }),
      );
    },
    ['liveknowledge.elements', names, x, y, height] as const,
  );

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

// article-pages.md "Drawings on the clipboard": where a paste with no caret comes down says nothing about what stands
// there. Real layout decides what it lies over, so a real browser checks it.
test('shapes pasted with no caret go under the title, and leave the drawings there as they were', async ({
  page,
  pageErrors,
}) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto('/new?template=article');
  const editor = page.locator('.ProseMirror').first();
  await editor.waitFor({ timeout: 30_000 });
  await ensureEditing(page);
  await editor.locator('p.article-body').first().click();
  await page.keyboard.press('End');
  // Tall enough that the drawing is no taller than its shapes need.
  await pasteBoxes(page, ['Own One', 'Own Two'], { height: 300 });
  const own = editor.locator('.article-zone').first();
  await expect(own).toBeVisible();
  await own.click({ position: { x: 8, y: 8 } });
  await page.getByRole('button', { name: 'Wrap Left' }).click();
  const titles = editor.locator('[data-article-style="title"], [data-article-style="subtitle"]');
  const blocks = await editor.locator('> [data-block-id]').count();
  const id = await own.getAttribute('data-block-id');
  const drawing = editor.locator(`[data-block-id="${id}"]`);
  const size = () => drawing.evaluate((el: HTMLElement) => [el.offsetWidth, el.offsetHeight]);
  await expect
    .poll(async () => (await size())[0])
    .toBeLessThan((await editor.boundingBox())!.width);
  const was = await size();
  const shape = (name: string) =>
    page.locator('[data-canvas-a11y-root] [data-element-id]').filter({ hasText: name }).first();
  const inside = async (name: string, zone: typeof drawing) => {
    const [z, s] = [(await zone.boundingBox())!, (await shape(name).boundingBox())!];
    return (
      s.x >= z.x && s.y >= z.y && s.x + s.width <= z.x + z.width && s.y + s.height <= z.y + z.height
    );
  };
  await expect.poll(() => inside('Own One', drawing)).toBe(true);
  for (const at of [
    { x: -200, y: -40 },
    { x: -200, y: 120 },
    { x: -200, y: 260 },
    { x: -200, y: 320 },
  ]) {
    await page.evaluate(() => {
      getSelection()?.removeAllRanges();
      (document.activeElement as HTMLElement | null)?.blur();
    });
    await pasteBoxes(page, ['New One', 'New Two'], at);
    await expect(editor.locator('> [data-block-id]')).toHaveCount(blocks + 1);
    await expect(titles).toHaveCount(2);
    expect(
      await editor
        .locator('> [data-block-id]')
        .evaluateAll((els) => els.slice(0, 2).map((el) => el.getAttribute('data-article-style'))),
    ).toEqual(['title', 'subtitle']);
    const made = editor.locator(`.article-zone:not([data-block-id="${id}"])`);
    await expect.poll(() => inside('New One', made), 'in the new drawing').toBe(true);
    await expect.poll(() => inside('New Two', made), 'both of them').toBe(true);
    await expect.poll(() => inside('Own One', drawing), 'its own where it was').toBe(true);
    expect(await size()).toEqual(was);
    await page.keyboard.press('ControlOrMeta+z');
    await expect(made).toHaveCount(0);
    await expect(shape('New One')).toHaveCount(0);
  }
  expectNoPageErrors(pageErrors);
});

// article-pages.md "Wrap": a drawing is a box of a set width, so one too wide for the room beside a wrapped one was laid
// over it. Only a browser lays a page out.
test('a drawing pasted after a wrapped one starts under it, never over it', async ({
  page,
  pageErrors,
}) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto('/new?template=article');
  const editor = page.locator('.ProseMirror').first();
  await editor.waitFor({ timeout: 30_000 });
  await ensureEditing(page);
  await editor.locator('p.article-body').first().click();
  await page.keyboard.press('End');
  await pasteBoxes(page, ['Own One', 'Own Two'], { height: 300 });
  const own = editor.locator('.article-zone').first();
  await expect(own).toBeVisible();
  await own.click({ position: { x: 8, y: 8 } });
  await page.getByRole('button', { name: 'Wrap Left' }).click();
  await expect(own).toHaveClass(/article-zone-left/);
  // With the drawing picked, a paste goes in just after it.
  await own.click({ position: { x: 8, y: 8 } });
  await expect(editor.locator('.article-zone.ProseMirror-selectednode')).toHaveCount(1);
  await pasteBoxes(page, ['New One', 'New Two']);
  const made = editor.locator('.article-zone-left + .article-zone-inline');
  await expect(made).toHaveCount(1);
  await expect
    .poll(async () => {
      const [a, b] = [(await own.boundingBox())!, (await made.boundingBox())!];
      return b.y - (a.y + a.height);
    }, 'under the wrapped drawing')
    .toBeGreaterThanOrEqual(0);
  const shape = page
    .locator('[data-canvas-a11y-root] [data-element-id]')
    .filter({ hasText: 'New One' });
  await expect
    .poll(async () => {
      const [a, s] = [(await own.boundingBox())!, (await shape.boundingBox())!];
      return s.y - (a.y + a.height);
    }, 'and its shapes with it')
    .toBeGreaterThanOrEqual(0);
  expectNoPageErrors(pageErrors);
});

// The same paste on a phone, which draws a drawing smaller and elsewhere than it is stored: its shapes were stored far
// below the new drawing, some 2.6 times their size, over the writing there.
for (const y of [550, 700])
  test(`shapes pasted on a phone with no caret are in the new drawing for good, from y ${y}`, async ({
    page,
    pageErrors,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/new?template=article');
    const editor = page.locator('.ProseMirror').first();
    await editor.waitFor({ timeout: 30_000 });
    await ensureEditing(page);
    await editor.locator('p.article-body').first().click();
    await page.keyboard.press('End');
    await pasteBoxes(page, ['Own One', 'Own Two'], { height: 300 });
    const zones = editor.locator('.article-zone');
    await expect(zones).toHaveCount(1);
    const own = await zones.first().getAttribute('data-block-id');
    /** Each shape, the drawing it stands wholly inside, and how wide it is. */
    const held = () =>
      page.evaluate((own) => {
        const boxes = [...document.querySelectorAll<HTMLElement>('.ProseMirror > .article-zone')];
        return [...document.querySelectorAll('[data-canvas-a11y-root] [data-element-id]')]
          .filter((el) => el.textContent.trim())
          .map((el) => {
            const s = el.getBoundingClientRect();
            const zone = boxes.find((b) => {
              const z = b.getBoundingClientRect();
              return (
                s.left >= z.left && s.top >= z.top && s.right <= z.right && s.bottom <= z.bottom
              );
            });
            const where = zone ? (zone.dataset.blockId === own ? 'own' : 'new') : 'loose';
            return `${el.textContent.trim()}: ${where}${s.width > 125 ? `, ${s.width} px wide` : ''}`;
          })
          .sort();
      }, own);
    const own2 = ['Own One: own', 'Own Two: own'];
    await expect.poll(held).toEqual(own2);
    // The page scrolls to the drawing it was given, and the heights below are measured from there.
    await expect(zones.first()).toBeInViewport();
    await settled(zones.first(), { inView: false });
    await page.evaluate(() => {
      getSelection()?.removeAllRanges();
      (document.activeElement as HTMLElement | null)?.blur();
    });
    await pasteBoxes(page, ['New One', 'New Two'], { x: -200, y });
    const all = ['New One: new', 'New Two: new', ...own2];
    await expect(zones).toHaveCount(2);
    await expect.poll(held, 'as it is pasted').toEqual(all);
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(editor).toHaveAttribute('contenteditable', 'false');
    await page.reload();
    await expect.poll(held, 'saved, and opened again').toEqual(all);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.reload();
    await expect.poll(held, 'opened in a wide window').toEqual(all);
    expectNoPageErrors(pageErrors);
  });

// article-pages.md "Holding a paragraph": on a page others may be on, the words wait for the room's answer and the rest
// of the cut does not; it is one step all the same. Offline every hold is given at once, so this needs a shared page.
// Held back: what one person does while the other's live connection is still starting used never to reach them
// (docs/specs/012-collaboration/resync-without-reload.md "Joining").
for (const held of [0, 5_000])
  test(`words and a drawing cut together on a shared page come back in one undo, for both people${held ? ', one of them joining slowly' : ''}`, async ({
    page,
    browser,
    baseURL,
    pageErrors,
  }) => {
    const address = await serverNewUrl(page, '/new?template=article');
    await page.goto(address);
    const editor = page.locator('.ProseMirror').first();
    await editor.waitFor({ timeout: 30_000 });
    const id = new URL(page.url()).pathname.split('/').filter(Boolean).pop()!;
    await ensureEditing(page);
    await editor.locator('p.article-body').first().click();
    await page.keyboard.press('End');
    await pasteBoxes(page, ['Cut One', 'Cut Two']);
    const shapesOn = (p: Page) =>
      p.locator('[data-canvas-a11y-root] [data-element-id]').filter({ hasText: /^Cut (One|Two)/ });
    await expect(shapesOn(page)).toHaveCount(2);
    const headers = await pageOwnerHeaders(page, { Origin: new URL(baseURL!).origin }, id);
    const apiBase = process.env.NEXT_PUBLIC_API_BASE ?? '/api';
    const share = await page.request.post(`${apiBase}/documents/${id}/share`, {
      headers,
      data: { role: 'edit' },
    });
    const { link } = (await share.json()) as { link: { code: string } };
    const context = await browser.newContext({ baseURL: baseURL! });
    const peer = await context.newPage();
    if (held) {
      test.setTimeout(60_000);
      await holdLiveConnection(peer, held);
    }
    await peer.goto(`/document/${id}?s=${link.code}`);
    await peer.getByRole('button', { name: 'Keep It' }).click();
    const peerEditor = peer.locator('.ProseMirror').first();
    await ensureEditing(peer);
    await expect(shapesOn(peer)).toHaveCount(2);
    const words = (await editor.locator('p.article-body').first().textContent())!;

    await editor
      .locator('p.article-body')
      .first()
      .click({ position: { x: 60, y: 8 } });
    await editor
      .locator('.article-zone ~ p.article-body')
      .nth(1)
      .click({ position: { x: 60, y: 8 }, modifiers: ['Shift'] });
    await page.keyboard.press('ControlOrMeta+x');
    for (const [p, e] of [
      [page, editor],
      [peer, peerEditor],
    ] as const) {
      await expect(shapesOn(p)).toHaveCount(0);
      await expect(e.locator('.article-zone')).toHaveCount(0);
      await expect(e.locator('p.article-body').first()).not.toHaveText(words);
    }
    await page.keyboard.press('ControlOrMeta+z');
    for (const [p, e] of [
      [page, editor],
      [peer, peerEditor],
    ] as const) {
      await expect(e.locator('p.article-body').first()).toHaveText(words);
      await expect(e.locator('.article-zone')).toHaveCount(1);
      await expect(shapesOn(p)).toHaveCount(2);
    }
    await context.close();
    expectNoPageErrors(pageErrors);
  });

// continuous-page.md "Who settles it, and when": words are laid out as they are typed and written when the typing
// pauses, and the height the first of them asked for went to the saved page. Wide and narrow windows, before and after
// a reload.
for (const width of [1920, 1440])
  test(`Cancel leaves the page as tall as it was saved, ${width} px wide`, async ({
    page,
    pageErrors,
  }) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto('/new?template=article');
    const editor = page.locator('.ProseMirror').first();
    await editor.waitFor({ timeout: 30_000 });
    await ensureEditing(page);
    await editor.locator('p.article-body').first().click();
    await page.keyboard.press('End');
    await pasteBoxes(page, ['Cut One', 'Cut Two']);
    const zones = editor.locator('.article-zone');
    await expect(zones).toHaveCount(1);
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(editor).toHaveAttribute('contenteditable', 'false');
    // The writing's box is as tall as the page is stored, less its margins; still for a second once it has settled.
    const height = () => editor.evaluate((el: HTMLElement) => parseFloat(el.style.minHeight));
    const settled = async () => {
      let last = -1;
      await expect
        .poll(
          async () => {
            const was = last;
            last = await height();
            return was === last;
          },
          { intervals: [1_000] },
        )
        .toBe(true);
      return last;
    };
    const saved = await settled();
    for (const line of ['first', 'last'] as const) {
      await ensureEditing(page);
      await editor
        .locator('p.article-body')
        [line]()
        .click({ position: { x: 4, y: 8 } });
      await page.keyboard.press('End');
      for (let i = 0; i < 4; i++) {
        await page.keyboard.press('Enter');
        await page.keyboard.type(`Line ${i}`);
      }
      await zones.first().click({ position: { x: 8, y: 8 } });
      await page.keyboard.press('ControlOrMeta+x');
      await expect(zones).toHaveCount(0);
      await page.getByRole('button', { name: 'Cancel', exact: true }).click();
      await page.getByRole('button', { name: 'Discard Changes' }).click();
      await expect(zones).toHaveCount(1);
      await expect(editor).not.toContainText('Line 0');
      expect(await settled()).toBe(saved);
    }
    await page.reload();
    await editor.waitFor({ timeout: 30_000 });
    expect(await settled()).toBe(saved);
    expectNoPageErrors(pageErrors);
  });
