import type { Page } from '@playwright/test';
import { newSectionThreadHost } from '@livesites/design/site';
import { blankSite } from '@livesites/templates/site';
import { expect } from '../fixtures';
import type { StubUser } from './session';

// What the agent specs share (docs/specs/024-agents/): Webber, signed in, with his own unshared Blank Site, his
// participant row, and an API token for his agent; and opening that site until its room greets the editor.

export const CANVAS = '[data-canvas-a11y-root]';
export const WEBBER: StubUser = {
  firstName: 'Webber',
  lastName: 'Takken',
  email: 'webber@example.com',
};

export type Setup = {
  id: string;
  tabId: string;
  hostId: string;
  token: string;
  session: Record<string, string>;
};

// Webber's personal Blank Site, its header ready to hold comments (`hostId`, docs/specs/030-site/section-comments.md),
// his participant row, and an API token for his agent.
export async function arrange(page: Page, baseURL: string, userId: string): Promise<Setup> {
  const jwt = await (await page.request.get(`/e2e/token?sub=${userId}`)).text();
  const session = { Authorization: `Bearer ${jwt}`, Origin: new URL(baseURL).origin };
  await page.request.put(`/api/participants/${userId}`, {
    headers: session,
    data: { name: 'Webber Takken', color: '#f59e0b' },
  });
  const id = crypto.randomUUID();
  const tabId = crypto.randomUUID();
  const site = blankSite('Payments');
  const header = newSectionThreadHost(site, site.sections[0]!.id, () => 'Header');
  expect(header).not.toBeNull();
  const created = await page.request.post('/api/sites', {
    headers: session,
    data: {
      id,
      name: 'Payments',
      tabs: [
        {
          id: tabId,
          name: 'Board',
          elements: [header],
          site,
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
  return { id, tabId, hostId: header!.id, token, session };
}

// Opens the site and waits for its room to greet the editor: from then on a changeset is relayed
// live (one that lands before is caught up by the join check, without a toast).
export async function open(page: Page, s: Setup) {
  await page.addInitScript(() => {
    localStorage.setItem('livesites:v2:name-confirmed', '1');
  });
  // Listen on the socket from the moment it opens: the room's first presence frame can arrive before a listener
  // added after the socket event would be attached.
  const presence = new Promise<void>((resolve) => {
    page.on('websocket', (ws) => {
      if (!ws.url().includes(`/sites/${s.id}/ws`)) return;
      ws.on('framereceived', (f) => {
        if (String(f.payload).includes('"kind":"presence"')) resolve();
      });
    });
  });
  await page.goto(`/site/${s.id}`);
  await presence;
  await page.locator(CANVAS).waitFor();
  await page.locator('[data-site-page] [data-site-frame]').first().waitFor();
}
