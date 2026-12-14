import { readFileSync } from 'node:fs';
import { compile } from '@mdx-js/mdx';
import { describe, expect, it } from 'vitest';
import { allPageFiles, APP_DIR } from '../testing/scoped-articles';

// Every article's MDX parses (liveworkspace/docs/specs/017-help/help-centre.md "Write it once"). The other guards read
// a page's source as text, so a page that no longer parses (a `>` in a `<Per>` value's JSX, say) passed them all and
// failed only the build, where one broken page stops every page of the help centre from rendering.

describe('every article compiles', () => {
  const pages = allPageFiles().filter((f) => f.endsWith('.mdx'));

  it('reads the articles', () => {
    expect(pages.length).toBeGreaterThan(400);
  });

  it('parses each one as MDX', async () => {
    const broken: string[] = [];
    for (const page of pages) {
      try {
        await compile(readFileSync(`${APP_DIR}/${page}`, 'utf8'));
      } catch (error) {
        broken.push(`${page}: ${String((error as Error).message).split('\n')[0]}`);
      }
    }
    expect(broken).toEqual([]);
  }, 120_000);
});
