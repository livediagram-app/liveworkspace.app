import type { Browser, Locator, Page } from '@playwright/test';
import { insertSection, type Site, type SiteNode } from '@livesites/design/site';
import { blankSite, buildSection } from '@livesites/templates/site';
import {
  adoptGuest,
  canvasFrame,
  expect,
  mintGuest,
  seedSite,
  siteHeaders,
  test,
} from './fixtures';
import type { StoredTab } from './stored';

// Two people on one page, one of them typing (docs/specs/004-interface-design/site-editor.md "Typing goes on while
// others change the page"). In real browsers because the cursor, the selection and where a key goes are the browser's:
// jsdom has none of them.

const apiBase = process.env.NEXT_PUBLIC_API_BASE ?? '/api';
const DESKTOP = { width: 1440, height: 860 };
const PHONE = { width: 390, height: 844 };

const nodesOf = (n: SiteNode): SiteNode[] => [n, ...(n.children ?? []).flatMap(nodesOf)];

async function openAs(
  browser: Browser,
  baseURL: string,
  url: string,
  owner: string | null,
  viewport: { width: number; height: number },
): Promise<Page> {
  const ctx = await browser.newContext({ baseURL, viewport });
  if (owner) {
    await adoptGuest(ctx, owner);
    await ctx.addInitScript(() => localStorage.setItem('livesites:v2:name-confirmed', '1'));
  }
  const page = await ctx.newPage();
  await page.goto(url);
  return page;
}

/** A page of two sections with both people on it: `typist`, and `other` by the share link. */
async function twoPeople(
  page: Page,
  browser: Browser,
  baseURL: string,
  size: { width: number; height: number },
) {
  const hero = buildSection('hero.centred');
  const features = buildSection('features.grid');
  const blank = blankSite('Room');
  const home = blank.pages[0]!.id;
  const bare: Site = { ...blank, sections: blank.sections.filter((s) => s.pageId !== home) };
  const site = insertSection(insertSection(bare, home, hero), home, features);
  const owner = await mintGuest(page.request);
  const id = crypto.randomUUID();
  const tabId = crypto.randomUUID();
  const seeded = await seedSite(page.request, owner, {
    id,
    name: 'Room',
    tabs: [{ id: tabId, name: 'Board', elements: [], site }],
  });
  expect(seeded.ok()).toBe(true);
  const headers = await siteHeaders(page.request, owner, id, { Origin: new URL(baseURL).origin });
  const share = await page.request.post(`${apiBase}/sites/${id}/share`, {
    headers,
    data: { role: 'edit' },
  });
  const code = ((await share.json()) as { link: { code: string } }).link.code;

  const typist = await openAs(browser, baseURL, `/site/${id}`, owner, size);
  await canvasFrame(typist).waitFor();
  const other = await openAs(browser, baseURL, `/site/shared?s=${code}`, null, DESKTOP);
  await other.getByRole('button', { name: 'Keep It' }).click();
  await canvasFrame(other).waitFor();
  // Both are in the room: each sees two people online.
  await expect
    .poll(() => other.locator('[role="img"][aria-label$="(Online)"]').count())
    .toBeGreaterThanOrEqual(2);

  // The heading: the page's one h1, which becomes an h2 when its section is no longer the first.
  const texts = nodesOf(hero.root).filter((n) => n.type === 'text');
  const words = texts.find((n) => /^(display|h\d)$/.test(n.props.textStyle ?? ''))!;
  const beside = texts.find((n) => n !== words)!;
  const saved = async () => {
    const res = await page.request.get(`${apiBase}/sites/${id}/tabs/${tabId}`, { headers });
    return (((await res.json()) as StoredTab).tab?.site as Site | undefined) ?? null;
  };
  const savedWords = async (nodeId: string) =>
    (await saved())?.sections.flatMap((s) => nodesOf(s.root)).find((n) => n.id === nodeId)?.props
      .text;
  return {
    typist,
    other,
    hero,
    features,
    words: words.id,
    beside: beside.id,
    saved,
    savedWords,
  };
}

const node = (page: Page, id: string): Locator =>
  page.locator(`[data-site-canvas] [data-site-frame] [data-node="${id}"]`);
const section = (page: Page, id: string): Locator =>
  page.locator(`[data-site-canvas] [data-site-frame] [data-section="${id}"]`);

async function open(page: Page, id: string): Promise<void> {
  await node(page, id).dblclick();
  await expect(node(page, id)).toHaveAttribute('contenteditable', 'plaintext-only');
  await page.keyboard.press('ControlOrMeta+A');
}

/** Scrolls the canvas until the node is well inside the window: the canvas pans, so Playwright can't scroll it. */
async function reach(page: Page, id: string): Promise<void> {
  await expect(async () => {
    const box = (await node(page, id).boundingBox())!;
    const off = Math.round(box.y - 350);
    if (Math.abs(off) < 150) return;
    await page.mouse.move(700, 400);
    await page.mouse.wheel(0, off);
    throw new Error('not in view yet');
  }).toPass();
}

async function rewrite(page: Page, id: string, text: string): Promise<void> {
  await open(page, id);
  await page.keyboard.type(text);
  await node(page, id).evaluate((el: HTMLElement) => el.blur());
}

/** Selects a section by its own space, so the section's keys act on it. */
async function pick(page: Page, id: string): Promise<void> {
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  const box = (await section(page, id).boundingBox())!;
  await page.mouse.click(box.x + 8, box.y + box.height / 2);
}

/** The words the cursor is in, and what is selected of them. */
const caret = (page: Page) =>
  page.evaluate(() => {
    const root = document.querySelector('[data-site-canvas] [data-site-frame]')!.shadowRoot!;
    const at = root.activeElement;
    const sel = (root as unknown as { getSelection(): Selection }).getSelection();
    return {
      node: at?.getAttribute('data-node') ?? null,
      picked: sel.toString(),
      from: sel.anchorOffset,
    };
  });

for (const [name, size] of [
  ['desktop', DESKTOP],
  ['phone', PHONE],
] as const) {
  test(`typing goes on while someone else changes the same section, on ${name}`, async ({
    page,
    browser,
    baseURL,
  }) => {
    test.setTimeout(90_000);
    const t = await twoPeople(page, browser, baseURL!, size);
    const { typist, other, hero, words, beside } = t;
    await open(typist, words);
    await typist.keyboard.type('Hello wor');

    // Another part of the same section.
    await rewrite(other, beside, 'Rewritten beside');
    await expect(node(typist, beside)).toHaveText('Rewritten beside');
    expect(await caret(typist)).toMatchObject({ node: words, from: 9 });
    await typist.keyboard.type('ld');
    await expect(node(typist, words)).toHaveText('Hello world');

    // Its place on the page, with some of the words selected.
    await typist.keyboard.press('Shift+ArrowLeft');
    await typist.keyboard.press('Shift+ArrowLeft');
    await pick(other, hero.id);
    await other.keyboard.press('Alt+ArrowDown');
    await expect
      .poll(() =>
        section(typist, hero.id).evaluate(
          (el) => el.previousElementSibling?.getAttribute('data-section') ?? null,
        ),
      )
      .toBe(t.features.id);
    expect(await caret(typist)).toMatchObject({ node: words, picked: 'ld' });
    await typist.keyboard.type('LD');

    // The site's whole look: a shuffled one moves sections to other layouts too, this one included.
    const look = () =>
      typist.evaluate(() =>
        document
          .querySelector('[data-site-canvas] [data-site-frame]')!
          .shadowRoot!.querySelector('.ls-site')!
          .getAttribute('style'),
      );
    const was = await look();
    await other.keyboard.press('Shift+S');
    await other.locator('[data-style-preset]').nth(2).click();
    await expect.poll(look).not.toBe(was);
    await typist.keyboard.type('!');
    // Another layout builds its parts anew, so the heading may be another node now.
    const at = await caret(typist);
    expect(at).toMatchObject({ node: expect.any(String), from: 12 });
    const now = at.node!;

    // The same words: the typist's stand, it is said, and one Undo brings the other's back, and nothing else.
    await other.keyboard.press('Escape');
    await expect(other.locator('[data-site-style]')).toHaveCount(0);
    await reach(other, now);
    await rewrite(other, now, 'Theirs');
    await expect.poll(() => t.savedWords(now)).toBe('Theirs');
    await typist.waitForTimeout(500);
    await expect(node(typist, now)).toHaveText('Hello worLD!');
    await node(typist, now).evaluate((el: HTMLElement) => el.blur());
    await expect(typist.getByText('Someone else changed these words too.')).toBeVisible();
    await expect.poll(() => t.savedWords(now), { timeout: 15_000 }).toBe('Hello worLD!');
    await typist.keyboard.press('ControlOrMeta+Z');
    await expect.poll(() => t.savedWords(now), { timeout: 15_000 }).toBe('Theirs');
    const all = (await t.saved())!.sections.flatMap((s) => nodesOf(s.root));
    expect(all.some((n) => n.props.text === 'Rewritten beside')).toBe(true);

    await typist.context().close();
    await other.context().close();
  });

  test(`when someone deletes what is being typed, the next keys do nothing, on ${name}`, async ({
    page,
    browser,
    baseURL,
  }) => {
    test.setTimeout(90_000);
    const t = await twoPeople(page, browser, baseURL!, size);
    const { typist, other, hero, features, words } = t;
    await open(typist, words);
    await typist.keyboard.type('Going');
    await pick(other, hero.id);
    await other.keyboard.press('Delete');
    await expect(section(typist, hero.id)).toHaveCount(0);
    const look = () =>
      typist.evaluate(() => {
        const host = document.querySelector<HTMLElement>('[data-site-canvas] [data-site-frame]')!;
        return `${host.dataset.siteFrame} ${host.shadowRoot!.querySelector('.ls-site')!.getAttribute('style')}`;
      });
    const was = await look();
    // Keys that are shortcuts to the editor: Delete, Shuffle, a breakpoint, comment mode, Undo.
    for (const key of [
      'Backspace',
      'Delete',
      'Shift+S',
      '1',
      '2',
      '3',
      'c',
      'z',
      'ControlOrMeta+Z',
    ])
      await typist.keyboard.press(key);
    await typist.waitForTimeout(800);
    await expect(section(typist, features.id)).toHaveCount(1);
    await expect(section(typist, hero.id)).toHaveCount(0);
    expect(await look()).toBe(was);
    await expect(typist.locator('[data-site-style]')).toHaveCount(0);
    await expect(
      typist.getByText('Someone else has changed this since, so their change stays.'),
    ).toBeVisible();
    // A press takes the keys back.
    await pick(typist, features.id);
    await typist.keyboard.press('Delete');
    await expect(section(typist, features.id)).toHaveCount(0);

    await typist.context().close();
    await other.context().close();
  });

  test(`a word an input method is composing is not broken off, on ${name}`, async ({
    page,
    browser,
    baseURL,
  }) => {
    test.setTimeout(90_000);
    const { typist, other, words, beside, savedWords } = await twoPeople(
      page,
      browser,
      baseURL!,
      size,
    );
    await open(typist, words);
    const ime = await typist.context().newCDPSession(typist);
    const compose = (text: string) =>
      ime.send('Input.imeSetComposition', {
        text,
        selectionStart: text.length,
        selectionEnd: text.length,
      });
    await compose('に');
    await compose('にほ');
    const was = await node(typist, beside).textContent();
    await rewrite(other, beside, 'Rewritten beside');
    await expect.poll(() => savedWords(beside)).toBe('Rewritten beside');
    await typist.waitForTimeout(500);
    expect(await node(typist, beside).textContent()).toBe(was);
    await compose('にほん');
    await expect(node(typist, words)).toHaveText('にほん');
    await ime.send('Input.insertText', { text: '日本' });
    await expect(node(typist, beside)).toHaveText('Rewritten beside');
    await typist.keyboard.type('!');
    await expect(node(typist, words)).toHaveText('日本!');
    expect(await caret(typist)).toMatchObject({ node: words, from: 3 });

    await typist.context().close();
    await other.context().close();
  });
}
