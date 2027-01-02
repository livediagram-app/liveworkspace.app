import { describe, expect, it } from 'vitest';
import {
  addIn,
  crossIn,
  defaultSpaceColumns,
  isDefaultButPro,
  moveIn,
  normaliseSpaceColumns,
  removeIn,
  stepIn,
} from './space-layout';

// A space's Dashboard layout (one-explorer.md "One set of widgets", owner 2026-12-12): the moves Edit Layout makes.
describe('a space’s Dashboard layout', () => {
  it('opens with Upgrade to Pro at the top of My Work’s last column, Live Now over it in a team’s', () => {
    expect(defaultSpaceColumns(false, true)).toEqual([
      ['changed', 'links'],
      ['images', 'storage'],
      ['pro', 'trash', 'activity'],
    ]);
    expect(defaultSpaceColumns(true, true)[2]).toEqual(['live', 'pro', 'people', 'trash']);
    expect(defaultSpaceColumns(true, false)[2]).toEqual([
      'live',
      'pro',
      'people',
      'trash',
      'activity',
    ]);
  });

  it('lets Upgrade to Pro go and come back like any widget', () => {
    const gone = removeIn(defaultSpaceColumns(false, true), 'pro');
    expect(gone[2]).toEqual(['trash', 'activity']);
    expect(normaliseSpaceColumns(gone)).toEqual(gone);
    expect(addIn(gone, 'pro')[2][0]).toBe('pro');
  });

  it('tells the default with only Upgrade to Pro gone from any other change', () => {
    for (const start of [defaultSpaceColumns(false, true), defaultSpaceColumns(true, false)]) {
      const gone = removeIn(start, 'pro');
      expect(isDefaultButPro(start, start)).toBe(true);
      expect(isDefaultButPro(gone, start)).toBe(true);
      expect(isDefaultButPro(removeIn(gone, 'trash'), start)).toBe(false);
      expect(isDefaultButPro(crossIn(start, 'pro', 1), start)).toBe(false);
      expect(isDefaultButPro(stepIn(gone, 'links', -1), start)).toBe(false);
    }
  });

  it('moves by a drag to any place, counting the column without the widget', () => {
    const start = defaultSpaceColumns(false, true);
    expect(moveIn(start, 'trash', 0, 1)).toEqual([
      ['changed', 'trash', 'links'],
      ['images', 'storage'],
      ['pro', 'activity'],
    ]);
    expect(moveIn(start, 'changed', 0, 5)[0]).toEqual(['links', 'changed']);
    // Dropped where it is: the same layout, unchanged.
    expect(moveIn(start, 'links', 0, 1)).toBe(start);
    expect(moveIn(start, 'nothing', 1, 0)).toBe(start);
  });

  it('steps within a column and crosses to the next, wrapping', () => {
    const start = defaultSpaceColumns(false, true);
    expect(stepIn(start, 'links', -1)[0]).toEqual(['links', 'changed']);
    expect(stepIn(start, 'changed', -1)).toBe(start);
    expect(crossIn(start, 'changed', -1)[2][0]).toBe('changed');
  });
});
