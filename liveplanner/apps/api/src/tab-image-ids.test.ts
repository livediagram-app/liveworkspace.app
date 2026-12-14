import { describe, expect, it } from 'vitest';
import { tabImageIds, withoutTabImageIds } from './tab-image-ids';

// docs/specs/030-forms/forms.md "A tab-scoped Editor's pictures": every `imageId` a tab's data names, at any depth.

const tab = {
  elements: [
    { id: 'e1', type: 'image', imageId: 'a' },
    { id: 'e2', type: 'shape', label: '"imageId":"x"' },
  ],
  form: {
    cover: { imageId: 'b', focus: 20 },
    sections: [{ questions: [{ id: 'q', type: 'content', block: 'image', imageId: 'c' }] }],
  },
};

describe('tabImageIds', () => {
  it('reads every imageId string at any depth, and nothing inside text', () => {
    expect([...tabImageIds(tab)].sort()).toEqual(['a', 'b', 'c']);
    expect([...tabImageIds({ op: { set: { imageId: 'd' } } })]).toEqual(['d']);
    expect([...tabImageIds({ imageId: '', other: { imageId: 'x'.repeat(201) } })]).toEqual([]);
    expect([...tabImageIds(null)]).toEqual([]);
  });
});

describe('withoutTabImageIds', () => {
  it('empties an image element, takes the key off anything else, and keeps the rest by reference', () => {
    const out = withoutTabImageIds(tab, new Set(['a', 'b', 'c']));
    expect(out.elements[0]).toEqual({ id: 'e1', type: 'image', imageId: null });
    expect(out.elements[1]).toBe(tab.elements[1]);
    expect(out.form.cover).toEqual({ focus: 20 });
    expect(out.form.sections[0]!.questions[0]).not.toHaveProperty('imageId');
    expect(tab.form.cover.imageId).toBe('b');
    expect(withoutTabImageIds(tab, new Set(['zz']))).toBe(tab);
    expect(withoutTabImageIds(tab, new Set())).toBe(tab);
  });
});
