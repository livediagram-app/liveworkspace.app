import { describe, expect, it } from 'vitest';
import type { Bound, TestElement, TestTab } from './bindings';

// docs/specs/012-collaboration/resync-without-reload.md "The tab list": a resync reads the tab list back, so a peer's
// tab added, deleted, renamed or moved during the gap shows without a reload.

export type ResyncTabListBindings<List> = {
  noun: string;
  tabListOf: Bound<[item: { name: string; tabs: never[] }], List | null>;
  applyTabList: Bound<[tabs: never[], list: List, loaded: ReadonlySet<string>], readonly object[]>;
  applyTabListOnScreen: Bound<
    [tabs: never[], list: List, loaded: ReadonlySet<string>, savedBefore: never[]],
    readonly object[]
  >;
  /** What the product's list says of every tab besides its name and place (liveknowledge's `parent`). */
  rowExtras: object;
  /** A stored element of the product's own. */
  element: TestElement;
};

/** A product's stored tab list, as its resync reads and applies it. */
export function describeResyncTabList<List>(bindings: ResyncTabListBindings<List>): void {
  const { noun, rowExtras, element: box } = bindings;
  const tabListOf = (item: { name: string; tabs: object[] }) =>
    bindings.tabListOf(item as { name: string; tabs: never[] });
  const applyTabList = (tabs: TestTab[], list: List, loaded: ReadonlySet<string>) =>
    bindings.applyTabList(tabs as never[], list, loaded) as readonly TestTab[];
  const applyTabListOnScreen = (
    tabs: TestTab[],
    list: List,
    loaded: ReadonlySet<string>,
    saved: TestTab[],
  ) =>
    bindings.applyTabListOnScreen(
      tabs as never[],
      list,
      loaded,
      saved as never[],
    ) as readonly TestTab[];
  const t = (id: string, name = id, elements: TestElement[] = []): TestTab => ({
    id,
    name,
    elements,
  });
  const s = (id: string, name = id, orderIndex = 0) => ({
    id,
    [`${noun}Id`]: 'd',
    name,
    orderIndex,
    updatedAt: 1,
  });
  describe('tabListOf', () => {
    it("is the stored list as the item's meta op, in order", () => {
      expect(
        tabListOf({ name: 'Doc', tabs: [s('a', 'A', 0), { ...s('b', '', 5), outOfScope: true }] }),
      ).toEqual({
        kind: `${noun}-meta`,
        name: 'Doc',
        tabs: [
          { id: 'a', name: 'A', orderIndex: 0, ...rowExtras },
          { id: 'b', name: '', orderIndex: 1, outOfScope: true },
        ],
      });
    });

    it('is no list for an item read with no tabs', () => {
      expect(tabListOf({ name: 'Doc', tabs: [] })).toBeNull();
    });
  });

  describe('applyTabList', () => {
    const list = tabListOf({
      name: 'Doc',
      tabs: [s('b', 'Bee'), s('a', 'Renamed'), s('c', 'New')],
    })!;

    it("brings a peer's added tab, drops a deleted one and follows the order", () => {
      const tabs = [t('a', 'A', [box]), t('gone'), t('b')];
      const next = applyTabList(tabs, list, new Set(['a']));
      expect(next.map((x) => x.id)).toEqual(['b', 'a', 'c']);
      // A held tab keeps its content and its name (its refetch brings the name); a placeholder takes the stored one.
      expect(next[1]).toBe(tabs[0]);
      expect(next[0]!.name).toBe('Bee');
      expect(next[2]).toMatchObject({ id: 'c', name: 'New', elements: [] });
    });

    it('keeps identity when nothing changed', () => {
      const tabs = [t('b', 'Bee'), t('a', 'Renamed'), t('c', 'New')];
      expect(applyTabList(tabs, list, new Set())).toBe(tabs);
    });

    it('keeps a tab added here and not saved yet, and never brings back one deleted here', () => {
      const saved = [t('a'), t('b'), t('c')];
      // Here: `c` deleted, `mine` added, neither saved.
      const here = [t('a'), t('b'), t('mine')];
      const next = applyTabListOnScreen(here, list, new Set(), saved);
      // `mine` goes back after the tab it followed here.
      expect(next.map((x) => x.id)).toEqual(['b', 'mine', 'a']);
    });
  });
}
