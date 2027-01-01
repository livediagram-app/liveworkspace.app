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
6. **The space it is in has Pro**, where the deployment has Pro on ([Pro](#pro)).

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

| From             | To                                             | Caused by                                                                                                                                                                                                                                                                                   | Content                                 |
| ---------------- | ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------- |
| Not kept         | Locked                                         | A sync finding every rule above true                                                                                                                                                                                                                                                        | Main's version, if it differs           |
| Locked           | Editing                                        | **Unlock**: an Editor of the whole diagram who can push, checked with GitHub then                                                                                                                                                                                                           | None; main is read again first          |
| In review, Clash | Editing                                        | **Unlock**, as above                                                                                                                                                                                                                                                                        | None                                    |
| Editing          | Locked                                         | **Lock** by the holder with nothing changed and no pull request waiting                                                                                                                                                                                                                     | None                                    |
| Editing          | In review                                      | **Lock** by the holder: a pull request is opened, or the waiting one updated                                                                                                                                                                                                                | None                                    |
| Editing          | Locked, or In review when a pull request waits | **Give Up** by the holder, or an hour with no activity from them                                                                                                                                                                                                                            | Main's version, or the pull request's   |
| In review, Clash | Locked                                         | **Merged** or **closed** on GitHub                                                                                                                                                                                                                                                          | Main's version                          |
| In review        | Clash                                          | GitHub says the pull request conflicts                                                                                                                                                                                                                                                      | None                                    |
| Clash            | In review                                      | GitHub says it no longer does                                                                                                                                                                                                                                                               | The pull request's version, if it moved |
| Locked           | Locked                                         | The file changed on main                                                                                                                                                                                                                                                                    | Main's version                          |
| Locked           | File problem                                   | The file on main is unreadable, deleted, or one of two for this diagram                                                                                                                                                                                                                     | None                                    |
| File problem     | Locked                                         | The file reads again                                                                                                                                                                                                                                                                        | Main's version, if it differs           |
| Any              | Not kept                                       | Taken out of `livediagram.toml` on main; `in_charge` removed; the link file deleted; **Disconnect** by the person who connected; the App removed, suspended or its access to the repository removed; the person who connected may no longer manage the diagram; its space no longer has Pro | None: it stays as it is                 |

- While someone is editing, a sync changes no content. A change on main is noted ("Main changed too").
- `livediagram.toml` that can't be read, GitHub or the index not answering: nothing moves, and it is tried again.
- A move not in this table is refused.

## No lost work

- **Every replacement leaves a version in [History](../013-workspace/snapshots.md) first**, named for its cause. If that version can't be
  taken (a diagram over the size cap), the content is not replaced and the diagram says why. A version carries the name of the person whose
  edits it holds, where that is known, and GitHub's for a change made in the repository; never a repository, a branch, a file or a pull request.
- **Webhooks only say "look again".** Every sync reads main's head, the file and the pull request from GitHub, so a
  delivery that comes late, twice or out of order changes nothing by itself. Syncs of one installation run one at a time, and a delivery that comes
  while one runs is looked at again when it ends.
- **Versions are compared, never times.** The file by its git blob, main by its commit: a head older than the one already
  applied is ignored. Content that already matches is not written again.
- **The pull request starts from the version the edit started from**, so a file that changed on main meanwhile shows as
  a conflict in it, never as an overwrite. The branch is only ever moved forward; if someone else pushed to it, livediagram opens a
  new pull request instead of writing over their commit.
- Comments are livediagram's: they are never written to the file, never taken from it, and stay on their elements through
  every replacement.
- **History keeps** one Old GitHub version (the newest) and the last five versions holding edits that never merged, beside the
  versions people take themselves and never in place of one. The next Take Snapshot keeps the newest five of all of them, as ever.
- A diagram too large for History keeps its content: Give Up is refused with the reason, and an idle unlock stays held until someone else
  unlocks or the diagram gets smaller.
- A missed webhook is caught by an hourly check of each connected repository that keeps a diagram, and by every unlock.

### The versions' names

Short enough to read whole in the panel, with the telling word first:

| Name               | Holds                                                                   |
| ------------------ | ----------------------------------------------------------------------- |
| Pre-GitHub version | The diagram before a repository first locked it, where main's differed  |
| Old GitHub version | Main's version before the last change to it there                       |
| Pre-merge version  | What was in review, where the merge brought something else              |
| Old review version | The pull request's version before someone else pushed to it             |
| Unmerged edits     | What was in review when the pull request closed                         |
| Given up edits     | What the holder gave up                                                 |
| Left open edits    | What the holder had when an idle hour, or a closed account, released it |
| GitHub-off edits   | Edits made while the App's settings were missing                        |
| Unsaved edits      | What somebody had not saved when it locked (below)                      |

### Unsaved when it locks

A diagram can lock under someone with it open: the first lock, Give Up or a lock from another tab, the idle hour, the other end of a lost
connection, a merge or a close. **Nothing they had in hand is lost without a word**, and the diagram still matches the repository.

- Before the editor shuts, it settles what is in hand: a drag is released where the pointer is, a path being drawn is finished, and every open
  editor (a label, a table cell, a note, a slide's name or notes, a tab's name) commits what it holds. A dialog
  that waits for Save (code, a link, a quiz, a description, an outline) is saved. One that can't be (it is missing something, text not imported
  yet, an action, which would tell the person it is for) has its words offered to **copy**.
- What the server had not saved goes to **History**, as **Unsaved edits**, in that person's name. **It never goes into the diagram.** The door
  that takes it runs on the guarded database like every other, so it could not write content if it tried.
- The open editors close, the diagram as it stands comes back on screen, and a toast that stays until closed says where the edits are, with **Open
  History**. Where the content is replaced, the page waits for this before it loads again, and says it after.
- **Only an Editor of the whole diagram** may leave such a version, signed in or not, for a day after the lock (a laptop closed overnight), three
  each and ten in all for one lock. Past that, or for a Participant or a link to one tab, or with no answer, the toast says the edits weren't saved
  and offers **Copy** (the changed elements, to paste into any diagram), **Copy Text** and, with no answer, **Try Again**.
- Comments sent this way are ignored, and an element's thread is the diagram's own. The diagram's name is saved as ever.
- Edits a closed page left in this browser ([Drafts](../006-document/delta-saves.md)) go the same way when the diagram is found locked.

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
- When the server replaces the content, an open editor loads it again, once what it had not saved is [kept](#unsaved-when-it-locks).
- On a phone the badge counts among the bottom row's buttons, so they share one row down to 360 px.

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
| What was not saved when it locked (`POST …/github/late`)                               | A version in History, never the diagram      |
| Taking, naming and deleting a snapshot; presence; reads; exports; copies               | Allowed                                      |
| The name and folder in the Explorer, sharing, Trash, access                            | Allowed: they are filing, not content        |
| Removing a closed account's name; purge                                                | Allowed                                      |

A name changed in the Explorer goes into the file at the next lock. A trashed diagram keeps its lock and changes nothing until it is restored.

## Who sees and does what

|                                                 | Owner or team            | Editor by link, signed in  | Editor by link, signed out | Participant              | Viewer                   |
| ----------------------------------------------- | ------------------------ | -------------------------- | -------------------------- | ------------------------ | ------------------------ |
| See that it is kept in GitHub, and its state    | Yes                      | Yes                        | Yes                        | Yes                      | Yes                      |
| See the repository, file and pull request       | Yes                      | Yes                        | Public repositories only   | Public repositories only | Public repositories only |
| Comment                                         | Yes                      | Yes                        | Yes                        | Yes                      | No                       |
| Unlock and lock, if GitHub says they can push   | Yes                      | Yes, for the whole diagram | No                         | No                       | No                       |
| Keep what they had not saved, once it is locked | Yes                      | Yes, for the whole diagram | Yes, for the whole diagram | No                       | No                       |
| Lock it by connecting a repository              | Yes                      | No                         | No                         | No                       | No                       |
| Disconnect                                      | The person who connected | No                         | No                         | No                       | No                       |

Signed out, an Editor by link gets from the api just what a Viewer gets. A GitHub username is sent only where the panel names one: who changed
the file, in a clash or a file problem. A notice's id carries no pull request number.

A Community visitor and a workbench session see an ordinary read-only diagram.

## Connecting

Tools, Automate, **GitHub**, for a signed-in person. Where the space it is pressed from is on Free, **Upgrade to Pro** stands
in Connect's place ([Pro](#pro)). **Connect GitHub** signs them in on GitHub. Where the App is already installed, the
repositories it holds that they can push to connect at once; else GitHub asks which repositories to install it on. Only
repositories they can push to are connected. The page then lists each repository, its diagrams and their states. **Disconnect**
asks first and unlocks that person's diagrams; open pull requests stay open.

Several people may connect the same installation; each brings only the diagrams they may manage. A closed account is a disconnect.

## Pro

Keeping a diagram in GitHub is Pro's ([Subscription](../../../../liveworkspace/docs/specs/019-subscription/subscription.md)), the
limit `githubDiagrams`. With Pro off in a deployment, every diagram may be kept.

- **It follows the space the diagram is in**: that space's tier, a person's
  [own space](../../../../liveworkspace/docs/specs/003-accounts/own-space.md) included. Who connected GitHub, who
  unlocks it and what tier they have never matter.
- **Connecting needs Pro too** (owner, Work Tracker 2163). Connecting is a person's act and one installation can hold diagrams of
  several spaces, so what is asked is the space Connect is pressed from:

  | The GitHub page is open on                                        | Whose plan is asked    |
  | ----------------------------------------------------------------- | ---------------------- |
  | A diagram in a space the person is in, whatever they may do there | That diagram's space   |
  | A diagram that reached them only by a link, or an Offline one     | The person's own space |
  | No diagram                                                        | The person's own space |

  Their other spaces are never asked about; the page says to open a diagram in one that has Pro and connect from there. A link visitor is
  never told the plan of the space the diagram is in.

- **On Free, Upgrade to Pro takes Connect's place**, and Connect Another Account's: what Pro adds, that linking and syncing
  copies stays free, and the usual upgrade for that space. A member who can't buy for it gets **Ask an Admin**. Connect is back as soon as
  the space has Pro: when the plan is read again, or the window is looked at again, with no reload.
- **The server decides**, when the trip to GitHub starts and again when it comes back, before anything is connected: `403
github_needs_pro`, or back to the page with `#github=needs-pro`. Signing in to GitHub is open to all, as it connects nothing. An API token, so the CLI and
  the MCP, can neither connect nor lock, on any plan.
- **Connecting never decides a lock.** Each diagram is asked for by its own space at every sync, so a repository connected from a space
  with Pro locks nothing in a Free one. A repository connected before its space went to Free stays connected and can be disconnected.
- **Linking a repository and syncing copies one way** ([Repository link](repository-link.md)) is free, and asks about no plan.
- **Nobody else is told a space's tier**: another person on the same installation sees only that a diagram didn't lock.
- **In a Free space** a listed diagram doesn't lock. The page lists it as **Needs Pro**, with **Upgrade to Pro** for that
  space, or **Ask an Admin** for a team's member who can't.
- **When a space moves to Free** its kept diagrams unlock at the next sync, an hour at most, and stay as they are, a holder's edits included.
  The connection, the files and open pull requests stay. An unlock finds it out at once. So does a **Lock**: no pull request is
  opened, the person is told why, and the diagram unlocks with their edits in it.
- **When it has Pro again** they lock at the next sync, as if for the first time: main's version comes in, and what differed goes to History
  first. Opening the GitHub page looks again at once.
- **A subscription service that can't say** moves nothing: nothing new locks and nothing unlocks. A diagram already kept goes on
  as it was, unlocking and locking included, and Connect stays open rather than offering an upgrade to someone who may have it: what it
  connects locks nothing until the plan is known.
- It gives no share role anything: a Participant and a Viewer see an ordinary diagram, as for any that isn't kept.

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
| `LATE_EDITS_MS`           | 24 hours       | A laptop closed overnight; it writes History alone                     |
| `LATE_EDITS_EACH_MAX`     | 3              | A person's other tabs and devices, for one lock                        |
| `LATE_EDITS_MAX`          | 10             | Unsaved edits kept in all; an earlier lock's oldest goes first         |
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
- `livediagram sync --watch` says `1 kept in GitHub`, in the same words, when it skips one: beside whatever else that pass did, and never
  `in step` for a pass that only skipped. It says it again only after that changed (the diagram was not kept in between), though saving a
  kept diagram's file always says it, so the person knows why nothing was sent.
- A diagram in the Trash keeps its file, and the sync says so.
- With `images = true`, a sync saves no new images for a kept diagram, so the pull request's pictures draw them as placeholders.
- `livediagram push` and every editing command are refused with the reason, except as the person who has it unlocked.

A diagram another repository keeps is mirrored as usual by a link without `in_charge`. A CLI older than `in_charge` refuses `livediagram.toml` by naming the key.

## Observability and telemetry

- `[github-diagrams] sync | moved | refused | unlock | lock | late | webhook`, with ids, states and counts; never a token, a title, a path or content.
- Telemetry: category `Github`, actions `Connected`, `Disconnected`, `Unlocked`, `Locked` (`Opened`, `Updated` or `NoChange`), `GaveUp`, sent by
  the api, with no names.
