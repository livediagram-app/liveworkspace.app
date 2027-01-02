// The stored tab list a resync applies (each product's docs/specs/012-collaboration/resync-without-reload.md "The tab
// list"). Every editor runs resync-tab-list-suite over its own meta op; here the op is the plainest there is.

import { describe, expect, it } from 'vitest';
import { createResyncTabLists, tabListFrom } from './resync-tab-list';

type Tab = { id: string; name: string; body?: string };
type List = { tabs: readonly Tab[] };
const { applyTabList, applyTabListOnScreen } = createResyncTabLists<Tab, List>((tabs, list) =>
  list.tabs.map((row) => tabs.find((t) => t.id === row.id) ?? { ...row }),
);

describe('the stored tabs as an op', () => {
  it('keep their order and only the fields they have', () => {
    const connection = { to: 'd2' };
    const op = tabListFrom('plan-meta', {
      name: 'Plan',
      tabs: [
        { id: 'a', name: 'A' },
        { id: 'b', name: 'B', folder: 'f', folderColor: 'red', outOfScope: true, connection },
      ],
    });
    expect(op).toEqual({
      kind: 'plan-meta',
      name: 'Plan',
      tabs: [
        { id: 'a', name: 'A', orderIndex: 0 },
        {
          id: 'b',
          name: 'B',
          orderIndex: 1,
          folder: 'f',
          folderColor: 'red',
          outOfScope: true,
          connection,
        },
      ],
    });
  });

  it('are no list to act on when the item answered none', () => {
    expect(tabListFrom('plan-meta', { name: 'Plan', tabs: [] })).toBeNull();
  });
});

describe('applying them', () => {
  const held: Tab = { id: 'a', name: 'Mine', body: 'words' };
  const placeholder: Tab = { id: 'b', name: 'Old' };
  const list = (...tabs: Tab[]): List => ({ tabs });

  it('renames a placeholder, and leaves a held tab to its own content', () => {
    const got = applyTabList(
      [held, placeholder],
      list({ id: 'a', name: 'Theirs' }, { id: 'b', name: 'New' }),
      new Set(['a']),
    );
    expect(got).toEqual([held, { id: 'b', name: 'New' }]);
    expect(got[0]).toBe(held);
  });

  it('answers the same array when nothing changed, so nothing renders', () => {
    const tabs = [held, placeholder];
    const same = list({ id: 'a', name: 'Mine' }, { id: 'b', name: 'Old' });
    expect(applyTabList(tabs, same, new Set(['a']))).toBe(tabs);
  });

  it('keeps a tab added here that no save has sent yet, and drops one deleted elsewhere', () => {
    const added: Tab = { id: 'n', name: 'New here' };
    const got = applyTabListOnScreen(
      [placeholder, held, added],
      list({ id: 'a', name: 'Mine' }),
      new Set(['a']),
      [placeholder, held],
    );
    expect(got.map((t) => t.id)).toEqual(['a', 'n']);
  });
});
