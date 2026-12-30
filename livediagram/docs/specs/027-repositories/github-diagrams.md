# Diagrams kept in GitHub

A repository can be **in charge** of some of its diagrams. In livediagram such a diagram is locked: everyone who may
open it still reads it and comments on it, and nobody edits it. Someone who can push to the repository **unlocks** it,
edits it, and **locks** it again, which opens a pull request. livediagram never pushes to the default branch, so a change
is always reviewed where the code is.

Every other diagram keeps livediagram as its single source of truth ([Repository link](repository-link.md)).

Built Option 1, the badge, from the canvas <https://claude.ai/artifact/PZYHUpqDXUaBAKRiVwNA6h>.

## When a diagram is locked

All of these hold, checked again on every sync:

1. The repository's `livediagram.toml`, at the root of its default branch, says so and covers the diagram:

   ```toml
   [mirror]
   level = "files"
   in_charge = true      # the repository is in charge of these diagrams: they lock in livediagram
   ```

   `in_charge` needs `level = "files"`. Without it, or `false`, nothing locks and everything works as before. The file's
   `host`, when it names one, is this livediagram.

2. The livediagram GitHub App is connected for that repository.
3. **The person who connected it may manage the diagram now**: they own it, or are in the team that owns it. A share
   link is never enough. A diagram they may not manage is left alone and listed as **Can't Be Managed**.
4. The repository holds one mirror file for it, `<name>.livediagram.json`, that livediagram can read. A diagram with no file yet
   is not locked: `livediagram sync` writes its first one.
5. It shares no tab with another diagram: an edit there would change this one behind the repository's back.

The first repository to lock a diagram keeps it; another one listing it is told so. Guest and Offline Mode diagrams have
no owner's account or no History, so they can't be kept in GitHub.

Only the link file at the repository's root counts. One in a subdirectory still works for the CLI.

## States

One row per diagram in its own Durable Object says where it stands. "Main" is the repository's default branch, whatever
its name.

| State        | What people see                          | Who may edit |
| ------------ | ---------------------------------------- | ------------ |
| Not kept     | An ordinary diagram                      | Its editors  |
| Locked       | Main's version                           | Nobody       |
| Editing      | The holder's edits, live                 | The holder   |
| In review    | The edited version, marked In Review     | Nobody       |
| Clash        | The edited version, marked Clash         | Nobody       |
| File problem | The last good version, and what is wrong | Nobody       |

Merged and closed are moments, not states: each ends a review and leaves the diagram Locked. Disconnected is Not kept.

| From             | To                                             | Caused by                                                                                                                                                                                                                                                      | Content                                 |
| ---------------- | ---------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------- |
| Not kept         | Locked                                         | A sync finding every rule above true                                                                                                                                                                                                                           | Main's version, if it differs           |
| Locked           | Editing                                        | **Unlock**: an Editor of the whole diagram who can push, checked with GitHub then                                                                                                                                                                              | None; main is read again first          |
| In review, Clash | Editing                                        | **Unlock**, as above                                                                                                                                                                                                                                           | None                                    |
| Editing          | Locked                                         | **Lock** by the holder with nothing changed and no pull request waiting                                                                                                                                                                                        | None                                    |
| Editing          | In review                                      | **Lock** by the holder: a pull request is opened, or the waiting one updated                                                                                                                                                                                   | None                                    |
| Editing          | Locked, or In review when a pull request waits | **Give Up** by the holder, or an hour with no activity from them                                                                                                                                                                                               | Main's version, or the pull request's   |
| In review, Clash | Locked                                         | **Merged** or **closed** on GitHub                                                                                                                                                                                                                             | Main's version                          |
| In review        | Clash                                          | GitHub says the pull request conflicts                                                                                                                                                                                                                         | None                                    |
| Clash            | In review                                      | GitHub says it no longer does                                                                                                                                                                                                                                  | The pull request's version, if it moved |
| Locked           | Locked                                         | The file changed on main                                                                                                                                                                                                                                       | Main's version                          |
| Locked           | File problem                                   | The file on main is unreadable, deleted, or one of two for this diagram                                                                                                                                                                                        | None                                    |
| File problem     | Locked                                         | The file reads again                                                                                                                                                                                                                                           | Main's version, if it differs           |
| Any              | Not kept                                       | Taken out of `livediagram.toml` on main; `in_charge` removed; the link file deleted; **Disconnect** by the person who connected; the App removed, suspended or its access to the repository removed; the person who connected may no longer manage the diagram | None: it stays as it is                 |

- While someone is editing, a sync changes no content. A change on main is noted ("Main changed too").
- `livediagram.toml` that can't be read, GitHub or the index not answering: nothing moves, and it is tried again.
- A move not in this table is refused.

## No lost work

- **Every replacement leaves a version in [History](../013-workspace/snapshots.md) first**, named for its cause. If that version can't be
  taken (a diagram over the size cap), the content is not replaced and the diagram says why.
- **Webhooks only say "look again".** Every sync reads main's head, the file and the pull request from GitHub, so a
  delivery that comes late, twice or out of order changes nothing by itself. Syncs of one installation run one at a time.
- **Versions are compared, never times.** The file by its git blob, main by its commit: a head older than the one already
  applied is ignored. Content that already matches is not written again.
- **The pull request starts from the version the edit started from**, so a file that changed on main meanwhile shows as
  a conflict in it, never as an overwrite. The branch is only ever moved forward; if someone else pushed to it, livediagram opens a
  new pull request instead of writing over their commit.
- Comments are livediagram's: they are never written to the file, never taken from it, and stay on their elements through
  every replacement.
- **History keeps** one "Before main changed" (the newest) and the last five versions holding edits that never merged, beside the
  versions people take themselves and never in place of one. The next Take Snapshot keeps the newest five of all of them, as ever.
- A diagram too large for History keeps its content: Give Up is refused with the reason, and an idle unlock stays held until someone else
  unlocks or the diagram gets smaller.
- A missed webhook is caught by an hourly check of each connected repository that keeps a diagram, and by every unlock.

## Unlocking and locking

- **One sign-in to GitHub per person**, before their first unlock. Connecting a repository counts.
- **Every unlock and every lock asks GitHub, as that person**, whether they can push. No, or no answer, changes nothing and says why.
- **One person holds it.** Others see who and since when, and may follow them. Their own API tokens edit as them while they hold it; a
  token can never unlock or lock.
- **An hour with no edit or presence from the holder** releases it. The edits go to History.
- **Lock** shows what changed and a title to edit. The pull request is opened with the person's own GitHub sign-in, so it is in their
  name and can do no more than they can. The commit changes the diagram's mirror file, its outline and its section of
  `INDEX.md`, and nothing else.
- The before and after pictures come from the repository's own [GitHub Action](repository-link.md#the-github-action), which an
  App-opened pull request runs like any other.
- While the pull request is being made, nobody edits, for at most two minutes. The editor waits for its last save first.
- **A pull request stays whoever opened it's.** Someone else who unlocks, edits and locks updates it, and their commit is in their name.
- A name changed in the Explorer is not a change by itself: locking with only that opens no pull request.

## In the editor

- **The badge**, left of Call and Share in the corner card, says where the diagram stands: Locked, Unlocked, _First name_ Is Editing, In Review, Clash
  or File Problem. Press it for the panel. A phone has no corner card, so there the badge is a glyph at the bottom left above the tabs, and the
  panel is a sheet. A diagram no repository keeps shows nothing.
- **The panel** has one screen per state: the file or pull request with its link, where the change stands (Locked, Editing, In Review, Merged), what
  changed, and the one thing to do next. **Lock and Open Pull Request** asks for a title, filled in from the change.
- Read only as for a Viewer, for everyone but the holder: no palette, undo or style. Comments, History, approvals, automations' page, sharing and
  Tools stay as the person's role has them.
- **A toast**, once per person's browser, says a pull request merged or closed, an idle hour locked it, or main changed; with **Open
  History** when edits went there.
- When the server replaces the content, an open editor loads it again.

## Read only, on the server

While a diagram is kept in GitHub, the only writes to its content are the holder's while Editing, and a sync's. The document's object
hands every caller a database that **refuses** any statement writing a tab, a tab's place or the deck; only the
comment endpoints, the holder and the sync are given one that doesn't. A path nobody thought of is refused, not let
through. A refusal is `423 { error: "kept_in_github", message, … }`.

| Write path                                                                             | While locked                                 |
| -------------------------------------------------------------------------------------- | -------------------------------------------- |
| Editor autosave: whole tab, tab delta, new tab, delete, rename, reorder, folders, deck | 423                                          |
| Create over an existing document (`POST /documents`)                                   | 423                                          |
| Agent changesets and their undo (API, MCP, CLI `push`, `apply`)                        | 423                                          |
| AI Draw, alt text written back, slides appended                                        | 423                                          |
| Q&A board, votes, responses, a Participant's content                                   | 423, or dropped in the room                  |
| Live collaboration (socket operations that change content)                             | Dropped                                      |
| Restore from History                                                                   | 423                                          |
| Automations: a rule's steps here, from another app, or by webhook                      | The step fails, and the Audit Trail says why |
| Connected tabs, View As Diagram, Send to Diagram                                       | Refused                                      |
| A tab shared into or out of it                                                         | Refused                                      |
| Action status on an element                                                            | 423                                          |
| Comments: add, reply, delete, resolve, reopen, and reactions through them              | **Allowed**                                  |
| Taking, naming and deleting a snapshot; presence; reads; exports; copies               | Allowed                                      |
| The name and folder in the Explorer, sharing, Trash, access                            | Allowed: they are filing, not content        |
| Removing a closed account's name; purge                                                | Allowed                                      |

A name changed in the Explorer goes into the file at the next lock. A trashed diagram keeps its lock and changes nothing until it is restored.

## Who sees and does what

|                                               | Owner or team            | Editor by link             | Participant              | Viewer                   |
| --------------------------------------------- | ------------------------ | -------------------------- | ------------------------ | ------------------------ |
| See that it is kept in GitHub, and its state  | Yes                      | Yes                        | Yes                      | Yes                      |
| See the repository, file and pull request     | Yes                      | Yes                        | Public repositories only | Public repositories only |
| Comment                                       | Yes                      | Yes                        | Yes                      | No                       |
| Unlock and lock, if GitHub says they can push | Yes                      | Yes, for the whole diagram | No                       | No                       |
| Lock it by connecting a repository            | Yes                      | No                         | No                       | No                       |
| Disconnect                                    | The person who connected | No                         | No                       | No                       |

A Community visitor and a workbench session see an ordinary read-only diagram.

## Connecting

Tools, Automate, **GitHub**, for a signed-in person. **Connect GitHub** signs them in on GitHub. Where the App is already installed, the
repositories it holds that they can push to connect at once; else GitHub asks which repositories to install it on. Only
repositories they can push to are connected. The page then lists each repository, its diagrams and their states. **Disconnect**
asks first and unlocks that person's diagrams; open pull requests stay open.

Several people may connect the same installation; each brings only the diagrams they may manage. A closed account is a disconnect.

## The App

livediagram's own GitHub App, separate from liveplanner's, which stays read only. The connection code is shared
(`packages/github-app`).

- **Permissions**: Contents read and write, Pull requests read and write, Metadata read. Nothing else: no Workflows, Actions, Administration or
  organisation permissions, so it can't change a workflow file.
- **Reading** uses an installation token asked for one repository and read-only, minted per sync, never stored.
- **Writing** only ever uses the person's own token. No code path writes with the App's own.
- **The person's token** and its refresh token are sealed (AES-GCM, bound to the person) in their own store, dropped on
  disconnect with nothing left to hold, on refusal by GitHub, and when the account closes. Never logged or returned.
- **Off** while any secret is absent: every door answers 404, nothing is shown, nothing locks.

## Hostile input

A repository's files, paths, branch names, commit messages and pull request text are untrusted.

- A webhook's signature is checked on its raw bytes, in constant time, before it is parsed.
- Mirror files are size-capped and pass the same structural checks as a browser's save. Images in them grant nothing: only images the
  diagram may already show are served. A comment in one is dropped. An action's assignee is dropped unless the diagram already held it.
- Only regular files under `mirror.dir` are read: no symbolic link, submodule or path with `..`.
- Names from GitHub are shown as text and cut to length. Links are built from the repository's name, never taken from a payload.
- Text from a diagram goes into a pull request inside code spans, so it can't mention anyone or add markup.

## Limits

| Constant                  | Value          | Why                                                                    |
| ------------------------- | -------------- | ---------------------------------------------------------------------- |
| `UNLOCK_IDLE_MS`          | 1 hour         | Settled by the owner                                                   |
| `LOCKING_MAX_MS`          | 2 minutes      | Longer than a slow GitHub, short enough that a crash frees the diagram |
| `REPOSITORY_RECHECK_MS`   | 1 hour         | A missed webhook heals; one read when nothing moved                    |
| `GITHUB_FILE_MAX_BYTES`   | 8 MB           | Several times our largest diagram                                      |
| `GITHUB_FILES_MAX`        | 200            | Mirror files read in a repository                                      |
| `GITHUB_REPOSITORIES_MAX` | 100            | Repositories an installation connects                                  |
| `GITHUB_CONNECTIONS_MAX`  | 20             | People who connect one installation                                    |
| `PULL_TITLE_MAX`          | 200 characters | GitHub's own limit is 256                                              |

## The CLI

With `in_charge` in the link file:

- `livediagram sync` leaves a kept diagram's mirror file as it is, whatever changed on either side, and never moves or removes it. It counts as
  `kept in GitHub`, and `link status` says `kept`. When a person changed the file by hand, its outline and `INDEX.md` follow it.
- A diagram in the Trash keeps its file, and the sync says so.
- With `images = true`, a sync saves no new images for a kept diagram, so the pull request's pictures draw them as placeholders.
- `livediagram push` and every editing command are refused with the reason, except as the person who has it unlocked.

A diagram another repository keeps is mirrored as usual by a link without `in_charge`. A CLI older than `in_charge` refuses `livediagram.toml` by naming the key.

## Observability and telemetry

- `[github-diagrams] sync | moved | refused | unlock | lock | webhook`, with ids, states and counts; never a token, a title, a path or content.
- Telemetry: category `Github`, actions `Connected`, `Disconnected`, `Unlocked`, `Locked` (`Opened`, `Updated` or `NoChange`), `GaveUp`, sent by
  the api, with no names.
