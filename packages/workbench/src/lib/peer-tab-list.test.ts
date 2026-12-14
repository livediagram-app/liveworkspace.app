import { describe, expect, it } from 'vitest';
import { settlePeerTabList, tabListChanges } from './peer-tab-list';

const t = (id: string) => ({ id });
const ids = (tabs: { id: string }[]) => tabs.map((x) => x.id);

describe('settlePeerTabList', () => {
  it('takes a list without added and removed as it is', () => {
    const after = [t('b'), t('a')];
    expect(settlePeerTabList([t('a'), t('b'), t('c')], after, {})).toBe(after);
  });

  it('keeps a tab held here that the peer neither named nor removed, after the tab before it', () => {
    const before = [t('a'), t('b'), t('c'), t('d')];
    const after = [t('d'), t('a'), t('b')];
    expect(ids(settlePeerTabList(before, after, { added: [], removed: [] }))).toEqual([
      'd',
      'a',
      'b',
      'c',
    ]);
  });

  it('places a kept tab after the nearest earlier tab still there', () => {
    const before = [t('a'), t('b'), t('c')];
    const after = [t('a')];
    expect(ids(settlePeerTabList(before, after, { added: [], removed: ['b'] }))).toEqual([
      'a',
      'c',
    ]);
  });

  it('drops a tab the peer removed', () => {
    const before = [t('a'), t('b')];
    expect(ids(settlePeerTabList(before, [t('a')], { added: [], removed: ['b'] }))).toEqual(['a']);
  });

  it('brings in a tab the peer added, never one it only named', () => {
    const before = [t('a')];
    const after = [t('a'), t('gone'), t('new')];
    expect(ids(settlePeerTabList(before, after, { added: ['new'], removed: [] }))).toEqual([
      'a',
      'new',
    ]);
  });

  it('keeps the list itself when it changes nothing more', () => {
    const after = [t('b'), t('a')];
    expect(settlePeerTabList([t('a'), t('b')], after, { added: [], removed: [] })).toBe(after);
  });
});

describe('tabListChanges', () => {
  it('names the tabs not in the last save and the ones deleted', () => {
    expect(tabListChanges([t('a'), t('n')], new Set(['a', 'x']), ['x'])).toEqual({
      added: ['n'],
      removed: ['x'],
    });
  });
});
