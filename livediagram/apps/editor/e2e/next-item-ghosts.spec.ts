// docs/specs/008-canvas/next-item-ghosts.md: a selected item shows its next items where they would land; one tap adds
// the real one, connected and ready to name, as one undo step; and the fade is one animation, gone with reduced motion.
import { expect, expectNoPageErrors, seedTab, startBlankDocument, test } from './fixtures';

const step = {
  id: 'ask',
  type: 'shape',
  shape: 'diamond',
  x: 200,
  y: 160,
  width: 200,
  height: 120,
  label: 'Paid?',
  flowchartId: 'ask',
};
const stack = {
  id: 'stack',
  type: 'shape',
  shape: 'layer-stack',
  x: 760,
  y: 160,
  width: 280,
  height: 200,
  conceptRows: [{ label: 'App' }, { label: 'API' }, { label: 'Storage' }],
};

test('a tapped ghost becomes the real item, in one undo step', async ({ page, pageErrors }) => {
  test.setTimeout(90_000);
  await startBlankDocument(page);
  await seedTab(page, [step, stack]);
  const box = (id: string) => page.locator(`[data-element-id="${id}"]`).first();
  const ghosts = page.locator('[data-next-ghost]');
  await expect(ghosts).toHaveCount(0);
  // Every element drawn: a step added is two more, itself and its connector.
  const ids = () =>
    page
      .locator('[data-element-id]')
      .evaluateAll((els) =>
        [...new Set(els.map((el) => (el as HTMLElement).dataset.elementId!))].sort(),
      );

  // A Decision: its two branches, faded in by the one animation.
  await box('ask').click();
  const no = page.getByRole('button', { name: 'Add No: Process' });
  await expect(page.getByRole('button', { name: 'Add Yes: Process' })).toBeVisible();
  expect(await no.evaluate((el) => getComputedStyle(el).animationName)).toBe('ghost-in');
  await no.click();
  // The new step is selected and offers its own next steps; the Decision's ghosts are gone.
  await expect(page.getByRole('button', { name: 'Add Decision' })).toBeVisible();
  await expect(no).toHaveCount(0);
  await expect.poll(ids).toHaveLength(4);
  await page.keyboard.press('ControlOrMeta+z');
  await expect.poll(ids).toEqual(['ask', 'stack']);

  // A layer stack: the layer lands on its ghost, its name open to type over, and one undo takes it back.
  await page.keyboard.press('Escape');
  await box('stack').click({ position: { x: 8, y: 8 } });
  const layer = page.locator('[data-next-ghost][aria-label="Add Layer"]');
  const ghost = (await layer.boundingBox())!;
  await layer.click();
  const name = page.getByRole('textbox', { name: 'Layer 4', exact: true });
  await expect(name).toBeFocused();
  const row = (await name.boundingBox())!;
  expect(row.y).toBeGreaterThan(ghost.y - 2);
  expect(row.y + row.height).toBeLessThan(ghost.y + ghost.height + 2);
  await page.keyboard.press('Escape');
  await page.keyboard.press('ControlOrMeta+z');
  await expect(name).toHaveCount(0);

  // Nothing selected, no ghost.
  await page.keyboard.press('Escape');
  await expect(ghosts).toHaveCount(0);
  expectNoPageErrors(pageErrors);
});

test('with reduced motion a ghost is there at once', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await startBlankDocument(page);
  await seedTab(page, [step]);
  await page.locator('[data-element-id="ask"]').first().click();
  const yes = page.getByRole('button', { name: 'Add Yes: Process' });
  await expect(yes).toBeVisible();
  expect(await yes.evaluate((el) => getComputedStyle(el).animationName)).toBe('none');
});
