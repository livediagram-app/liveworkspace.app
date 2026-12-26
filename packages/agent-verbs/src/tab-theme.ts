// The theme a new tab takes when none is named (each product's add_tab): the file's own, read from its first tab the
// caller reaches (never a connected tab: it shows another file and has no theme of this one's), so the new tab matches the others instead of landing in the default. Undefined when there is no
// such tab or it cannot be read, and the api keeps its default.
import type { ApiClient } from '@liveworkspace/api-client';

export async function firstTabTheme(
  api: ApiClient,
  filePath: string,
  tabs: readonly { id: string; outOfScope?: boolean; connection?: unknown }[],
): Promise<string | undefined> {
  const first = tabs.find((t) => !t.outOfScope && !t.connection);
  if (!first) return undefined;
  try {
    const { tab } = await api.json<{ tab: { theme?: string | null } }>(
      `${filePath}/tabs/${encodeURIComponent(first.id)}`,
    );
    return tab.theme ?? undefined;
  } catch {
    return undefined;
  }
}

// A key a tabs file's tab has that the tab's schema does not take ("tempalte"), said as where it is and what a tab
// takes; null when there is none. The MCP's schemas drop such a key, which would make a blank tab without a word.
export function strayTabKey(list: unknown, keys: readonly string[]): string | null {
  if (!Array.isArray(list)) return null;
  for (const [i, tab] of (list as unknown[]).entries()) {
    if (typeof tab !== 'object' || tab === null) continue;
    const stray = Object.keys(tab).find((k) => !keys.includes(k));
    if (stray) return `tab ${i + 1}: unknown key "${stray}"; a tab takes ${keys.join(', ')}`;
  }
  return null;
}
