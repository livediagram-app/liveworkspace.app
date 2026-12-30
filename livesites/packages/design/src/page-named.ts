// The page an agent names on a tab that still holds the wireframe pages livesites had: what view_tab, read_site's
// `page` and the tab's picture draw alone (docs/specs/015-api/mcp-server.md §4.2).
import type { Page } from './pages';

const nameKey = (s: string) =>
  s
    .toLowerCase()
    .replace(/[\s_-]+/g, ' ')
    .trim();

/** The page a ref names: an id, then a 1-based place, then a name (case and spacing aside). */
export function resolvePage(pages: readonly Page[], ref: string | number): Page | undefined {
  if (typeof ref === 'string') {
    const byId = pages.find((p) => p.id === ref);
    if (byId) return byId;
    if (/^\d+$/.test(ref.trim())) return pages[Number(ref.trim()) - 1];
    const key = nameKey(ref);
    return pages.find((p) => p.name && nameKey(p.name) === key);
  }
  return pages[ref - 1];
}
