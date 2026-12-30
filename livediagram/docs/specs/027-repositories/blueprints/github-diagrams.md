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

- `DocumentRoom` SQLite, a new schema step: `github_keep` (at most one row) and `github_text` (`kind` `main`, `base` or `review`, `seq`,
  `data`; chunks of `SNAPSHOT_CHUNK_CHARS`). `main` is the file last read, `base` what the edit started from, `review` what the pull request holds.
- `PersonStore` SQLite, a new schema step: `github_identity` (one row: login, sealed tokens, expiry), `github_states` (hash, kind, return, expiry)
  and `github_installations` (the ones this person connected).
- `GithubInstallation`, a new SQLite Durable Object class, one per installation id: `connections`, `repositories`, `documents`
  (what each repository keeps and why one didn't lock), `jobs` (one row per repository, due time and attempts) and `deliveries` (ids for 3 days).

No KV: liveplanner's reverse index is not needed, since a delivery names its installation.

## Doors

| Door                                                                      | Who                                           | Does                                                                                                                        |
| ------------------------------------------------------------------------- | --------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `POST /api/github/webhook`                                                | GitHub, signed                                | Queues a sync for `push` to the default branch, `pull_request`, `installation` and `installation_repositories`; answers 202 |
| `GET /api/github/callback`                                                | The browser that started                      | Spends the state, exchanges the code, keeps the sign-in, saves the connection; back to the diagram with `#github=<outcome>` |
| `GET /api/github`                                                         | A signed-in person                            | `{ enabled, login, connections }`                                                                                           |
| `POST /api/github/connect`, `POST /api/github/sign-in`                    | A signed-in person                            | `{ url }` and the state's cookie                                                                                            |
| `DELETE /api/github/connections/<installation id>`                        | The person who connected                      | Disconnects                                                                                                                 |
| `GET /api/documents/<id>/github`                                          | Anyone who may read the diagram               | The state as they may see it                                                                                                |
| `POST /api/documents/<id>/github/unlock`, `/lock` `{ title }`, `/release` | An Editor of the whole diagram, never a token | The moves                                                                                                                   |

Refusals of the moves, as `{ error, message }`: `github_sign_in` 409, `github_no_push` 403, `github_unavailable` 503, `github_held` 409,
`github_file_problem` 409, `github_not_holder` 409, `github_busy` 409, `kept_in_github` 423.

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
`document_tabs`, or sets `document.presentation`, throws `KeptInGithubError`. `room.keepEnv()` is the unguarded one, given to: the comment routes, the
holder's requests while Editing, the sync, `anonymise` and the title door. The route maps the throw to 423, and refuses a content route before running it so no side effect happens first.

## Writing the file

The base file's JSON is read, each unchanged tab kept byte for byte with its sync record, and each changed tab written as the CLI writes it, with
comments removed. So the pull request's diff is the change alone.

The branch is `livediagram/<file slug>-<8 hex of the document id and unlock time>`, so a retry after a lost answer finds its own branch and pull request.
