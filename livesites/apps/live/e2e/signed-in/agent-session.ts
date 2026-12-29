import type { Page } from '@playwright/test';
import { blankSite } from '@livesites/templates/site';
import { expect, putStartSiteAway } from '../fixtures';
import type { StubUser } from './session';

// What the agent specs share (docs/specs/024-agents/): Webber, signed in, with his own unshared design holding one
// square, his participant row, and an API token for his agent; and opening that design until its room greets the
// editor.

export const CANVAS = '[data-canvas-a11y-root]';
export const WEBBER: StubUser = {
  firstName: 'Webber',
  lastName: 'Takken',
  email: 'webber@example.com',
};

export type Setup = { id: string; tabId: string; token: string; session: Record<string, string> };

// Webber's personal design with one square (or, with `site`, a Blank Site and nothing else), his participant row,
// and an API token for his agent.
export async function arrange(
  page: Page,
  baseURL: string,
  userId: string,
  { site = false }: { site?: boolean } = {},
): Promise<Setup> {
  const jwt = await (await page.request.get(`/e2e/token?sub=${userId}`)).text();
  const session = { Authorization: `Bearer ${jwt}`, Origin: new URL(baseURL).origin };
  await page.request.put(`/api/participants/${userId}`, {
    headers: session,
    data: { name: 'Webber Takken', color: '#f59e0b' },
  });
  const id = crypto.randomUUID();
  const tabId = crypto.randomUUID();
  const created = await page.request.post('/api/designs', {
    headers: session,
    data: {
      id,
      name: 'Payments',
      tabs: [
        {
          id: tabId,
          name: 'Board',
          ...(site
            ? { elements: [], site: blankSite('Payments') }
            : {
                elements: [
                  {
                    id: 'api',
                    type: 'shape',
                    shape: 'square',
                    x: 200,
                    y: 200,
                    width: 180,
                    height: 80,
                    label: 'API',
                  },
                ],
              }),
        },
      ],
    },
  });
  expect(created.ok()).toBe(true);
  // The agent's API token, made on liveworkspace.app: the stack's accounts stand-in keeps it
  // (scripts/e2e-stack.mjs, packages/auth-client e2e-token-stand-in.ts).
  const minted = await page.request.post('/e2e/accounts/__seed/token', {
    data: { userId, email: WEBBER.email, name: 'agent' },
  });
  expect(minted.ok()).toBe(true);
  const { secret: token } = (await minted.json()) as { secret: string };
  return { id, tabId, token, session };
}

export async function agentSubmits(page: Page, s: Setup, body: unknown) {
  return page.request.post(`/api/designs/${s.id}/tabs/${s.tabId}/changesets`, {
    headers: { Authorization: `Bearer ${s.token}`, 'X-Livesites-Client': 'cli' },
    data: body,
  });
}

export async function storedIds(page: Page, s: Setup): Promise<string[]> {
  const res = await page.request.get(`/api/designs/${s.id}/tabs/${s.tabId}`, {
    headers: { Authorization: `Bearer ${s.token}` },
  });
  const { tab } = (await res.json()) as { tab: { elements: { id: string }[] } };
  return tab.elements.map((e) => e.id);
}

// Opens the design and waits for its room to greet the editor: from then on a changeset is relayed
// live (one that lands before is caught up by the join check, without a toast).
export async function open(page: Page, s: Setup, { site = false }: { site?: boolean } = {}) {
  await page.addInitScript(() => {
    localStorage.setItem('livesites:v2:name-confirmed', '1');
    localStorage.setItem('livesites:user-preferences:v1', JSON.stringify({ pagesTourSeen: true }));
  });
  // Listen on the socket from the moment it opens: the room's first presence frame can arrive before a listener
  // added after the socket event would be attached.
  const presence = new Promise<void>((resolve) => {
    page.on('websocket', (ws) => {
      if (!ws.url().includes(`/designs/${s.id}/ws`)) return;
      ws.on('framereceived', (f) => {
        if (String(f.payload).includes('"kind":"presence"')) resolve();
      });
    });
  });
  await page.goto(`/design/${s.id}`);
  await presence;
  await page.locator(CANVAS).waitFor();
  if (site) {
    await page.locator('[data-site-page] [data-site-frame]').first().waitFor();
    return;
  }
  // The seeded tab has elements and no site, so Start a Site offers itself first: put away.
  await putStartSiteAway(page);
  // The square on the canvas: the Pages list draws each page's content too, so the bare text is there twice.
  await expect(page.getByRole('img', { name: 'Square "API"' })).toBeVisible();
}
