import type { Page } from '@playwright/test';
import { defaultCatalogue, presetSetup } from '@liveplanner/items';
import { expect, test } from './fixtures';

// A sign-in that lapses under an open plan (docs/specs/007-editor/offline-changes.md "When the sign-in lapses"), end
// to end through the app's own session code: only the answer of POST /api/auth/token is stood in for. Cards made
// meanwhile stay on the board, a banner says nothing is saving, and all of them are saved once the session is back.

const USER = { id: 'user_lapse', email: 'lapse@example.com', name: 'Ida Maker' };

// The page's session, as the api would answer it. It expires at once, so every save asks again.
async function session(page: Page) {
  const token = await (
    await page.request.get(`/e2e/token?sub=${USER.id}&email=${encodeURIComponent(USER.email)}`)
  ).text();
  const state = { signedIn: true };
  await page.route('**/api/auth/token', (route) =>
    route.fulfill(
      state.signedIn
        ? {
            json: { signedIn: true, accessToken: token, expiresAt: Date.now() + 1_000, user: USER },
          }
        : { status: 401, json: { signedIn: false } },
    ),
  );
  return { state, headers: { Authorization: `Bearer ${token}` } };
}

test('cards made while signed out stay, say so, and save once signed in again', async ({
  page,
  baseURL,
}) => {
  const { state, headers } = await session(page);
  await page.context().addCookies([{ name: 'lp_signed_in', value: '1', url: baseURL! }]);
  const id = crypto.randomUUID();
  const made = await page.request.post('/api/projects', {
    headers,
    data: {
      id,
      name: 'Lapse',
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
    },
  });
  expect(made.ok(), `create: ${made.status()} ${await made.text()}`).toBe(true);
  await page.addInitScript(() => {
    localStorage.setItem('liveplanner:v2:name-confirmed', '1');
    localStorage.setItem(
      'liveplanner:user-preferences:v1',
      JSON.stringify({ planTourSeen: true, planTourTracks: ['boards', 'sheets'] }),
    );
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`/project/${id}`);
  const board = page.locator('[data-plan-board]').first();
  const cards = board.locator('[data-plan-card]');
  const banner = page.getByRole('status').filter({ hasText: /signed out, so nothing is saving/ });
  const add = async (...titles: string[]) => {
    await board
      .getByRole('button', { name: /add (your first )?card/i })
      .first()
      .click();
    for (const title of titles) {
      await page.keyboard.type(title);
      await page.keyboard.press('Enter');
    }
    await page.keyboard.press('Escape');
  };
  const stored = async () => {
    const res = await page.request.get(`/api/projects/${id}/items`, { headers });
    const body = (await res.json()) as { items: { fields: { title: string } }[] };
    return body.items.map((i) => i.fields.title).sort();
  };

  await add('Before');
  await expect.poll(stored).toEqual(['Before']);
  await expect(banner).toHaveCount(0);

  state.signedIn = false;
  await add('One', 'Two');
  await expect(cards).toHaveCount(3);
  await expect(banner).toBeVisible();
  await expect(page.getByRole('link', { name: /Sign In Again/ })).toHaveAttribute(
    'target',
    '_blank',
  );
  expect(await stored()).toEqual(['Before']);

  // Signed in again from another tab: coming back to this one is enough, with no reload and no further edit.
  state.signedIn = true;
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect.poll(stored, { timeout: 30_000 }).toEqual(['Before', 'One', 'Two']);
  await expect(banner).toHaveCount(0);
  await expect(cards).toHaveCount(3);
});
