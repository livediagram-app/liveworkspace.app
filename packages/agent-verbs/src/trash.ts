// The Trash as `<noun> ls --trash` lists it (each product's docs/specs/015-api/cli.md "Commands"): `GET /trash`, the
// caller's own Trash and every joined team's, each item restorable with `<noun> restore` until it is purged.

import type { ApiClient } from '@liveworkspace/api-client';
import {
  trashDaysLeft,
  trashDaysWords,
  type TrashedDocument,
} from '@liveworkspace/api-schema/trash';

/** One trashed item, as a list row reads it. */
export type TrashedRow = {
  id: string;
  name: string;
  library: string;
  // When it was deleted (epoch ms), and the days left before it is purged.
  trashedAt: number;
  purgesIn: string;
};

/** The Trash, newest deleted first. */
export async function readTrash(api: ApiClient, now: number): Promise<TrashedRow[]> {
  const { trash } = await api.json<{ trash?: TrashedDocument[] }>('/trash');
  return (trash ?? [])
    .map((t) => ({
      id: t.id,
      name: t.name,
      library: t.teamName ?? (t.teamId ? 'team' : 'personal'),
      trashedAt: t.trashedAt,
      purgesIn: trashDaysWords(trashDaysLeft(t.trashedAt, now, t.purgeAt)),
    }))
    .sort((a, b) => b.trashedAt - a.trashedAt);
}

/** The rows a query keeps: those whose name holds each of its words, as the live lists match. */
export function namesMatching<T extends { name: string }>(
  rows: readonly T[],
  query: string | undefined,
): readonly T[] {
  const words = (query ?? '').toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return rows;
  return rows.filter(({ name }) => {
    const lower = name.toLowerCase();
    return words.every((word) => lower.includes(word));
  });
}
