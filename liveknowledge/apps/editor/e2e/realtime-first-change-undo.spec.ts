import type { Browser, Locator, Page } from '@playwright/test';
import { expect, expectNoPageErrors, pageOwnerHeaders, serverNewUrl, test } from './fixtures';
import { ensureEditing, titleOf, writing } from './knowledgebase';

// Two people on one page, and the first change of its draft undone (docs/specs/030-knowledgebase/editing.md "Edit mode"):
// only the change goes. It used to take the whole draft with it, and with that everything the other had typed since.

const SETTLED_MS = 15_000;
const TABLE =
  '<table><tr><th>Day</th><th>Job</th></tr><tr><td>Mon</td><td>Shop</td></tr><tr><td>Tue</td><td>Cook</td></tr></table>';
const apiBase = process.env.NEXT_PUBLIC_API_BASE ?? '/api';

const pasteInto = (page: Page, type: string, text: string) =>
  page.evaluate(
    ([kind, content]) => {
      const data = new DataTransfer();
      data.setData(kind, content);
      (document.activeElement ?? document.body).dispatchEvent(
        new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }),
      );
    },
    [type, text] as const,
  );
const body = (page: Page) => writing(page).locator('p.article-body').first();
const cell = (page: Page, row: number, col: number) =>
  writing(page).locator('table').first().locator('tr').nth(row).locator('th,td').nth(col);
const save = (page: Page) => page.getByRole('button', { name: 'Save', exact: true });
const endOf = async (page: Page, at: Locator) => {
  await at.click();
  await page.keyboard.press('End');
};
// Typing is one step once it pauses, and is stored soon after.
const pause = (page: Page) => page.waitForTimeout(1_500);

// A saved page with words and a table, two people editing it, and nothing changed yet.
async function twoEditing(page: Page, browser: Browser, baseURL: string) {
  await page.goto(await serverNewUrl(page, '/new?template=article'));
  await writing(page).waitFor({ timeout: 30_000 });
  const id = new URL(page.url()).pathname.split('/').filter(Boolean).pop()!;
  await ensureEditing(page);
  await endOf(page, body(page));
  await page.keyboard.press('Enter');
  await pasteInto(page, 'text/html', TABLE);
  await expect(cell(page, 1, 0)).toHaveText('Mon');
  await pause(page);
  await save(page).click();
  await expect(writing(page)).toHaveAttribute('contenteditable', 'false');
  await pause(page);
  const headers = await pageOwnerHeaders(page, { Origin: new URL(baseURL).origin }, id);
  const share = await page.request.post(`${apiBase}/documents/${id}/share`, {
    headers,
    data: { role: 'edit' },
  });
  const { link } = (await share.json()) as { link: { code: string } };
  const peer = await (await browser.newContext({ baseURL })).newPage();
  await peer.goto(`/document/${id}?s=${link.code}`);
  await peer.getByRole('button', { name: 'Keep It' }).click();
  await writing(peer).waitFor({ timeout: 30_000 });
  await ensureEditing(page);
  await ensureEditing(peer);
  return peer;
}

const box = (label: string) =>
  JSON.stringify({
    kind: 'liveknowledge.elements',
    schemaVersion: 2,
    copiedAt: 0,
    elements: [
      { id: label, type: 'shape', shape: 'square', x: 0, y: 0, width: 120, height: 60, label },
    ],
  });
const drawn = (page: Page, label: string) =>
  page.locator('[data-canvas-a11y-root] [data-element-id]').filter({ hasText: label });

type Change = {
  name: string;
  make: (page: Page) => Promise<void>;
  made: (page: Page) => Promise<void>;
  gone: (page: Page) => Promise<void>;
};
const words = (name: string, at: (page: Page) => Locator): Change => ({
  name,
  make: async (page) => {
    await endOf(page, at(page));
    await page.keyboard.type(' mine');
  },
  made: (page) => expect(at(page)).toContainText('mine', { timeout: SETTLED_MS }),
  gone: (page) => expect(at(page)).not.toContainText('mine', { timeout: SETTLED_MS }),
});
const rows = (page: Page) => writing(page).locator('table').first().locator('tr');
const CHANGES: Change[] = [
  words('a table cell', (page) => cell(page, 1, 1)),
  words('a paragraph', body),
  words("the page's title", titleOf),
  {
    name: 'a new row',
    make: async (page) => {
      await endOf(page, cell(page, 2, 1));
      await page.keyboard.press('Tab');
    },
    made: (page) => expect(rows(page)).toHaveCount(4, { timeout: SETTLED_MS }),
    gone: (page) => expect(rows(page)).toHaveCount(3, { timeout: SETTLED_MS }),
  },
  {
    name: 'a drawing',
    make: async (page) => {
      await endOf(page, body(page));
      await pasteInto(page, 'text/plain', box('Mine Drawn'));
    },
    made: (page) => expect(drawn(page, 'Mine Drawn')).toHaveCount(1, { timeout: SETTLED_MS }),
    gone: (page) => expect(drawn(page, 'Mine Drawn')).toHaveCount(0, { timeout: SETTLED_MS }),
  },
];

for (const change of CHANGES)
  test(`undoing ${change.name}, the first change, leaves what the other typed`, async ({
    page,
    browser,
    baseURL,
    pageErrors,
  }) => {
    test.setTimeout(90_000);
    const peer = await twoEditing(page, browser, baseURL!);
    await change.make(page);
    await change.made(peer);
    await pause(page);
    await endOf(peer, cell(peer, 2, 0));
    await peer.keyboard.type(' theirs');
    await expect(cell(page, 2, 0)).toHaveText('Tue theirs', { timeout: SETTLED_MS });
    await pause(peer);

    await page.keyboard.press('ControlOrMeta+z');
    for (const p of [page, peer]) {
      await change.gone(p);
      await expect(cell(p, 2, 0)).toHaveText('Tue theirs');
    }
    await page.keyboard.press('ControlOrMeta+Shift+z');
    for (const p of [page, peer]) {
      await change.made(p);
      await expect(cell(p, 2, 0)).toHaveText('Tue theirs');
    }
    await page.keyboard.press('ControlOrMeta+z');
    for (const p of [page, peer]) await change.gone(p);
    await pause(page);

    // Kept in the draft over a reload, and saved by Save.
    await peer.reload();
    await writing(peer).waitFor({ timeout: 30_000 });
    await ensureEditing(peer);
    await expect(cell(peer, 2, 0)).toHaveText('Tue theirs', { timeout: SETTLED_MS });
    await change.gone(peer);
    await save(page).click();
    await expect(writing(page)).toHaveAttribute('contenteditable', 'false');
    await expect(cell(page, 2, 0)).toHaveText('Tue theirs');
    await change.gone(page);
    await peer.context().close();
    expectNoPageErrors(pageErrors);
  });

test('with nobody else typing, undoing the first change leaves nothing unsaved', async ({
  page,
  browser,
  baseURL,
  pageErrors,
}) => {
  test.setTimeout(90_000);
  const peer = await twoEditing(page, browser, baseURL!);
  await peer.context().close();
  await endOf(page, cell(page, 1, 1));
  await page.keyboard.type(' mine');
  const unsaved = page.getByText('Unsaved changes');
  await expect(unsaved.first()).toBeVisible({ timeout: SETTLED_MS });
  await pause(page);
  await page.keyboard.press('ControlOrMeta+z');
  await expect(cell(page, 1, 1)).toHaveText('Shop');
  await expect(unsaved).toHaveCount(0);
  // Cancel has nothing to ask about.
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(writing(page)).toHaveAttribute('contenteditable', 'false');
  expectNoPageErrors(pageErrors);
});
