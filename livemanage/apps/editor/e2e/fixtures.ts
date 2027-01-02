// What every spec shares: nothing may go wrong in the page while it runs.
import { test as base, expect } from '@playwright/test';

/** The browser's own words for a refused request; the spec that expects one asserts what was shown instead. */
const EXPECTED = /favicon|Fast Refresh|React DevTools|Failed to load resource/i;

export const test = base.extend<{ pageErrors: string[] }>({
  pageErrors: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(`${error.name}: ${error.message}`));
      page.on('console', (message) => {
        if (message.type() === 'error' && !EXPECTED.test(message.text()))
          errors.push(message.text());
      });
      await use(errors);
      expect(errors).toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };
