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

| Door                                                                      | Who                                           | Does                                                                                                                        |
| ------------------------------------------------------------------------- | --------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `POST /api/github/webhook`                                                | GitHub, signed                                | Queues a sync for `push` to the default branch, `pull_request`, `installation` and `installation_repositories`; answers 202 |
| `GET /api/github/callback`                                                | The browser that started                      | Spends the state, exchanges the code, keeps the sign-in, saves the connection; back to the diagram with `#github=<outcome>` |
| `GET /api/github`                                                         | A signed-in person                            | `{ login, connections }`; 404 with the App off                                                                              |
| `POST /api/github/connect`, `POST /api/github/sign-in`                    | A signed-in person                            | `{ url }` and the state's cookie                                                                                            |
| `DELETE /api/github/connections/<installation id>`                        | The person who connected                      | Disconnects                                                                                                                 |
| `GET /api/documents/<id>/github`                                          | Anyone who may read the diagram               | The state as they may see it                                                                                                |
| `POST /api/documents/<id>/github/unlock`, `/lock` `{ title }`, `/release` | An Editor of the whole diagram, never a token | The moves                                                                                                                   |

Refusals of the moves, as `{ error, message }`: `github_sign_in` 409, `github_no_push` 403, `github_unavailable` 503, `github_held` 409,
`github_file_problem` 409, `github_not_holder` 409, `github_busy` 409, `github_refused` 502 (GitHub said no to the write itself), `kept_in_github` 423.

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
4. For each diagram listed or locked: the connector's access at the index, then `DocumentRoom.githubSync(facts)`.
5. A failure keeps everything and retries after 30 s, doubling to an hour.

`githubSync` runs on the room's own GitHub queue, one at a time with unlock, lock and release.

## The guard

`room.requireEnv()` hands out a `DOCUMENT_DB` whose every statement is checked while the row stands: one that inserts, updates or deletes `tabs` or
`document_tabs`, or sets `document.presentation`, throws `KeptInGithubError`. `keepEnvOf(room)` is the unguarded one, given to: the comment routes, the
sync, `anonymise` and the title door. `holderEnvOf(room, person)` is the holder's, which asks on every statement whether they still hold it. An action's
status and assignee are the diagram's own people's: a file never brings a new one in. The route maps the throw to 423, and refuses a content route before running it so no side effect happens first.

## Writing the file

The base file's JSON is read, each unchanged tab kept byte for byte with its sync record, and each changed tab written as the CLI writes it, with
comments removed. So the pull request's diff is the change alone.

The branch is `livediagram/<file slug>-<8 hex of the document id and unlock time>`, so a retry after a lost answer finds its own branch and pull request.

## The App's settings going missing

`KeepStore.get()` answers null with any setting absent, so nothing is locked and people may edit. The row is marked `unsure`; the first sync after the settings
come back compares the content with the file and keeps any difference in History ("Edits made while GitHub was off") before main's version goes in.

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
