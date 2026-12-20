import { expect, test } from '../fixtures';
import { arrange, open, WEBBER } from './agent-session';
import { freshUserId, installSession } from './session';

// An agent's site changes end to end (docs/specs/024-agents/site-for-agents.md "change_site", agent-changesets.md):
// a person has their own, unshared site open; their agent adds a page with an API token. It arrives live in the
// person's Pages sidebar, and the person's own next edit and its autosave keep it.

test.use({ colorScheme: 'dark', viewport: { width: 1440, height: 860 } });

type StoredSite = { tab: { site: { pages: { title: string }[]; sections: unknown[] } } };

test("an agent's site change reaches the open editor live, and the person's next save keeps it", async ({
  page,
  baseURL,
  pageErrors,
}) => {
  test.setTimeout(90_000);
  const userId = freshUserId('webber');
  await installSession(page, { ...WEBBER, id: userId });
  const s = await arrange(page, baseURL!, userId, { site: true });
  await open(page, s, { site: true });
  const map = page.getByRole('list', { name: 'Site Map' });
  await expect(map.locator('[data-site-map-row]')).toHaveCount(1);

  // The agent adds a page; the person sees it arrive in the site map without a reload.
  const added = await page.request.post(`/api/designs/${s.id}/tabs/${s.tabId}/site`, {
    headers: { Authorization: `Bearer ${s.token}`, 'X-Livesite-Client': 'cli' },
    data: { changes: [{ op: 'add_page', title: 'Payments' }] },
  });
  expect(added.status()).toBe(200);
  await expect(map.getByRole('button', { name: /^Payments, \/payments/ })).toBeVisible();

  // The person adds a section: their autosave writes the site with the agent's page still in it.
  await page.getByTestId('site-add-section').click();
  await page
    .getByRole('region', { name: 'Section Library' })
    .getByRole('button', { name: /^Insert / })
    .first()
    .click();
  const stored = async () => {
    const res = await page.request.get(`/api/designs/${s.id}/tabs/${s.tabId}`, {
      headers: { Authorization: `Bearer ${s.token}` },
    });
    return ((await res.json()) as StoredSite).tab.site;
  };
  await expect.poll(async () => (await stored()).sections.length, { timeout: 10_000 }).toBe(3);
  expect((await stored()).pages.map((p) => p.title)).toContain('Payments');
  expect(pageErrors).toEqual([]);
});
