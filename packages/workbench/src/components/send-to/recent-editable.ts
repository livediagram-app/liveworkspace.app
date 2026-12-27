// The files of one app a Send to may write into (liveworkspace/docs/specs/004-index/send-to-diagram.md "The picker",
// send-to-knowledge.md "The picker"): those the person can edit, most recent first. Recent holds everything they
// opened, what they may only view too, so one page of it can hold few to edit, or none: it is read on until there are
// enough, or Recent ends.
import type { App, IndexClient, Item } from '@liveworkspace/index-client';

// The most pages one list reads.
export const EDITABLE_PAGES_MAX = 5;

export async function recentEditable(
  client: Pick<IndexClient, 'listItems'>,
  { app, limit, q, signal }: { app: App; limit: number; q: string; signal: AbortSignal },
): Promise<Item[]> {
  const found: Item[] = [];
  let cursor: string | null = null;
  for (let read = 0; read < EDITABLE_PAGES_MAX && found.length < limit; read++) {
    const page: { items: Item[]; nextCursor?: string | null } = await client.listItems(
      { app, view: 'recent', limit, ...(q ? { q } : {}), ...(cursor ? { cursor } : {}) },
      { signal },
    );
    for (const item of page.items)
      if (item.access === 'edit' && !item.archivedAt && found.length < limit) found.push(item);
    cursor = page.nextCursor ?? null;
    if (!cursor) break;
  }
  return found;
}
