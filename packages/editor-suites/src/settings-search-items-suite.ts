import { describe, expect, it } from 'vitest';

type SearchItem = {
  id: string;
  categoryId: string;
  categoryLabel: string;
  rowKey: string;
  keywords: string;
};
type SearchGroup = { key: string; items: readonly { kind: string; rowKey?: string }[] };

/** An editor's settings as canvas search results, through its own search builder (docs/specs/007-editor/
 *  user-preferences.md). */
export function describeSettingsSearchItems<Item extends SearchItem>(bindings: {
  SETTINGS_CATEGORIES: readonly { id: string; label: string; rows: readonly { key: string }[] }[];
  SETTINGS_SEARCH_ITEMS: readonly Item[];
  /** The editor's search over its settings and nothing else. */
  search: (query: string, settingItems?: Item[]) => readonly SearchGroup[];
  /** A row, and its category's and section's names. */
  placed: { rowKey: string; words: readonly string[] };
}): void {
  const { SETTINGS_CATEGORIES, SETTINGS_SEARCH_ITEMS, search, placed } = bindings;
  const ALL_ROWS = SETTINGS_CATEGORIES.flatMap((c) => c.rows);

  describe('SETTINGS_SEARCH_ITEMS', () => {
    it('offers every setting, exactly once', () => {
      // The point of building this from the catalogue: a setting cannot be
      // searchable-but-absent or present-but-unsearchable.
      expect(SETTINGS_SEARCH_ITEMS).toHaveLength(ALL_ROWS.length);
      expect(new Set(SETTINGS_SEARCH_ITEMS.map((i) => i.id)).size).toBe(ALL_ROWS.length);
    });

    it('resolves every result back to a real row, so no click dead-ends', () => {
      // A result carries a categoryId + rowKey that the dialog then looks up.
      // A stale pair opens Settings on nothing, which looks like the dialog is
      // broken rather than the search.
      for (const item of SETTINGS_SEARCH_ITEMS) {
        const category = SETTINGS_CATEGORIES.find((c) => c.id === item.categoryId);
        expect(category, item.id).toBeTruthy();
        expect(item.categoryLabel, item.id).toContain(category!.label);
        expect(
          category!.rows.map((r) => r.key),
          item.id,
        ).toContain(item.rowKey);
      }
    });

    it('carries the category and section into the haystack', () => {
      // So a category's or a section's name finds its rows from the canvas search too, not just
      // from inside the dialog.
      const item = SETTINGS_SEARCH_ITEMS.find((i) => i.rowKey === placed.rowKey)!;
      for (const word of placed.words) expect(item.keywords.toLowerCase()).toContain(word);
    });

    it('surfaces a Settings group from the shared search builder', () => {
      const groups = search('dark mode', [...SETTINGS_SEARCH_ITEMS]);
      const settings = groups.find((g) => g.key === 'settings');
      expect(settings).toBeTruthy();
      const theme = settings!.items.find((i) => i.kind === 'setting' && i.rowKey === 'appearance');
      expect(theme).toBeTruthy();
    });

    it('finds a setting by a synonym the UI never prints', () => {
      const groups = search('hotkeys', [...SETTINGS_SEARCH_ITEMS]);
      const settings = groups.find((g) => g.key === 'settings');
      expect(
        settings?.items.some((i) => i.kind === 'setting' && i.rowKey === 'shortcutsEnabled'),
      ).toBe(true);
    });

    it('offers nothing when the caller passes no catalogue', () => {
      // Both surfaces that mount the Settings dialog pass it (the editor and
      // the Explorer). A caller that cannot open Settings must simply get no
      // Settings group rather than an empty heading.
      const groups = search('dark mode');
      expect(groups.find((g) => g.key === 'settings')).toBeUndefined();
    });
  });
}
