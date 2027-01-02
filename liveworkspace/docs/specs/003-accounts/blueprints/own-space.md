# Blueprint: a person's own space

What [own-space.md](../own-space.md) needs of each service. "Old form" is a row that names no space and belongs to its
owner; "new form" is the same row naming `my_<personId>`. Every service reads both until Work Tracker 2079.

## Words

| Word      | Means                                                                                                    |
| --------- | -------------------------------------------------------------------------------------------------------- |
| own space | The space a request by a person means when it names none. A pointer, `own_space`, that can change        |
| `my_<id>` | The space made for that account or guest. An address both forms share: `(owner x, no team)` is in `my_x` |
| converted | The service holds an `own_spaces` row for the person, so what it writes for them takes the new form      |

**Two ways of naming a space, never mixed up.** A caller speaking of an **item** names the item's space: its team, or
`my_<owner>` for one with none. A caller speaking of a **person** (AI with no file open, their own gallery) names the
person, `p:<id>` or the bare account id, and each service reads their pointer. They differ for someone removed from the
space made for them.

## accounts (migration 0036)

- `team.madeForPerson INTEGER NOT NULL DEFAULT 0`: the mark.
- `own_space (person_id PRIMARY KEY, space_id, named, renamed_at, name_seen_at, made_at, told_at, gallery_told_at, gallery_opened_at)`. `named` 0: still
  "My Space", taking a name when the person gives their first. `told_at` null: the other services haven't all taken it,
  or a put back has begun.
- `own_space_switch (name PRIMARY KEY, is_on, changed_at)`: `signups`, `job`, `guests`. No row is off.
- `own_space_job (person_id PRIMARY KEY, ...)`: one row an account, its step, both counts, its times and its error.
  `cleared`: its space was made and it was then taken back. The row stays, as it holds the old name.

**The token.** The `teams` claim names the own space among the rest, first, with `own: true`; it is over and above the 50. `POST /api/account/index/teams`, `internal/teams/of` and the API token check answer the same. A space in the claim
without `own` is any other.

**The lists.** `GET /api/account/teams` leaves the own space out of `teams`, so nothing that reads it shows a file twice,
and answers it as `own: { id, name, role, memberCount, invitedCount, members, renamed } | null` (null: not converted).
`renamed` is true until `POST /api/account/own-space/name-seen`. `myWork` goes on answering for tabs opened before.

## The one call

Accounts tells each service with `POST …/internal/own-space`, on the key and binding it already has. The index passes
it on to media, which accounts has no link to.

```
{ personId, ownSpaceId, op: 'convert' | 'put_back' | 'count' | 'point' | 'end' | 'open', to?, ending? }
```

| op         | Does                                                                                                    |
| ---------- | ------------------------------------------------------------------------------------------------------- |
| `convert`  | Everything in the old form becomes the new form of `my_<personId>`, and the pointer is set              |
| `put_back` | What `convert` changed and nobody has since goes back, and the pointer goes. Answers `left`: what stays |
| `count`    | Counts both forms together. Changes nothing                                                             |
| `point`    | Sets the pointer only: someone has a new own space                                                      |
| `end`      | Media only, from the index: the space is deleted, and what is theirs alone goes `to` or goes for good   |
| `open`     | Media only: what only they saw in the space's gallery and Library is everyone's in it                   |

Each is one D1 batch, so an account is never half converted in a service, and each may be repeated freely. Each service
keeps `own_spaces (person_id PRIMARY KEY, space_id, converted_at)`.

**Closing and removing.** `ownSpaceLeavingStep` runs first of the leaving steps for a removal, and for a close after those
that can refuse it (`files_moving`, `drive_unavailable`; `TURN` in `teams/leaving.ts`). While `told_at` is null it gives the
row a `ready_at` 20 minutes on, when it has none, so that the cron finishes what a service or the person leaves undone; then
it converts the person in every service, in the job's own order, and sets `told_at`. A close goes on without that only when nobody else is in
the space made for them; a My Work not converted yet that others are in is converted, whatever the switches say; a removal from their own space never does. The batch that closes the account checks both again, and
fails whole if someone joined meanwhile. `POST /api/auth/delete-account/check`, which an app asks before it deletes its own
part, does the same, and answers `ownSpace: true` for anyone who has one, so the app leaves the files to the index.

**The purge.** `purge-person` carries `ownSpaceOpen: true` while the space made for the person is open. The index then
converts what is left in the old form, in media too, before it records or deletes anything, and answers `503` when media
can't. `teamIds` names the space made for them whenever it has closed; the index keeps their `own_spaces` row until then,
since that row is what files anyone's new work there under the space.

## index (migration 0048)

- `convert` moves live, trashed and archived items and folders together: `p:x` to `t:my_x`, `a:p:x` to `a:t:my_x`, with
  `team_id`. Never `a:x`. The old values go to `own_space_undo` in the same batch. No `moved` event is written.
- **Whose each file is** (`makers.ts`, migration 0053). The old form stores the My Work's owner for every item in it, and
  `items.made_by` who made it:

  | `made_by` | Means                                                                                                                                |
  | --------- | ------------------------------------------------------------------------------------------------------------------------------------ |
  | null      | its owner                                                                                                                            |
  | `user_…`  | that account, while the item is in the old form. In any other form `owner_id` says it, and this is kept for when the item comes back |
  | `unknown` | nobody knows: other people could write there, and no record is left. In every form                                                   |

  `insertItem` writes it with the row. A move writes it by the rules of `placedAfterMove` (`makerAfterMove`, `item-moves.ts`),
  and `unknown` outlives every move but one: brought into somebody else's My Work, a file is whoever's brought it, or whose it
  was.

  **Back to the owner's My Work** (`MADE_BY_BACK`), by their own move, a folder's, a space's end or a deleted team: a row
  they still own is one they took out, so it keeps its `made_by` (null when that is them); anyone else's is theirs from
  then on. It is read off the row as it is written. A move out of a My Work still to be settled writes down what its events
  say first (`MADE_BY_LEFT`). Back in the owner's space once it is converted, such a row goes to its maker as conversion
  would have put it (`handToMakers`, `own-spaces.ts`), at the end of the same batch. `convert` and `settleOwnSpace` store the maker as `owner_id`; `own_space_undo.made_by` (migration 0052) keeps it, and
  `put_back` writes `made_by` again. Only an account (`user_…`) counts. A closing account's id is taken off every row
  (`items_made_by`), which are then their owner's. No answer, export or event carries `made_by`.

- **The files from before.** `maker_backfill (space_id PRIMARY KEY, shared_at, done_at)` lists the My Works others had been
  added to when migration 0053 ran, found in the audit log. The same migration reads the makers of files moved there out of a
  team from that log (kept a year). Then `backfillMakers`, on the 15 minute cron, settles each space once (`settleMakers`), with
  what its owner had taken out of it to another space: the
  maker from the item's own events (the actor of its `created` or `synced` event, or the last move that changed whose it is,
  or by which somebody else took it out of a team: a move that left its owner, made by them or by nobody, may only be them
  bringing it back, so the event before it decides; the audit log's moves are read the same way),
  else `unknown` when the space had been shared for longer than events are kept. A space shared more recently has an event for
  everything anybody else did, so what none speaks of is the owner's. Until a space is settled, `MAKER` and `UNKNOWN` read the
  same events themselves, and a conversion or an ending settles it first. Its row `''` has the first run look for spaces shared
  between the migration and the code. Once all are done a run is one read of an empty index.
- **An account closing** whose My Work is still in the old form, with nobody else in it: what others made there is first given
  to them in the space's new form, and goes home from there as from any deleted team. The rest is purged.
- **Reading.** `scopesOfSpace('my_x')` is both scopes. A person's own scopes are `p:<id>` and their own space's.
- **Writing.** Every write that can leave a row in the old form ends its batch with `settleOwnSpace`, which gives such a
  row its owner's own space when they have one. So no new old-form row is ever made for a converted person, whichever
  route or race made it.
- **Delegates.** An app acting for an account reaches that account's own space by the pointer, whether or not it named
  it in `X-Index-Teams`. A removal moves the pointer before it ends access.

## media (migration 0011)

- `images.owner` `x` becomes `team:my_x` (`left:x`, `left:team:my_x`); `library_items` `personal`/`x` becomes
  `team`/`my_x`. Both get `private_to = x`, and a list or a lookup by hash for anyone else leaves those out.
- **Opening** (`openGallery`) clears `private_to` on the person's rows in the space they are converted to, let-go pictures
  included. Accounts' cron asks for it (`own-spaces/galleries.ts`), 50 a run: each open own space every service has taken,
  again a day after the last time. `own_space.gallery_told_at` is when its person was emailed, claimed before the send and
  cleared when it fails; `gallery_opened_at` is when it was last opened (accounts migration 0040). One opened before never
  waits for an email again: whoever added somebody since was told by the warning. A put-back leaves an opened row where it is.
- A guest's `guest:<hash>` galleries are not converted.
- `x` and `team:my_x` are one gallery to picture moves and to a room's picture check.

## subscription (migration 0005)

- `p:x` becomes `t:my_x` in `subscriptions`, `stripe_customers`, `subscription_payers`, `gauge_entries`,
  `spend_counters`, `item_usage` and `team_requests`; where both exist, counts are added.
- `p:x` in a request is the person's own space; `t:my_x` is that space, kept under `p:x` until converted. The answer
  names the owner that was asked for.
- After the rows, the job sets the Stripe subscription's `metadata.owner`. A webhook naming `p:x` is read as `t:my_x`.
- `t:my_guest_…` is a guest's: no plan, no meter.

## drive

No change of address: a sync is found by `my_<accountId>`, before and after.

## The apps

- **A file's room keeps the real space**, as the last grant named it. A grant that names none never takes the name off
  `my_<owner>` again: a grant signed before the conversion must not make someone taken out of that space its owner.
  Taking the name is no move: no push, count, picture or Community check follows it.
- **An answer to a person** names no space for a file in their own, its id to anyone else in it, and none to anyone
  outside `my_<id>`, since that id names a person (`redactItemForReader`). A list of someone's teams leaves their own out.
  Who is in it is their token's claim, or the grant on the request when no share link gave it (`teamsWithGrant`), so
  somebody added since their token was minted is told as well.
- **A space's people** (`GET /api/teams/:id/members`, every app) go to somebody accounts has as joined to it now, whatever
  their token says, or who entered it as its organisation's admin. Anyone else hears `404 team_not_found`.
- **Who is told of a file** is who accounts says is in its space now. A `my_<id>` accounts has no record of is that person
  alone. While accounts can't say, nobody is told.
- **Closing an account** in an app deletes no file there once the claim names an own space: the index does it, as it is
  told which spaces go.

## The job

In accounts, on its 15-minute cron, under a lease. One account at a time; guests five at a time, 600 a run at most
(a Worker may wait for six answers at once and make 10,000 requests):

1. **make** the space, its admin and its pointer. The person's tokens name it from now on.
2. **wait** until every token minted before step 1 has run out (15 minutes and a margin), so no request can come from
   someone whose token doesn't name the space.
3. **count** in the index and media.
4. **media**, **index**, **media** again (a picture added between the two), **subscription**.
5. **count** again and compare. The same: done. Different: `put_back` everywhere, the switch goes off, an error is logged.
   Guests under way beside it finish, and no more start.

A crash at any point leaves the row at its last finished step, and the next run goes on from there.
