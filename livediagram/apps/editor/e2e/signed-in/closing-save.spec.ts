import type { Page, Request, Route } from '@playwright/test';
import { documentHeaders, expect, seedDocumentItem, test } from '../fixtures';
import { CANVAS, WEBBER } from './agent-session';
import { freshUserId, installSession } from './session';

// A page that reloads while it saves never writes over what the same person saved on another device in that moment, and
// its own edits are still there (docs/specs/006-document/delta-saves.md "A save nobody answered").

const shape = (id: string, x: number) => ({
  ...{ id, type: 'shape', shape: 'square', x, y: 240, width: 180, height: 80 },
  label: id,
});

async function openOn(page: Page, url: string) {
  await page.addInitScript(() => {
    localStorage.setItem('livediagram:v2:name-confirmed', '1');
    localStorage.setItem('livediagram:user-preferences:v1', JSON.stringify({ tourSeen: true }));
  });
  await page.goto(url);
  await page.locator(CANVAS).waitFor();
  await expect(on(page, 'first')).toBeVisible();
}
const on = (page: Page, id: string) => page.locator(`${CANVAS} [data-element-id="${id}"]`).first();
async function rename(page: Page, id: string, text: string) {
  await on(page, id).dblclick();
  await expect(page.locator(`${CANVAS} [contenteditable="true"]`).first()).toBeFocused();
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.type(text);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
}

for (const meanwhile of [true, false])
  test(`a page reloaded while it saves keeps its own edits${meanwhile ? ', and what another device saved' : ''}`, async ({
    page,
    browser,
    baseURL,
    pageErrors,
  }) => {
    test.setTimeout(90_000);
    const id = freshUserId('closing');
    await installSession(page, { ...WEBBER, id });
    const [documentId, tabId] = [crypto.randomUUID(), crypto.randomUUID()];
    const seeded = await seedDocumentItem(page.request, id, {
      id: documentId,
      name: 'Payments',
      tabs: [{ id: tabId, name: 'Board', elements: [shape('first', 200), shape('second', 480)] }],
    });
    expect(seeded.ok()).toBe(true);
    const stored = async () => {
      const res = await page.request.get(`/api/documents/${documentId}/tabs/${tabId}`, {
        headers: await documentHeaders(page.request, id, documentId, {
          Origin: new URL(baseURL!).origin,
        }),
      });
      const { tab } = (await res.json()) as { tab: { elements: { label: string }[] } };
      return tab.elements.map((e) => e.label);
    };

    // This page hears nobody: its live connection never opens. Its tab saves wait in `held`, and once one does, its
    // reads wait until every save has reached the api, in the order they were sent.
    await page.route('**/room-ticket', () => {});
    const held: Request[] = [];
    let reading = Promise.resolve();
    await page.route(`**/api/documents/${documentId}/tabs/${tabId}*`, async (route: Route) => {
      if (route.request().method() !== 'GET') return void held.push(route.request());
      await reading;
      await route.continue();
    });
    await page.route(`**/api/documents/${documentId}/tabs/${tabId}/delta`, (route) => {
      held.push(route.request());
    });
    await openOn(page, `/document/${documentId}`);

    const other = await (await browser.newContext({ baseURL })).newPage();
    await installSession(other, { ...WEBBER, id });
    await openOn(other, `/document/${documentId}`);
    const second = meanwhile ? 'theirs' : 'second';
    if (meanwhile) await rename(other, 'second', 'theirs');
    await expect.poll(stored).toEqual(['first', second]);

    await rename(page, 'first', 'mine');
    await expect.poll(() => held.length).toBe(1);
    await rename(page, 'first', 'mine, last');
    let arrived = () => {};
    reading = new Promise((resolve) => (arrived = resolve));
    const reloaded = page.reload();
    await expect.poll(() => held.length).toBe(2);
    const answers: number[] = [];
    for (const save of held.splice(0)) {
      const res = await page.request.fetch(save.url(), {
        method: save.method(),
        headers: await save.allHeaders(),
        data: save.postData() ?? '',
      });
      answers.push(res.status());
    }
    expect(answers).toEqual(meanwhile ? [409, 409] : [200, 200]);
    expect(await stored()).toEqual([meanwhile ? 'first' : 'mine, last', second]);
    await page.unrouteAll();
    arrived();
    await reloaded;

    await expect(on(page, 'second')).toContainText(second);
    await expect(on(page, 'first')).toContainText('mine, last');
    await expect.poll(stored, { timeout: 20_000 }).toEqual(['mine, last', second]);
    // Put back, it is an edit like any other: the other device hears of it.
    if (meanwhile)
      await expect(on(other, 'first')).toContainText('mine, last', { timeout: 20_000 });
    expect(pageErrors).toEqual([]);
  });
