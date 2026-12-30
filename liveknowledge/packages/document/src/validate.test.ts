import { describe, expect, it } from 'vitest';
import { isValidTab } from './validate';

// This product's rule over the shared validators (@liveworkspace/document-model/validate, whose tests hold the rest):
// docs/specs/030-knowledgebase/knowledgebases-and-pages.md "The page tree".
describe("a page's parent", () => {
  it('takes a parent that is another page’s id, and none that is no id or the page itself', () => {
    const tab = { id: 't', name: 'Guide', elements: [] };
    expect(isValidTab(tab)).toBe(true);
    expect(isValidTab({ ...tab, parent: 'start' })).toBe(true);
    for (const parent of ['', 7, null, {}, 't'])
      expect(isValidTab({ ...tab, parent }), JSON.stringify(parent)).toBe(false);
  });
});
