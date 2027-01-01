import { expect, it } from 'vitest';
import {
  copiedRev,
  copyMark,
  noteTabCopied,
  noteTabStamp,
  tabsCopiedSince,
  tabsStoredSince,
} from './tab-stamps';

// Each product's docs/specs/012-collaboration/resync-without-reload.md "Joining".

it('names the tabs stored at another time than the copy shown, or whose time is not known', () => {
  noteTabStamp('d', 'same', 5);
  noteTabStamp('d', 'newer', 5);
  // An api that says no time leaves it unknown.
  noteTabStamp('d', 'none', undefined);
  noteTabStamp('other', 'none', 5);
  const listed = ['same', 'newer', 'none'].map((id) => ({ id, updatedAt: id === 'newer' ? 6 : 5 }));
  expect(tabsStoredSince('d', listed)).toEqual(['newer', 'none']);
  noteTabStamp('d', 'newer', 6);
  expect(tabsStoredSince('d', listed)).toEqual(['none']);
});

it('tells the tabs of an item copied since a mark, and the newest revision known in each', () => {
  noteTabCopied('m', 'before', 3);
  const mark = copyMark();
  noteTabCopied('m', 'after', 6);
  noteTabCopied('m', 'after');
  noteTabCopied('n', 'other', 2);
  expect([...tabsCopiedSince('m', mark)]).toEqual(['after']);
  expect(['before', 'after', 'other'].map((tab) => copiedRev('m', tab))).toEqual([3, 6, 0]);
});
