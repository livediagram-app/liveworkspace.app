# Blueprint: ending a space, and the default space

What [ending-a-space.md](../ending-a-space.md) needs of each service.

## The pointer never dangles

`own_space.space_id` ([own-space.md](own-space.md)) always names a space that is the person's alone to use: the one they are
in, or an id **reserved** for them that no `team` row has yet. When a person leaves, is removed from or loses the space it
names, the same batch points it at a new random id. So:

- nothing written for them can land in a space they have left, in any service, however late it is;
- "they have no space of their own" is: a row in `own_space`, and no `team` with its id;
- **making it** is inserting that `team` and their `admin` row under the id every service already knows. No service is told
  anything then, and no token need name it.

`teams/own-space.ts`: `HAS_ANOTHER_SPACE(person, team)` is the last-space rule in SQL, and `MAY_LOSE` the same for somebody
who may not be in it at all. `pointAwayStatement(team)` moves the pointer of whoever has it there and is no longer in it. `spacesForThoseWithNone(who)`
makes the space of each of `who` that has none at all; `makeOwnSpaces(ids)` makes it for people due files, other spaces or not.

## accounts (migration 0038)

- `default_space (person_id PRIMARY KEY, space_id, chosen_at)`: no row is their own. A row naming a space they aren't in, or
  no row and no own space, is **to be asked**.
- `space_end (space_id PRIMARY KEY, person_id, choice, to_space, ticket, files, ended_at, done_at)`: what its person chose
  for the files they made, written in the batch that deletes the space.

**Deleting** (`deleteTeam`, `DELETE /api/account/teams/:id { files?, to?, count?, unknown?, defaultSpaceId? }`) is one batch. Its one
`UPDATE team` carries every rule: still open, the actor still runs it, isn't losing their last space, the space is whose it
was read to be and converted, and `to` is a space they are in. Everything after it holds only if it landed. Refusals:
`last_space`, `own_space_not_ready`, `400 files_choice_required`, `400 space_invalid`, `409 files_changed { files, unknown }`,
`503 files_unavailable`.

**Leaving and removing** (`removeMember`): the `UPDATE team_member` carries `HAS_ANOTHER_SPACE` for someone leaving, beside
`KEEPS_AN_ADMIN`; then the pointer, then a space for someone removed who has none.

**Closing an account** (`leaveAllTeams`) is set-based: the spaces nobody else is joined to close, each other one with no
other admin gets the longest-standing member as one, and the person's rows go, each statement reading who is in it as it
runs. A My Work not converted yet with others in it fails the batch, and is converted first (`readyToClose`).

**The routes**

| Route                                               | Effect                                                                                                      |
| --------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `GET /api/account/teams`                            | also `noOwn` (converted, with no space of their own) and `defaultSpace: { id, ask }` (`id` null: their own) |
| `PUT /api/account/default-space { spaceId }`        | null or `personal`: their own (`409 no_own_space` with none). `404 not_found` for one they aren't in        |
| `POST /api/account/index/new-file-space { userId }` | `{ spaceId, ask, own }`: the default space now. `spaceId` null: their own. `own` null: none                 |
| `POST /api/account/index/own-spaces { ids }`        | makes what is missing, and answers `{ people: [{ personId, spaceId }] }` for those converted                |
| `POST /api/account/index/teams-deleted { ids }`     | each also `end: { personId, choice, to, ticket }` until `done_at`. An id reserved for someone is made       |

`POST /api/account/index/spaces-ended { ids }` sets `space_end.done_at`: the index has nothing of them left to do.

`to` is answered only while its space is open and they are in it: the files otherwise go home.

## index (migration 0052)

- `space_end_lists (ticket PRIMARY KEY, space_id, person_id, asked_at)` and `space_end_items (ticket, item_id)`: the files
  counted for a delete for good. `POST /internal/space-end { spaceId, personId, count, unknown }` (accounts' key) writes them in
  one batch, only while there are exactly `count` of them, `unknown` of those with a maker nobody knows (`UNKNOWN`; not sent is
  0), and answers `{ ticket }` or `409 files_changed { files, unknown }`. **One list a
  request**: an overlapping or refused one writes its own or nothing, and never touches the list another is using. A list
  nobody agreed to goes in a week.
- `space_ends (space_id PRIMARY KEY, person_id, asked_at)`: a space whose ending is under way.
- `GET /spaces/:id/ending`: `{ mine, others, unknown }` for the dialog, for someone in the space; `unknown` of `mine` may be
  other people's. It and the list leave out a file another account made (`MAKER`, [own-space.md](own-space.md)). An ending
  begins with `settleMakers`, for a space whose makers the cron has not reached.
- **`returnTeamsWork`** does the choice first, for a space accounts says has ended with one:
  - `delete`: the items on the ticket's own list, while still that person's and in the space, go as a permanent delete
    does (a tombstone each, and the passes of their connected tabs), 200 a batch. One that has left the space since keeps
    everything. A ticket that isn't there deletes nothing.
  - `move`: other people's files go home first; then one batch moves the person's (and those of closed accounts) with
    the folders they are in, an event each. Each of its batches ends with `settleOwnSpace`, as an ordinary move's does, so
    what goes into a My Work that is converted at that moment takes the new form.
  - What is left goes home. Before anything goes to a person, `own-spaces` has said where theirs is.
  - A move takes the space's own scopes and whatever is left in the old form, never `a:<person>`, which is in no space.
- Then media is told (`POST /internal/own-space`, `op: 'end'`); `keepWithinReach` has accounts make the person a space of
  their own if `a:<person>` holds anything (or something was filed under the one reserved for them); accounts is told it is
  over (`spaces-ended`), whether a request or the cron finished it; and the rows here go. Each step may be repeated, and one
  that isn't answered leaves the rest to the cron. Accounts also tells the index that the
  space is no longer the person's own (`convert`), and that may arrive first: it says `ending: true` while `space_end` has a
  row of theirs not done, and the index then leaves `keepWithinReach` to the ending. Without it, a file about to be deleted
  for good had an empty space made to hold it.
- **`newFilePlace`** (`new-file-place.ts`) is the one place that decides where a file goes when nothing says: `POST /items`,
  `POST /items/:id/copy` through a link and `POST /kits`. `ask: true` in the body is a page that can
  ask: `409 pick_default_space` when accounts says to. The top of the person's own space, named on purpose, asks accounts
  too once they are converted: it says whether they are still in it. Any other place named asks nothing.
- **`ownPlace`** (the same file) is for a file that was theirs alone until now: one synced from a browser (`synced: true`) that
  names no place, and the migration's handoff. It is `haveOwnSpace`, then their own, never their default.
- **`haveOwnSpace`** (`own-spaces.ts`) runs before something is put in a person's own space on purpose (a move, a folder made
  there, `ownPlace`): somebody with none has one made, and it is the one named. It asks accounts each time for someone
  converted, as their token and this index may still name one they have left. While accounts can't answer, the id kept here
  stands.
- An app acting for a person that names a folder alone makes the file in that folder's space, once accounts says the person
  is in it: how a kit's parts land beside each other in any space.

## media

`op: 'end'` with `spaceId` and `to`:

- First, each row `private_to` somebody else goes to that person's own gallery and Library, and stays theirs alone.
- The person's Library items and the pictures of the space's gallery move to `to`, `private_to` them. A row already private
  keeps its person (`COALESCE`).
- With `to` null, what only they saw is marked `private_to = 'deleted'`, which is nobody's id: it is in no list, no lookup by
  hash and no answer about who owns it, and the deleted teams' daily run takes it once nothing places it.

## The page

`@liveworkspace/ui/own-space` holds `none` (no space of their own) and the default. A page with none draws no row for one, and
My Work's address opens the default space. `DeleteSpaceDialog` and `LeaveSpaceDialog` load when they open, and so does
`PickSpaceDialog`, which `askDefaultSpace` opens for whichever create was answered `pick_default_space`, and then tries it
again (`@liveworkspace/index-client`, `pickSpace`). `useRootPlace` (`explorer/root-place.ts`) is where New on a space's own page
puts a file. The list of spaces to choose between, and who sees into each, is `@liveworkspace/ui/space-choice` and
`space-choices`, for the dialogs and Settings alike.

## Tests

| Test                                             | Pins                                                                                                   |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------------ |
| `apps/accounts/src/teams/ending.test.ts`         | the last-space rule and every role; overlapping leaves, removals, deletions, closings and conversions  |
| `apps/accounts/src/teams/default-space.test.ts`  | the default, who is asked, their own before the longest-standing                                       |
| `apps/index/src/space-end.test.ts`               | the count, the ticket, both choices, a stop at every step, nobody else's file touched                  |
| `apps/index/src/makers.test.ts`                  | who made each file, 31 days on; every move; the files from before, twice; accounts that close; plans   |
| `apps/index/src/new-file-place.test.ts`          | every way in with nothing named                                                                        |
| `apps/accounts/test/own-space/ending.test.ts`    | the whole of it over the real accounts, index, media and subscription, stopped at each step            |
| `apps/accounts/test/own-space/stories.test.ts`   | whole stories over the real services: whose each file is after, who opens it, and that none is missing |
| `packages/explorer/src/teams/ending/*.test.tsx`  | the dialogs' words, states and keyboard; no space of their own; New on a space's page                  |
| `packages/explorer/src/default-space/*.test.tsx` | the question asked as a file is made                                                                   |
