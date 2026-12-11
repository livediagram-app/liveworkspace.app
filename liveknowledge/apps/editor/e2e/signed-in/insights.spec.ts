import type { Locator, Page } from '@playwright/test';
import { expect, expectNoPageErrors, test } from '../fixtures';
import { nameOpenPage, openPageId, paragraphs, writeLines } from '../knowledgebase';
import {
  asPerson,
  openInsightsTopic,
  openView,
  savedWith,
  signedInKnowledgebase,
} from './knowledge-session';

// Insights (docs/specs/030-knowledgebase/insights.md; blueprints/insights-ui.md): what agents know of
// the knowledgebase. Its sections with nothing in them, an agent's read arriving as its card, and an edit suggested
// through the api, accepted into the page.

test.use({ viewport: { width: 1440, height: 860 } });

// Needs Attention's page holds a container a kind (insights.md "A topic's page", Work Tracker 1703); a figure tile goes
// to its container and focuses it. Scoped to the topic's region: the page rail's own Suggested Edits may be mounted too.
const kind = (page: Page, name: string): Locator =>
  page
    .getByRole('region', { name: 'Insights, Needs Attention', exact: true })
    .getByRole('region', { name, exact: true });
async function goToKind(page: Page, tile: string, name: string): Promise<void> {
  await page
    .getByRole('group', { name: 'Needs Attention at a glance' })
    .getByRole('button', { name: new RegExp(`^${tile}:`) })
    .click();
  await expect(kind(page, name)).toBeFocused();
}

test('every section shows on its topic page, each with its empty state', async ({
  page,
  pageErrors,
}) => {
  await signedInKnowledgebase(page);
  await openInsightsTopic(page, 'Connected Agents');
  await expect(page.getByRole('region', { name: 'Agents', exact: true })).toContainText(
    'No Agents Yet',
  );
  await expect(page.getByRole('region', { name: 'Always in Context', exact: true })).toContainText(
    'No Pages in Context Yet',
  );
  await expect(page.getByRole('region', { name: 'What an Agent Sees', exact: true })).toBeVisible();

  await openInsightsTopic(page, 'Needs Attention');
  // Each kind is its own container, folded to one line while none waits.
  for (const name of [
    'Pages That Disagree',
    'Waiting for Approval',
    'Suggested Edits',
    'Open Comments',
    'Open Questions',
  ])
    await expect(kind(page, name)).toContainText('None');
  await goToKind(page, 'Pages That Disagree', 'Pages That Disagree');
  await expect(page).toHaveURL(/show=conflicts/);

  await openInsightsTopic(page, 'Page Health');
  await expect(
    page.getByRole('region', { name: 'Knowledge Health', exact: true }).getByRole('img'),
  ).toHaveAccessibleName('Of 1 page: 0 verified, 0 review due, 1 never verified.');
  expectNoPageErrors(pageErrors);
});

test("an agent's read of a page shows as its card under Connected Agents", async ({ page }) => {
  const { who, id } = await signedInKnowledgebase(page);
  const saved = savedWith(page, 'blue lever');
  await nameOpenPage(page, 'Runbook');
  await writeLines(page, 'Restart the queue worker with the blue lever.');
  await saved;
  const tab = openPageId(page);

  // The agent's API token, made on liveworkspace.app: the stack's accounts stand-in keeps it.
  const minted = await page.request.post('/e2e/accounts/__seed/token', {
    data: { userId: who.id, email: who.email, name: 'agent' },
  });
  expect(minted.ok()).toBe(true);
  const { secret } = (await minted.json()) as { secret: string };
  const read = await page.request.get(`/api/documents/${id}/pages/${tab}`, {
    headers: { Authorization: `Bearer ${secret}`, 'X-Liveknowledge-Agent': 'Coding Agent' },
  });
  expect(read.status()).toBe(200);
  expect(await read.text()).toContain('blue lever');

  await openInsightsTopic(page, 'Connected Agents');
  const agents = page.getByRole('region', { name: 'Agents', exact: true });
  await expect(agents.locator('[data-agent="Coding Agent"]')).toBeVisible();
  await expect(agents.locator('[data-agent="Coding Agent"]')).toContainText('Runbook');
  await expect(agents).not.toContainText('No Agents Yet');
});

test('an edit suggested through the api waits for an Editor, and Accept changes the page', async ({
  page,
  pageErrors,
}) => {
  const { who, id } = await signedInKnowledgebase(page);
  const saved = savedWith(page, 'blue lever');
  await nameOpenPage(page, 'Runbook');
  await writeLines(page, 'Restart the queue worker with the blue lever.');
  await saved;
  const tab = openPageId(page);

  const suggested = await page.request.post(`/api/documents/${id}/pages/${tab}/suggestions`, {
    headers: await asPerson(page, who, id),
    data: {
      reason: 'The lever was repainted in March.',
      before: 'Restart the queue worker with the blue lever.',
      after: 'Restart the queue worker with the green lever.',
    },
  });
  expect(suggested.status(), await suggested.text()).toBeLessThan(300);

  await openInsightsTopic(page, 'Needs Attention');
  await goToKind(page, 'Suggested Edits', 'Suggested Edits');
  const suggestions = kind(page, 'Suggested Edits');
  const card = suggestions.locator('[data-suggestion]');
  await expect(card).toHaveCount(1);
  await expect(card).toContainText('Runbook');
  await expect(card).toContainText('The lever was repainted in March.');
  const change = card.getByRole('group', { name: 'The change' });
  await expect(change).toContainText('blue lever');
  await expect(change).toContainText('green lever');
  // Nothing has changed yet.
  await card.getByRole('button', { name: 'Accept', exact: true }).click();
  await expect(card).toHaveCount(0);
  await expect(suggestions).toContainText('None');

  await openView(page, 'Pages');
  await expect(paragraphs(page).filter({ hasText: 'green lever' })).toBeVisible();
  await expect(paragraphs(page).filter({ hasText: 'blue lever' })).toHaveCount(0);
  expectNoPageErrors(pageErrors);
});
