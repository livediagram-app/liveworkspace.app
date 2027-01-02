import type { Locator, Page } from '@playwright/test';
import type { Site, SiteNode } from '@livesites/design/site';
import { expect, expectNoPageErrors, pageOwnerHeaders, startSite, test } from './fixtures';
import type { StoredSiteItem, StoredTab } from './stored';

// Words styled in capitals are saved as they were typed (docs/specs/004-interface-design/site-editor.md "The frame").
// In a real browser because jsdom has no innerText, no text-transform and no typing of its own.

/** The saved site, read back from the api. */
async function savedSite(page: Page): Promise<Site | null> {
  const id = new URL(page.url()).pathname.split('/').filter(Boolean).pop()!;
  const headers = await pageOwnerHeaders(page, {}, id);
  return page.evaluate(
    async ({ id, headers }) => {
      const item = (await (await fetch(`/api/sites/${id}`, { headers })).json()) as StoredSiteItem;
      const tabId = item.site?.tabs?.[0]?.id;
      if (!tabId) return null;
      const got = (await (
        await fetch(`/api/sites/${id}/tabs/${tabId}`, { headers })
      ).json()) as StoredTab;
      return (got.tab?.site as Site | undefined) ?? null;
    },
    { id, headers },
  );
}

const nodesOf = (n: SiteNode): SiteNode[] => [n, ...(n.children ?? []).flatMap(nodesOf)];
async function savedWords(page: Page, nodeId: string): Promise<string | undefined> {
  const site = await savedSite(page);
  const nodes = (site?.sections ?? []).flatMap((s) => nodesOf(s.root));
  return nodes.find((n) => n.id === nodeId)?.props.text;
}

/** Opens the line for typing with a double press and selects all its words. */
async function typeInto(page: Page, line: Locator): Promise<void> {
  await line.dblclick();
  await expect(line).toHaveAttribute('contenteditable', 'plaintext-only');
  await page.keyboard.press('ControlOrMeta+A');
}

/** A press beside the page: the words are kept and nothing is being typed. */
async function leave(line: Locator): Promise<void> {
  await line.evaluate((el: HTMLElement) => el.blur());
  await expect(line).not.toHaveAttribute('contenteditable', /.*/);
}

for (const size of ['desktop', 'phone'] as const)
  test(`words typed into a line styled in capitals are saved as typed, on ${size}`, async ({
    page,
    pageErrors,
  }) => {
    if (size === 'phone') await page.setViewportSize({ width: 390, height: 844 });
    await startSite(page, { template: 'bakery' });
    const eyebrow = page
      .locator('[data-site-canvas] [data-site-frame] .ls-text.ls-t-eyebrow')
      .first();
    await expect(eyebrow).toBeVisible();
    const nodeId = (await eyebrow.getAttribute('data-node'))!;
    const line = page.locator(`[data-site-canvas] [data-site-frame] [data-node="${nodeId}"]`);
    await expect(line).toHaveCSS('text-transform', 'uppercase');
    await expect.poll(() => savedWords(page, nodeId)).toBeTruthy();
    const first = (await savedWords(page, nodeId))!;
    expect(first).not.toBe(first.toUpperCase());

    // Left without typing, and Escape after typing: the words as they were, in their own capitals.
    await typeInto(page, line);
    await leave(line);
    expect(await line.textContent()).toBe(first);
    await typeInto(page, line);
    await page.keyboard.type('nope');
    await page.keyboard.press('Escape');
    await expect(line).not.toHaveAttribute('contenteditable', /.*/);
    expect(await line.textContent()).toBe(first);

    // Typed, with a line break and a blank line: shown in capitals as it is typed, saved as it was typed.
    await typeInto(page, line);
    await page.keyboard.type('r1 away');
    await page.keyboard.press('Shift+Enter');
    await page.keyboard.type('Straße 9');
    await page.keyboard.press('Shift+Enter');
    await page.keyboard.press('Shift+Enter');
    await page.keyboard.type('open late');
    expect(await line.innerText()).toContain('R1 AWAY');
    await leave(line);
    const typed = 'r1 away\nStraße 9\n\nopen late';
    await expect.poll(() => savedWords(page, nodeId), { timeout: 15_000 }).toBe(typed);
    expect(await line.textContent()).toBe(typed);
    await expect(line).toHaveCSS('text-transform', 'uppercase');
    expect(await line.innerText()).toContain('R1 AWAY');

    // One undo step takes the words back: the two edits that changed nothing left no step of their own.
    await page.keyboard.press('ControlOrMeta+Z');
    await expect.poll(() => savedWords(page, nodeId), { timeout: 15_000 }).toBe(first);
    expectNoPageErrors(pageErrors);
  });
