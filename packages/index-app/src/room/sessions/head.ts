// A room's `head`: the item's owner and team as its own row holds them, read and written as a grant names them
// (@liveworkspace/index-app item-head.ts). The row is the product's (`document`, `design`); what follows a change
// (the summary push, a Community post's check) is the product's too.
import { createItemHeadSync, sameItemPlace, type ItemHead, type ItemHeadSync } from '../../index';

export type ItemHeadRow<B = undefined> = {
  sql(): SqlStorage;
  /** The item's table: its row has `id`, `owner_id`, `team_id` and `created_at`. */
  table: string;
  itemId(): string | null;
  /** Whether the item has a schema to read; none (an item never started) reads as no head. */
  stored?(): boolean;
  ensureSchema(): void;
  /** Read just before the row changes, handed to `taken` (the owner it is leaving, say). */
  before?(): B;
  /** Before the row changes, when the item is leaving a team: what it must keep from it (room/storage/outbox.ts
   *  `keepLeftTeamImages`). One that fails leaves the row as it was, so the next grant tries again. */
  leaving(left: string, next: ItemHead): Promise<void>;
  /** After the row took a fresh owner or team. Not when its space only took a name (item-head.ts `sameItemPlace`): the
   *  item is where it was, so nothing follows. */
  taken(head: ItemHead, before: B): void;
};

export function sqlItemHeadSync<B = undefined>(row: ItemHeadRow<B>): ItemHeadSync {
  return createItemHeadSync({
    read: async () => {
      const id = row.itemId();
      if (id === null || (row.stored && !row.stored())) return null;
      row.ensureSchema();
      const found = row
        .sql()
        .exec<{ owner_id: string | null; team_id: string | null }>(
          `SELECT owner_id, team_id FROM ${row.table} WHERE id = ? AND created_at > 0`,
          id,
        )
        .toArray()[0];
      return found ? { ownerId: found.owner_id ?? '', teamId: found.team_id ?? null } : null;
    },
    write: async (head, stored) => {
      const moved = !sameItemPlace(stored, head);
      if (moved && stored.teamId !== null && stored.teamId !== head.teamId)
        await row.leaving(stored.teamId, head);
      const before = (moved ? row.before?.() : undefined) as B;
      row
        .sql()
        .exec(
          `UPDATE ${row.table} SET owner_id = ?, team_id = ? WHERE id = ?`,
          head.ownerId,
          head.teamId,
          row.itemId(),
        );
      console.info('[room] owner or team taken from the grant', { team: head.teamId !== null });
      if (moved) row.taken(head, before);
    },
  });
}
