import { expect, expectNoPageErrors, test } from './fixtures';

// A new Blank Article opens with the caret in its title, and typing writes there (docs/specs/007-editor/
// article-pages.md "An empty article opens with the caret in its title" and "Letters always write", Work Tracker
// 1651). Typing "Launch plan" once switched to the hand tool on "h", opened Search Elements on "s" and dropped the
// rest of the words into its search box: nothing reached the article.
test('a sentence typed into a new Blank Article all lands in its title', async ({
  page,
  pageErrors,
}) => {
  await page.goto('/new?template=blank-article');
  const title = page.locator('.ProseMirror .article-title');
  await title.waitFor({ timeout: 30_000 });
  // No click first: the caret is already in the title.
  await expect(page.locator('.ProseMirror')).toBeFocused();
  await page.keyboard.type('Launch plan');
  await expect(title).toHaveText('Launch plan');
  await expect(page.getByRole('textbox', { name: 'Search elements' })).toHaveCount(0);
  expectNoPageErrors(pageErrors);
});

test('with the caret gone, letters still write rather than switching tools', async ({
  page,
  pageErrors,
}) => {
  await page.goto('/new?template=blank-article');
  const title = page.locator('.ProseMirror .article-title');
  await title.waitFor({ timeout: 30_000 });
  await expect(page.locator('.ProseMirror')).toBeFocused();
  // Escape leaves the writing; the next letters still go into it, never to H (hand) or S (Search Elements).
  await page.keyboard.press('Escape');
  await page.keyboard.type('Hs');
  await expect(title).toHaveText('Hs');
  await expect(page.getByRole('textbox', { name: 'Search elements' })).toHaveCount(0);
  expectNoPageErrors(pageErrors);
});
