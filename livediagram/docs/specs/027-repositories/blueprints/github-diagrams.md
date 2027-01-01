# Diagrams kept in GitHub: blueprint

Implements [Diagrams kept in GitHub](../github-diagrams.md). Its state table is the contract; `keep-state.ts` is the one place it is
written in code.

## Modules

| Where                                          | Holds                                                                                                                                                                                                                                           |
| ---------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/github-app`                          | What liveplanner's and livediagram's Apps share: settings, the App's JWT and installation tokens, the OAuth exchange, signatures and refused networks, GitHub's hook ranges, id checks, the connect state's halves, and a fake GitHub for tests |
| `livediagram/packages/repository-link`         | The link file, the mirror, outline and index files, read and written, for the CLI and the api                                                                                                                                                   |
| `apps/api/src/github/`                         | The App's settings, its public doors, a person's routes, the REST calls, `GithubInstallation` and its sync                                                                                                                                      |
| `apps/api/src/document-room/github/`           | The diagram's row, its states, the guard, unlock, lock, release and what a sync applies                                                                                                                                                         |
| `apps/api/src/person-store/github-identity.ts` | A person's sealed GitHub sign-in and their pending connect states                                                                                                                                                                               |

## Storage

- `DocumentRoom` SQLite, a new schema step: `github_keep` (at most one row, its state as JSON) and `github_text` (`kind` `main`, `base` or `review`, `seq`,
  `data`; chunks of `SNAPSHOT_CHUNK_CHARS`). `main` is the file last read, `base` what the edit started from, `review` what the pull request holds.
- `PersonStore` SQLite, a new schema step: `github_identity` (one row: login, sealed tokens, expiry), `github_states` (hash, kind, return, expiry)
  and `github_installations` (the ones this person connected).
- `GithubInstallation`, a new SQLite Durable Object class, one per installation id: `connections`, `reach` (who may push to what), `repositories`, `files` (blob to
  diagram, so an unchanged file is not read again), `documents` (what each repository keeps and why one didn't lock), `jobs` (one row per repository, due time and attempts) and `deliveries` (ids for 3 days).

No KV: liveplanner's reverse index is not needed, since a delivery names its installation.

## Doors

| Door                                                                      | Who                                                                                    | Does                                                                                                                        |
| ------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `POST /api/github/webhook`                                                | GitHub, signed                                                                         | Queues a sync for `push` to the default branch, `pull_request`, `installation` and `installation_repositories`; answers 202 |
| `GET /api/github/callback`                                                | The browser that started                                                               | Spends the state, exchanges the code, keeps the sign-in, saves the connection; back to the diagram with `#github=<outcome>` |
| `GET /api/github?document=<id>`                                           | A signed-in person                                                                     | `{ login, connections, needsPro? }`; 404 with the App off                                                                   |
| `POST /api/github/connect`, `POST /api/github/sign-in`                    | A signed-in person                                                                     | `{ url }` and the state's cookie                                                                                            |
| `DELETE /api/github/connections/<installation id>`                        | The person who connected                                                               | Disconnects                                                                                                                 |
| `GET /api/documents/<id>/github`                                          | Anyone who may read the diagram                                                        | The state as they may see it                                                                                                |
| `POST /api/documents/<id>/github/unlock`, `/lock` `{ title }`, `/release` | An Editor of the whole diagram, never a token                                          | The moves                                                                                                                   |
| `POST /api/documents/<id>/github/late` `{ tabs, order?, presentation? }`  | An Editor of the whole diagram, signed in or not, never a token or a workbench session | `{ kept: "history" \| "same" \| "open" }`: what they had not saved, as a version in History                                 |

Refusals of the moves, as `{ error, message }`: `github_sign_in` 409, `github_no_push` 403, `github_unavailable` 503, `github_held` 409,
`github_file_problem` 409, `github_not_holder` 409, `github_busy` 409, `github_needs_pro` 403 (a lock in a space gone to Free), `github_refused` 502 (GitHub said no to the write itself), `kept_in_github` 423.
The late door's: `github_late` 409 (over a day, or the count is full) or 413 (too large).

`GET /api/capabilities` says `githubEnabled`, so the editor offers the GitHub page only where there is an App. A document's own read carries `github: { state }`.

## The connect trip

`POST /connect` goes to GitHub's sign-in page. The callback with no `installation_id` reads the person's installations and connects each that holds a repository they can push
to; with none it goes on to `/apps/<slug>/installations/new` with a fresh state. The App needs **Request user authorization (OAuth) during
installation**, so the install page also ends at the callback with a code. A state is 43 random characters, single use, stored as a hash beside the
hash of a binder; the cookie `ld_github_<state hash>` holds the binder and the person. The return path is `/` or `/document/<id>`, nothing else.

## A sync

`GithubInstallation.alarm` takes due jobs one at a time:

1. Read each waiting pull request, **then** main's head, so a merge seen as merged is in the head read after it. A merged pull request whose head's file is
   not on main yet is asked again up to 3 times before main is believed.
2. Head unchanged and no pull request moved: done, one call.
3. Read the root tree for `livediagram.toml`, then the tree at `mirror.dir`, then only the blobs whose sha is new.
4. For each diagram listed or locked: the connector's access at the index, then its space's tier, then `DocumentRoom.githubSync(facts)`.
5. A failure keeps everything and retries after 30 s, doubling to an hour.
6. A look asked for while the same repository's pass runs is asked again when it ends, so what the pass writes last can't forget it.

`githubSync` runs on the room's own GitHub queue, one at a time with unlock, lock and release.

## Pro

- `keep-tier.ts` answers whether the payer of a diagram (`itemPayerScope` of the owner and team in the index's grant) has `githubDiagrams`: `true` with Pro off,
  `null` when the service can't say (`confirmedEntitlement`), which fails that diagram's turn like an index that doesn't answer, unless it is
  already kept: that one is synced as before. Each sync asks once a payer,
  and drops what the isolate remembered first, so an upgrade a moment ago counts.
- `false` releases a kept diagram (`githubRelease`) and stores it with the reason `needs_pro` and the space (`documents.space`), so the repository is still read every hour.
- A diagram that didn't lock is named for the person it belongs to from the index (`nameOf`), whatever the reason; nobody else's page names it.
- `connect-tier.ts` answers which space needs Pro before a person may connect from a diagram (`connectNeedsPro`): the diagram's payer when the
  index's grant puts it in their own space or a team of theirs (`ConnectorAccess.spaceOf`), else `p:<person>`; `null` when they may, with Pro
  off, and when the index or the service can't say. `GET /api/github` sends it as `needsPro` for the page's `?document=`; `POST /connect` refuses on
  it, and the callback asks again before it exchanges the code. Both take the diagram from `returnTo`, which is where Connect was pressed.
- `/lock` asks the diagram's payer before anything goes to GitHub, and has its repository looked at again in `SYNC_SOON_MS` (`RoomGithub.lookAgain`).
- `GithubConnect.tsx` draws Connect or the offer (`useItemTier`, `TierOfferButton`), and reads the page again through `useTierReread`.
- `GithubInstallation.view` queues a look at each repository with a `needs_pro` diagram, at most once a minute (`TIER_RECHECK_MS`). The page reads
  again once, after `GITHUB_TIER_MS`.

## The guard

`room.requireEnv()` hands out a `DOCUMENT_DB` whose every statement is checked while the row stands: one that inserts, updates or deletes `tabs` or
`document_tabs`, or sets `document.presentation`, throws `KeptInGithubError`. `keepEnvOf(room)` is the unguarded one, given to: the comment routes, the
sync, `anonymise` and the title door. `holderEnvOf(room, person)` is the holder's, which asks on every statement whether they still hold it. An action's
status and assignee are the diagram's own people's: a file never brings a new one in. The route maps the throw to 423, and refuses a content route before running it so no side effect happens first.

## Unsaved when it locks

- `KeepStore.set` stamps `shutAt` on the row whenever it moves from someone editing to nobody (`shutsOut`); `late` lists the versions kept since.
- `keep-late.ts` takes the edits in the diagram's turn, or at once while a pull request is being made. It runs on `requireEnv()`, the guarded
  database: only a snapshot and the row are written. Tabs pass the checks of a whole-tab save (`isValidTab`, the size caps, `lockTabWrite`, hidden
  people put back), stand in for the stored ones, and the text is read back before it is kept. The same content keeps nothing (`same`); a person not
  shut out gets `open`.
- In the editor, `github-keep-store.ts` tells `onBeforeGithubShut` just before any flip from open to shut, so every way of locking comes
  through one place. `useLateEdits` then runs `settleWork` (`lib/settle-work.ts`), compares the tabs and the deck with what was last saved, posts it, puts
  the stored diagram back and says the outcome.
- A dialog with a Save registers what it holds with `useSettle` (`@liveworkspace/workbench/lib/settle`): it saves, or answers with its words. New
  dialogs that hold typed text do the same.
- A page about to load again (close code 4009, or a fenced save) waits through `onBeforeRevertReload` (`@liveworkspace/snapshots/client`), and leaves the
  outcome in `sessionStorage` to be said after. The post carries no generation, since it comes from the older copy and writes none of it.
- A 423 from any call makes the page read where the diagram stands, so a first lock it never heard of is found by its next save.
- `useTabDrafts` hands a draft to `whileShut` instead of the screen while the diagram is shut.

## Writing the file

The base file's JSON is read, each unchanged tab kept byte for byte with its sync record, and each changed tab written as the CLI writes it, with
comments removed. So the pull request's diff is the change alone.

The branch is `livediagram/<file slug>-<8 hex of the document id and unlock time>`, so a retry after a lost answer finds its own branch and pull request.

## The App's settings going missing

`KeepStore.get()` answers null with any setting absent, so nothing is locked and people may edit. The row is marked `unsure`; the first sync after the settings
come back compares the content with the file and keeps any difference in History ("GitHub-off edits") before main's version goes in.

## The editor

- `apps/editor/lib/github-keep-store.ts` holds each open diagram's state. Its load fills the state, so the first paint is already read only; `useGithubKeepSync` reads
  the rest, and again on the room op `github-keep-changed` and on every rejoin.
- `useEditorCollaboration` lowers the level to `view` while `githubShut`; `sessionLevel` is the person's own, for History, approvals and
  automations. `can.comment` is apart from `can.takePart`, so comments stay open.
- `apps/editor/components/github/`: the badge (light, in the first load), the panel and the GitHub page (loaded when opened), the moves, the toasts.
- `unchanged` in the view compares with what the edit started from, which is what a lock sends; `changes` compares with main.

## Trying it locally

No App is needed. `corepack pnpm --filter @livediagram/api fake-github --env <file> --app <router origin>` serves a GitHub on port 3850 whose repository is made from a folder with a
`livediagram.toml` (this one's by default), and writes throwaway settings for `wrangler dev --env-file <file>`. Its pages merge and close pull requests, change, break
or delete a file on main, take push access away, lose webhooks and take GitHub down. The api takes `GITHUB_API_URL` and `GITHUB_WEB_URL` only when `APP_BASE_URL`
is localhost, so a deployed Worker never sends a token anywhere but GitHub.
