// What the Explorer's Details view shows for an item saved only in this browser (each product's
// docs/specs/013-workspace/explorer-details-view.md): its tabs counted with the api's own rule,
// bytes as the JSON the api would store. Null for an item with no tab.

// Counting serialises every tab, so a record is counted once per save: keyed by id and savedAt.
const CACHE_MAX = 500;

type CountedTab = { id: string; name: string };
type TabStats = { elementCount: number; commentCount: number; dataBytes: number };
type Counted = { elements: number; comments: number; bytes: number };

/** `statsOf`: the product's own count of one tab's body. `extra`: what else its row says, from the first tab's body
 *  (Offline keeps no per-tab write time, so a mode is the first tab's); null where it says nothing more. */
export function createOfflineStats<Tab extends CountedTab, Extra extends object>(
  statsOf: (body: Omit<Tab, 'id' | 'name'>, json: string) => TabStats,
  extra: ((first: Omit<Tab, 'id' | 'name'>) => Extra) | null,
) {
  type Stats = Counted & Extra;
  const cache = new Map<string, Stats | null>();
  const bodyOf = ({ id: _id, name: _name, ...body }: Tab) => body;
  const count = (tabs: readonly Tab[]): Stats | null => {
    const first = tabs[0];
    if (!first) return null;
    const total: Counted = { elements: 0, comments: 0, bytes: 0 };
    for (const tab of tabs) {
      const body = bodyOf(tab);
      const s = statsOf(body, JSON.stringify(body));
      total.elements += s.elementCount;
      total.comments += s.commentCount;
      total.bytes += s.dataBytes;
    }
    return { ...extra?.(bodyOf(first)), ...total } as Stats;
  };
  return (rec: { id: string; savedAt: number; tabs: readonly Tab[] }): Stats | null => {
    const key = `${rec.id}:${rec.savedAt}`;
    if (cache.has(key)) return cache.get(key)!;
    const stats = count(rec.tabs);
    if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value!);
    cache.set(key, stats);
    return stats;
  };
}
