import type { Page } from '@playwright/test';

// Puts the page in the background, or back, as far as the app can tell (`document.visibilityState` and
// `document.hidden`), without leaving the tab: an agent's change that lands while it is hidden is one nobody saw,
// so it raises its toast (each product's docs/specs/024-agents/agent-changesets.md "In the editor"). No
// `visibilitychange` is sent, so nothing that reacts to leaving (a save, a socket) runs.
export async function setPageHidden(page: Page, hidden: boolean): Promise<void> {
  await page.evaluate((h) => {
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      get: () => (h ? 'hidden' : 'visible'),
    });
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => h });
  }, hidden);
}
