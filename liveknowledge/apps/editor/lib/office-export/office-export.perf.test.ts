import { describe, expect, it } from 'vitest';
import { cpuBudgetMs, cpuMsOfAsync } from '@liveworkspace/vitest-config/cpu-time';
import { buildDocx } from './docx-build';
import { writeDocx } from './docx-write';
import { fakeDrawer, longArticleTab } from './test-tabs';

// docs/specs/020-import-export/office-export.md "Performance": the worst case, a 30-page article, built and
// written inside a budget (the pictures faked: their cost is the canvas renderer's, the
// image export's own).

const ARTICLE_PAGES = 30;
const ARTICLE_BUDGET_MS = 200;

describe('Word export speed', () => {
  it(`builds and writes a ${ARTICLE_PAGES}-page article within its budget`, async () => {
    const { tab, pages } = longArticleTab(ARTICLE_PAGES);
    const run = async () =>
      writeDocx(
        await buildDocx({ tab, pages, title: 'Perf', themeAccent: '#2563eb' }, fakeDrawer(), {}),
      );
    await run();
    let bytes: Uint8Array | undefined;
    const ms = await cpuMsOfAsync(async () => {
      bytes = await run();
    });
    expect(bytes!.length).toBeGreaterThan(0);
    expect(ms).toBeLessThan(cpuBudgetMs(ARTICLE_BUDGET_MS));
  });
});
