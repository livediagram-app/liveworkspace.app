// A guest becoming an account (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Becoming an account"):
// accounts calls this with its own key, and everything the guest had moves to the account in one batch. Each
// app is then told (person-merges.ts), so it moves what it keeps for the guest beside their items.
// Where the account already has the same thing (a default, a pin, a layout), the
// account's stays; of two links to one item (Shared with me), the one opened last, as when one person opens two. Running it again finds nothing left to move.
//
// `legacy: true` is the migration's returning guest of the old livediagram.app (docs/migration.md step 6), claimed
// through accounts: its target may be a guest as well as an account, everything else the same. Without it a guest
// target is refused, as before.

import { PINS_MAX } from '@liveworkspace/index-client';
import { archiveScopeOf, isMergeCaller, privateArchiveScope } from './auth';
import { sendDriveSignals } from './drive';
import { myWorkId } from './my-work';
import { ownSpaceRow, settleOwnerSpace } from './own-spaces';
import { isId } from './codec';
import type { Env } from './env';
import { badRequest, json, notFound, readObject, unauthorized } from './http';
import { recordPersonAlias } from './person-aliases';
import { drainPersonMerges, recordPersonMerges, redirectPersonMerges } from './person-merges';

const LIVE = (now: string) => `(sl.expires_at IS NULL OR sl.expires_at > ${now})`;

export async function handleMerge(
  request: Request,
  env: Env,
  waitUntil: (promise: Promise<unknown>) => void = (p) => void p,
): Promise<Response> {
  if (request.method !== 'POST') return notFound();
  if (!(await isMergeCaller(request, env))) return unauthorized();
  const body = await readObject(request);
  const guest = body?.guestId;
  const user = body?.userId;
  const legacy = body?.legacy === true;
  if (
    !isId(guest) ||
    !guest.startsWith('guest_') ||
    !isId(user) ||
    (user.startsWith('guest_') && !legacy) ||
    guest === user
  ) {
    return badRequest();
  }
  const db = env.INDEX_DB;
  const personal = `p:${user}`;
  const results = await db.batch([
    // First, so the apps hear of it however the rest goes.
    recordPersonMerges(db, guest, user, Date.now(), legacy),
    db
      .prepare(
        `UPDATE items SET owner_id = ?1, team_id = NULL, scope = CASE WHEN scope = ?2 THEN ?3
           WHEN archived_at IS NOT NULL THEN ?4 ELSE ?5 END
         WHERE owner_id = ?6 AND (team_id IS NULL OR team_id = ?7)`,
      )
      // The guest's archived items stay archived: what was theirs alone is the account's alone, the rest in its My Work's
      // Archive (blueprints/archive.md "Which Archive").
      .bind(
        user,
        privateArchiveScope(guest),
        privateArchiveScope(user),
        archiveScopeOf(personal),
        personal,
        guest,
        myWorkId(guest),
      ),
    db
      .prepare(
        `UPDATE folders SET owner_id = ?1, team_id = NULL, scope = ?2
         WHERE owner_id = ?3 AND (team_id IS NULL OR team_id = ?4)`,
      )
      .bind(user, personal, guest, myWorkId(guest)),
    db
      .prepare(
        `INSERT INTO opens (person_id, item_id, last_opened_at, hidden)
         SELECT ?, item_id, last_opened_at, hidden FROM opens WHERE person_id = ?
         ON CONFLICT (person_id, item_id) DO UPDATE
           SET last_opened_at = MAX(opens.last_opened_at, excluded.last_opened_at),
               hidden = MAX(opens.hidden, excluded.hidden)`,
      )
      .bind(user, guest),
    db.prepare('DELETE FROM opens WHERE person_id = ?').bind(guest),
    db
      .prepare(
        `INSERT INTO use_days (person_id, item_id, day, opens)
         SELECT ?, item_id, day, opens FROM use_days WHERE person_id = ?
         ON CONFLICT (person_id, item_id, day) DO UPDATE SET opens = use_days.opens + excluded.opens`,
      )
      .bind(user, guest),
    db.prepare('DELETE FROM use_days WHERE person_id = ?').bind(guest),
    // The event log: what they did is the account's (their items' History follows the items, read by who reaches
    // them now).
    db.prepare('UPDATE events SET actor_id = ? WHERE actor_id = ?').bind(user, guest),
    db
      .prepare(
        `INSERT INTO shared_with (person_id, item_id, share_code, last_seen)
         SELECT ?1, g.item_id, g.share_code, g.last_seen FROM shared_with g WHERE g.person_id = ?2
         ON CONFLICT (person_id, item_id) DO UPDATE
           SET share_code = excluded.share_code, last_seen = excluded.last_seen
           WHERE EXISTS (SELECT 1 FROM share_links sl WHERE sl.code = excluded.share_code AND ${LIVE('?3')})
             AND (excluded.last_seen > shared_with.last_seen
               OR NOT EXISTS (SELECT 1 FROM share_links sl WHERE sl.code = shared_with.share_code AND ${LIVE('?3')}))`,
      )
      .bind(user, guest, Date.now()),
    db.prepare('DELETE FROM shared_with WHERE person_id = ?').bind(guest),
    db
      .prepare(
        `INSERT OR IGNORE INTO placement_defaults (person_id, default_key, folder_id, updated_at)
         SELECT ?, default_key, folder_id, updated_at FROM placement_defaults WHERE person_id = ?`,
      )
      .bind(user, guest),
    db.prepare('DELETE FROM placement_defaults WHERE person_id = ?').bind(guest),
    // Home's pins: the account's own first, then the guest's in their order, never past PINS_MAX (and never one twice).
    // SQLite reads the whole SELECT before the first row goes in, since it reads the table it fills.
    db
      .prepare(
        `INSERT INTO pins (person_id, item_id, position, pinned_at)
         SELECT ?1, g.item_id, (SELECT COALESCE(MAX(position), -1) FROM pins WHERE person_id = ?1) + g.n, g.pinned_at
         FROM (SELECT item_id, pinned_at, ROW_NUMBER() OVER (ORDER BY position, pinned_at) AS n FROM pins
           WHERE person_id = ?2 AND item_id NOT IN (SELECT item_id FROM pins WHERE person_id = ?1)) g
         WHERE g.n <= ?3 - (SELECT COUNT(*) FROM pins WHERE person_id = ?1)`,
      )
      .bind(user, guest, PINS_MAX),
    db.prepare('DELETE FROM pins WHERE person_id = ?').bind(guest),
    // Home's layout, when the account has none of its own.
    db
      .prepare(
        `INSERT OR IGNORE INTO home_layouts (person_id, layout, updated_at)
         SELECT ?, layout, updated_at FROM home_layouts WHERE person_id = ?`,
      )
      .bind(user, guest),
    db.prepare('DELETE FROM home_layouts WHERE person_id = ?').bind(guest),
    // The Inbox follows them too.
    db.prepare('UPDATE collab_actions SET assignee_id = ? WHERE assignee_id = ?').bind(user, guest),
    db.prepare('UPDATE collab_actions SET assigner_id = ? WHERE assigner_id = ?').bind(user, guest),
    // The suggested edits waiting on their pages (collab_suggestions_owner).
    db.prepare('UPDATE collab_suggestions SET owner_id = ? WHERE owner_id = ?').bind(user, guest),
    db
      .prepare(
        `INSERT OR IGNORE INTO collab_thread_people (app, item_id, tab_id, element_id, person_id)
         SELECT app, item_id, tab_id, element_id, ? FROM collab_thread_people WHERE person_id = ?`,
      )
      .bind(user, guest),
    db.prepare('DELETE FROM collab_thread_people WHERE person_id = ?').bind(guest),
    // How far they have read each form's responses: the further of the two.
    db
      .prepare(
        `INSERT INTO collab_form_reads (person_id, item_id, tab_id, seen)
         SELECT ?, item_id, tab_id, seen FROM collab_form_reads WHERE person_id = ?
         ON CONFLICT (person_id, item_id, tab_id) DO UPDATE SET seen = MAX(seen, excluded.seen)`,
      )
      .bind(user, guest),
    db.prepare('DELETE FROM collab_form_reads WHERE person_id = ?').bind(guest),
    // The guest's collab key stays theirs (person-aliases.ts): in the same batch, so a merge never lands without it.
    ...recordPersonAlias(db, guest, user, Date.now()),
    // An earlier merge into the guest that the apps have not heard of yet reaches them as a merge into the user.
    ...redirectPersonMerges(db, guest, user),
    // Into the account's own space, once it has one (own-spaces.ts), whoever else is in it.
    settleOwnerSpace(db, 'folders', user),
    settleOwnerSpace(db, 'items', user),
    // The guest's own ends here.
    db.prepare('DELETE FROM own_space_undo WHERE person_id = ?').bind(guest),
    db.prepare('DELETE FROM own_spaces WHERE person_id = ?').bind(guest),
  ]);
  const items = (results[1] as D1Result).meta.changes ?? 0;
  const folders = (results[2] as D1Result).meta.changes ?? 0;
  // The account's own tree grew: My Work's Drive sync, if any, catches up with a whole read (the guest's items moved in
  // with their updatedAt untouched, too many to name).
  if ((items > 0 || folders > 0) && env.DRIVE)
    waitUntil(
      ownSpaceRow(env, user).then((held) =>
        sendDriveSignals(env, [held?.space_id ?? myWorkId(user)], Date.now(), { full: true }),
      ),
    );
  waitUntil(
    drainPersonMerges(env).catch((err: unknown) => {
      console.warn('[index] person merges failed', { error: String(err) });
    }),
  );
  console.info('[index] merged a guest', {
    items,
    legacy,
    into: user.startsWith('guest_') ? 'guest' : 'account',
  });
  return json({ items });
}
