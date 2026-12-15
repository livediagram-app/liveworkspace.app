// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { bringIntoView, sampleFocus } from './CardLayoutSample';

// docs/specs/026-plan/item-types.md "Editing a type": Layout. The sample brings the field just added or changed into
// view, so a live edit can be seen.
afterEach(() => {
  document.body.innerHTML = '';
});

describe('the field the sample shows', () => {
  const saved = {
    fields: ['title', 'a', 'b'],
    custom: [{ id: 'a', label: 'A', kind: 'text' as const }],
  };
  it('is the last one added, changed or renamed, none when nothing changed', () => {
    expect(sampleFocus(saved, saved)).toBeUndefined();
    expect(sampleFocus({ ...saved, fields: [...saved.fields, 'c', 'd'] }, saved)).toBe('d');
    expect(
      sampleFocus({ ...saved, custom: [{ id: 'a', label: 'Renamed', kind: 'text' }] }, saved),
    ).toBe('a');
    expect(sampleFocus({ ...saved, fieldLabels: { b: 'Bee' } } as never, saved)).toBe('b');
  });
});

describe('bringing a row into view', () => {
  function sampleDom() {
    const root = document.createElement('div');
    const plain = document.createElement('div');
    const box = document.createElement('div');
    box.style.overflowY = 'auto';
    const row = document.createElement('div');
    row.setAttribute('data-item-field', 'f-x');
    box.append(row);
    plain.append(box);
    root.append(plain);
    document.body.append(root);
    Object.defineProperty(box, 'scrollHeight', { value: 900 });
    Object.defineProperty(box, 'clientHeight', { value: 300 });
    Object.defineProperty(plain, 'scrollHeight', { value: 300 });
    Object.defineProperty(plain, 'clientHeight', { value: 300 });
    box.getBoundingClientRect = () => ({ top: 100, height: 150 }) as DOMRect;
    row.getBoundingClientRect = () => ({ top: 300 }) as DOMRect;
    return { root, box };
  }

  it('scrolls the column holding it, in unscaled units, and says when it is not drawn yet', () => {
    const { root, box } = sampleDom();
    expect(bringIntoView(root, 'missing')).toBe(false);
    expect(bringIntoView(root, 'f-x')).toBe(true);
    // 200 px scaled by a half is 400 px in the box, less a 12 px margin.
    expect(box.scrollTop).toBe(388);
  });
});
