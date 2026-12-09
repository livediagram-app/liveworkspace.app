import type { Page } from '@playwright/test';
import { defaultCatalogue, presetSetup } from '@liveplanner/items';
import { adoptGuest, dismissQuickTour, expect, mintGuest, seedPlan, test } from './fixtures';

// Adding several cards in a row (docs/specs/026-plan/plan-board.md "Add a card", Work Tracker 1642) end to end: Add
// Card opens a title box with the caret in it, every title typed and Entered becomes a card, and Escape on an empty box
// leaves no blank "New task" behind.

const CANVAS = '[data-canvas-a11y-root]';

async function open(page: Page, owner: string, id: string): Promise<void> {
  await adoptGuest(page, owner);
  await page.addInitScript(() => {
    localStorage.setItem('liveplanner:v2:name-confirmed', '1');
    localStorage.setItem(
      'liveplanner:user-preferences:v1',
      JSON.stringify({ planTourSeen: true, planTourTracks: ['boards', 'sheets'] }),
    );
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`/project/${id}`);
  await page.locator(CANVAS).waitFor();
  await dismissQuickTour(page);
}

test('five titles typed with Enter make five cards, and an empty box makes none', async ({
  page,
}) => {
  const owner = await mintGuest(page.request);
  const id = crypto.randomUUID();
  const seeded = await seedPlan(page.request, owner, {
    id,
    name: 'Card entry',
    itemTypes: defaultCatalogue(),
    tabs: [
      {
        id: crypto.randomUUID(),
        name: 'Board',
        kind: 'board',
        elements: [
          {
            id: 'board',
            type: 'shape',
            shape: 'plan-board',
            x: 100,
            y: 100,
            width: 1100,
            height: 560,
            planBoard: presetSetup('kanban'),
          },
        ],
      },
    ],
  });
  expect(seeded.ok()).toBe(true);
  await open(page, owner, id);

  const board = page.locator('[data-plan-board]').first();
  const cards = board.locator('[data-plan-card]');
  await expect(cards).toHaveCount(0);
  await board
    .getByRole('button', { name: /add (your first )?card/i })
    .first()
    .click();
  // Typed at once: no menu stands between the press and the title.
  const titles = ['One', 'Two', 'Three', 'Four', 'Five'];
  for (const title of titles) {
    await page.keyboard.type(title);
    await page.keyboard.press('Enter');
  }
  await expect(cards).toHaveCount(5);
  for (const title of titles) await expect(cards.filter({ hasText: title })).toHaveCount(1);
  // Nothing opened, and the box is still there, empty, for the next.
  await expect(page.getByRole('dialog')).toHaveCount(0);
  const box = page.getByRole('textbox', { name: /^Card title in / });
  await expect(box).toBeFocused();
  await expect(box).toHaveValue('');

  // An empty box ends with Escape and leaves no blank card.
  await page.keyboard.press('Escape');
  await expect(box).toHaveCount(0);
  await expect(cards).toHaveCount(5);
  await expect(cards.filter({ hasText: 'New task' })).toHaveCount(0);
});
