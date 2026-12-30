import { describe, expect, it } from 'vitest';
import { isTabViewName, isViewDoor, TAB_VIEW_NAMES, VIEW_DOORS } from './tab-views';

describe('the names a view query takes', () => {
  it('knows the views an api serves of a tab, and no other', () => {
    for (const name of TAB_VIEW_NAMES) expect(isTabViewName(name)).toBe(true);
    for (const name of ['overview', 'diff', 'lint', '']) expect(isTabViewName(name)).toBe(false);
  });

  it('knows its doors', () => {
    for (const door of VIEW_DOORS) expect(isViewDoor(door)).toBe(true);
    expect(isViewDoor('web')).toBe(false);
  });
});
