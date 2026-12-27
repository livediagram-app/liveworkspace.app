import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { APP_ORDER, SCOPE_WORDS } from '@liveworkspace/help-registry';

// Each app's Repair This Browser panel is its own copy (editions/<app>/components/BrowserRepairTool.tsx), set in an
// article whose words come from SCOPE_WORDS, so the panel calls the work what the page around it does.
describe.each(APP_ORDER)("%s's repair panel", (app) => {
  it('names the work as the rest of its help does', () => {
    const source = readFileSync(
      fileURLToPath(
        new URL(`../editions/${app}/components/BrowserRepairTool.tsx`, import.meta.url),
      ),
      'utf8',
    );
    const { noun, nouns } = SCOPE_WORDS[app];
    expect(source).toContain(`Open your ${noun} again.`);
    expect(source).toContain(`Go to your ${nouns}\n`);
  });
});
