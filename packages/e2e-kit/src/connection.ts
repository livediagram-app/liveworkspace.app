import type { BrowserContext, Page } from '@playwright/test';

// One person's connection, for a spec with two people: cut and brought back, or its live part held back while the page
// opens (each product's docs/specs/012-collaboration/resync-without-reload.md).

type Cut = { cut: boolean; sockets: Set<WebSocket> };
const KEY = '__liveworkspaceCut';

/** Makes a context's pages able to lose their sockets (`cutConnection`). Before its first page. */
export async function makeCuttable(context: BrowserContext): Promise<void> {
  await context.addInitScript((key) => {
    const state: Cut = { cut: false, sockets: new Set() };
    Object.defineProperty(window, key, { value: state });
    const Real = window.WebSocket;
    window.WebSocket = class extends Real {
      constructor(url: string | URL, protocols?: string | string[]) {
        super(url, protocols);
        state.sockets.add(this);
        if (state.cut) this.close();
      }
    };
  }, KEY);
}

/** Closes the page's sockets, refuses new ones and sets its browser offline. */
export async function cutConnection(page: Page): Promise<void> {
  await page.evaluate((key) => {
    const state = (window as unknown as Record<string, Cut>)[key]!;
    state.cut = true;
    for (const socket of state.sockets) socket.close();
    state.sockets.clear();
  }, KEY);
  await page.context().setOffline(true);
}

/** Brings a cut connection back. */
export async function restoreConnection(page: Page): Promise<void> {
  await page.evaluate((key) => {
    (window as unknown as Record<string, Cut>)[key]!.cut = false;
  }, KEY);
  await page.context().setOffline(false);
}

/** Holds back the request a page's live connection starts with, so the page is open `ms` before it hears anybody. */
export async function holdLiveConnection(page: Page, ms: number): Promise<void> {
  await page.route('**/room-ticket', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, ms));
    await route.continue();
  });
}
