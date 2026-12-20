// The budgets (docs/specs/040-publishing/publishing.md "Budgets"): the home page under 60 KB of HTML and CSS before
// pictures, and nothing of the editor in any file.
import { describe, expect, it } from 'vitest';
import { buildSite } from './build';
import { byteLength } from './hash';
import { bakeryInput } from './testing/build-input';

const HOME_BUDGET = 60 * 1000;
// What an editor bundle or the editor's code would leave in a file.
const EDITOR_MARKERS = [
  /\/_next\//,
  /\breact(-dom)?\b/i,
  /__NEXT_DATA__/,
  /@livesite\/(live|design)/,
  /webpack/i,
  /<script(?![^>]*application\/ld\+json)/,
];

describe('budgets', () => {
  it('keeps the home page under 60 KB of HTML and CSS', async () => {
    const { files } = await buildSite(bakeryInput());
    const html = files.find((f) => f.path === 'index.html')!.body;
    const css = files.find((f) => f.path.endsWith('.css'))!.body;
    expect(byteLength(html) + byteLength(css)).toBeLessThan(HOME_BUDGET);
  });

  it('sends no editor code and no script to visitors', async () => {
    const { files } = await buildSite(bakeryInput());
    for (const f of files)
      for (const marker of EDITOR_MARKERS)
        expect(f.body, `${f.path} ${marker}`).not.toMatch(marker);
  });
});
