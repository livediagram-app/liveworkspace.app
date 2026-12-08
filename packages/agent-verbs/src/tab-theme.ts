// The theme a new tab takes when none is named (each product's add_tab): the file's own, read from its first tab the
// caller reaches, so the new tab matches the others instead of landing in the default. Undefined when there is no
// such tab or it cannot be read, and the api keeps its default.
import type { ApiClient } from '@liveworkspace/api-client';

export async function firstTabTheme(
  api: ApiClient,
  filePath: string,
  tabs: readonly { id: string; outOfScope?: boolean }[],
): Promise<string | undefined> {
  const first = tabs.find((t) => !t.outOfScope);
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
