import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { EXTENSION_STORE_URL } from '@liveworkspace/sites/extension';
import { describe, expect, it } from 'vitest';

// The browser extension's article links to its Chrome Web Store listing (Work Tracker 1667). Articles are plain MDX
// that the agent Markdown reads too, so the address is written out; this holds it to `EXTENSION_STORE_URL`, the one
// constant Settings › Browser Extension and the site's Web Extension page use, so the three never drift.
const ARTICLE = fileURLToPath(
  new URL('../../app/supported-devices/browser-extension/page.mdx', import.meta.url),
);

describe('the browser extension article', () => {
  const source = readFileSync(ARTICLE, 'utf8');

  it('links to the store listing, as the shared constant names it', () => {
    expect(source).toContain(`](${EXTENSION_STORE_URL})`);
    const listings = source.match(/https:\/\/chromewebstore\.google\.com\/[^)\s]*/g) ?? [];
    expect(listings.length).toBeGreaterThan(0);
    expect(listings.every((url) => url === EXTENSION_STORE_URL)).toBe(true);
  });

  it('says nothing of it coming soon', () => {
    expect(source.toLowerCase()).not.toContain('soon');
  });
});
