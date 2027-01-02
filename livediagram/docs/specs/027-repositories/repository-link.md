# Repository link

**Status: first slice built.** The link file, the `none`, `index` and `files` mirror levels, every sync state,
`link init|status|ls`, `sync` (`--relocate`, `--dry-run`, `--all`) and `sync --watch` (CLI 0.2), and
[Pull request review](#pull-request-review) (`link review` and its GitHub Action, CLI 0.3), and [Images](#images). Planned, and marked so where
they are specified: the merge of `ahead` and `diverged` documents, `local-new` creation, `sync --resolve`, the git
hooks and the merge driver, `link status --fail-behind`, and [Diagram sources](diagram-sources.md).

A **repository link** binds a directory in a code repository to documents in livediagram, so the people and agents
working in that repository find, read and change its diagrams without leaving it. livediagram is the **single source
of truth**, except for diagrams the repository is [in charge of](#when-the-repository-is-in-charge): what a repository holds of a document is a **snapshot** of it at a known revision, never its home, as
[Google Drive sync](../../../../liveworkspace/docs/specs/005-drive/drive.md) is a copy and never a location.

## Why

- Agents look for context with `rg` and `ls`. A diagram that only lives behind a URL is invisible to them.
- People draw faster than they commit. A repository that tried to be the diagram's home would always be behind, and
  two homes always disagree.
- Not every project wants files. A product spread over several repositories, or a team keeping one diagrams
  repository, wants the link and the agent access without copies in every tree.

## Principles

1. **livediagram owns every document** the repository is not [in charge of](#when-the-repository-is-in-charge). A snapshot in a repository is derived; a change made to it is a proposal that
   reaches livediagram as a [changeset](../024-agents/agent-changesets.md), or does not count.
2. **Files are optional.** A link works with no files at all; the CLI reaches the covered documents remotely.
3. **A snapshot says how old it is.** Every mirrored tab records its revision, so any reader knows what it holds.
4. **Nothing is lost, nothing is silent.** A sync never overwrites a local change it has not sent, and every
   automatic resolution is printed and recorded where people will see it.
5. **Deterministic files.** The same document at the same revisions writes the same bytes, so git shows only real
   change.

## The link file

`livediagram.toml`, committed at the root of the directory it links (the repository root, or a package in a
monorepo). It holds identifiers and settings, never a credential.

```toml
# This repository's diagrams live in livediagram; see https://livediagram.app/help/developers/repositories/
host = "https://livediagram.app"   # optional; a deployment names its own

[covers]
folder = "fld_8k2m4q"              # a personal or team folder, its subfolders included
documents = ["doc_3h9x2a"]         # and any single documents, from anywhere the person can open

[mirror]
level = "files"                    # none | index | files; default index
dir = "docs/diagrams"              # relative to this file; default diagrams
images = true                      # at files: save the diagrams' images here too; default false
in_charge = true                   # at files: these diagrams lock in livediagram and change by pull request; default false

[hooks]
block = false                      # true: a commit fails when its sync cannot run

[[sources]]                        # sources without a comment syntax (Diagram sources)
path = "docs/arch.excalidraw"
tab = "doc_3h9x2a/0b34"
```

These are every table and key a link file holds; [Diagram sources](diagram-sources.md) owns `[[sources]]`.

- **Covers.** A link covers the documents in its `folder` (subfolders included) and its listed `documents`. Either
  may be absent, not both. A document moved out of the folder leaves the link's coverage; a listed document stays
  covered wherever it moves.
- **Host.** Absent means the CLI's active profile's host. A link naming another host than the active profile is
  refused with the profile to use; a deployment link never contacts livediagram.app.
- **Images** are saved only when `images = true`, never by default ([Images](#images)). It needs `level = "files"`;
  at another level it is refused, naming the fix.
- **`in_charge`** puts the repository [in charge](#when-the-repository-is-in-charge) of the covered diagrams. It needs
  `level = "files"`; at another level it is refused, naming the fix. On its own it locks nothing: the livediagram GitHub App must be connected too.
- **Several links.** A command acts on the nearest `livediagram.toml` at or above the working directory; `--all`
  acts on every link below it. Two links covering one document each keep their own snapshot.
- **Unknown keys** are refused by name, so a typo never silently does nothing.

## When the repository is in charge

With `in_charge = true` and the livediagram GitHub App connected, the mirror file is the diagram's home and livediagram
shows it: locked, unlocked to edit by someone who can push, and locked again as a pull request
([Diagrams kept in GitHub](github-diagrams.md) owns all of it). For those diagrams:

- `sync` never writes, moves or removes the mirror file, and never reports it as `behind`, `ahead` or `diverged`: its state is
  **kept**. It rewrites the outline file when the mirror file changed, and `INDEX.md` from the mirror file.
- `push` is refused: a change goes in by editing the file in a branch, or by unlocking the diagram.
- A diagram livediagram does not hold locked (the App not connected, not the connector's to manage, not in the file yet)
  syncs as every other diagram does.

## Mirror levels

| Level   | Writes                                                                  | For                                                          |
| ------- | ----------------------------------------------------------------------- | ------------------------------------------------------------ |
| `none`  | Nothing                                                                 | Remote-only projects; agents use the CLI against the link    |
| `index` | `<dir>/INDEX.md` only                                                   | Agents find diagrams with `rg` and read them through the CLI |
| `files` | `INDEX.md`, plus per document a mirror file and an outline file (below) | Diagrams readable offline, in reviews and in git history     |

`index` is the default: it makes every covered document discoverable at almost no cost in the tree.

### `INDEX.md`

Generated, and opening with a line that says so and where to edit. One section per document, in a stable
order (folder path, then name, then id, so a new document never reorders the rest): its name, its link, its folder path, each tab's name, kind, element count and revision, and (at `files`) the
paths of its files. At `index` each tab also carries its outline's header line, so `rg` finds a document by its
tab names and counts; at `files` the outlines are in the outline files.

### The mirror file

`<folder path>/<slug>.livediagram.json`: the CLI's [pull file](../015-api/cli.md#local-files), so the editor's
"Import a copy" reads it, with these rules for a committed copy:

- **One element per line**, in the tab's stored order, keys sorted. A change to one element is a one-line diff, and
  `rg "Play button"` lands on the element's line.
- `livediagramSync` keeps the host and each tab's `rev`, `hash` and `settingsHash`. It holds **no time** (a pull at
  an unchanged revision writes the same bytes); when it was last synced lives in the local sync state.
- The slug comes from the document's name at first mirror and then stays: the path is stable while the document is
  renamed or moved, and a sync names the files whose path would now differ (`sync --relocate` moves them, through
  `git mv` inside a git work tree). A move never lands on a file livediagram did not write: a hand-written
  `architecture.md` at the target is kept, the document stays where it is, and the sync refuses it naming that file.
- Formatting is not meaning: a file reformatted by another tool parses alike, hashes alike (the hash is over
  canonical JSON), and is rewritten in the canonical form at its next change.

### Images

An image on a diagram is private to the people who can open the diagram, and a mirror file only names it. `images = true`
under `[mirror]` saves the bytes beside the mirror file, so a picture of a commit ([Pull request
review](#pull-request-review)) can show them with no sign-in.

- **A clear choice.** Off unless someone writes `images = true`, or asks for it with `link init --level files --images`.
  Both the line `link init` writes and its message say that a public repository makes the images public, and a sync
  that saves an image says so again, with the fact that git history keeps an image after it is removed.
- **Where.** `<slug>.images/<hash>.<ext>` beside the mirror file, named by a hash of the bytes, so an image used many
  times in a document is saved once. Two documents using one image each hold a file of it, which git stores once.
- **What the mirror file records.** `livediagramSync.images` holds, per image id, the file it is saved as or why it was
  not: `too-large`, `past-limit`, `missing` (livediagram no longer has it) or `unsupported` (not a PNG, JPEG, WebP or
  GIF). Image bytes never change under an id, so a swapped image is a new id and a new file.
- **Limits.** An image over `SYNC_IMAGE_MAX_BYTES` is not saved. A document saves at most `SYNC_IMAGES_MAX` files and
  `SYNC_IMAGES_TOTAL_BYTES`, in the document's order; what comes after is recorded as `past-limit` and not read.
- **Turning it on** saves the images of documents already in step, at the next sync. **Turning it off** removes the
  saved images and their record at the next sync; git history keeps them.
- **A read that fails** for a transient reason records nothing, is reported, and is tried again at the next sync. The
  document itself is still written.
- Images no longer used, and a removed or relocated document's, are removed or moved with its mirror file. A sync only
  ever removes files it named: one a person put in the folder stays.
- A mirror file with no record of its images (saved before this, or with images off) works as it did.

### The outline file

`<slug>.md` beside the mirror file: generated, opening with a line that says so and links the document, then one
section per tab holding its [outline view](../024-agents/document-views.md#the-outline-default) in a `text` fence.
It is what an agent reads first, at a tenth of the JSON's tokens, and what a reviewer reads in a pull request.

## Sync states

A covered document is in one state, from comparing its mirror file, the file's recorded revisions and hashes, and
the document now:

| State        | Means                                                                                    | A sync                                       |
| ------------ | ---------------------------------------------------------------------------------------- | -------------------------------------------- |
| `in-step`    | Local hashes match the recorded ones; the revisions are the document's                   | Nothing                                      |
| `behind`     | Local unchanged; livediagram has newer revisions                                         | Writes the newer snapshot                    |
| `ahead`      | Local changed; livediagram unchanged since the recorded revisions                        | Sends the local change ([Merging](#merging)) |
| `diverged`   | Both changed                                                                             | Merges, then sends ([Merging](#merging))     |
| `new`        | Covered, never mirrored                                                                  | Writes it                                    |
| `local-new`  | A file in `dir` holding a document envelope with no `livediagramSync`: written by hand   | Creates the document in the link's folder    |
| `gone`       | The api answers `410 document_trashed`, or the document is readable and outside coverage | Removes its files; git history keeps them    |
| `unreadable` | The api answers `404` for the file's document: purged, or not this person's to open      | Nothing; reported once per sync              |

- **Only an envelope without sync data is new.** A file whose `livediagramSync` names a document is never created
  again, whatever the api answers, so a teammate without access, a purged document's file on an old branch or a
  file a merge brings back never makes a duplicate. The api answers a document someone may not open exactly as an
  absent one, so `unreadable` covers both and touches nothing.
- A missing mirror file of a covered document is `new` again: deleting a file never deletes a document. A file of
  an `unreadable` document stays until someone deletes it.
- A document that cannot be read for a transient reason (offline, rate limited, a server failure) keeps its files
  untouched and is reported, never treated as `gone` or `unreadable`.
- A file holding git's conflict markers is refused, naming `livediagram sync --resolve <file>`
  ([Git](#git)); nothing else in the sync waits for it.
- **A broken file holds its document back.** A conflicted or otherwise invalid file at a document's mirror path
  holds that document's write back: the document is reported, naming the file and its fix, and never written again
  at another path.
- **A rename is a change.** A document whose name or other envelope fields differ from its file is `behind` even
  when no tab's revision moved, and its files are rewritten.
- **Without mirror files** (`none`, `index`) a document's state comes from the revisions the local sync state
  recorded at its last sync; a document never synced on this machine is `new`.
- **A gone file with an unsent change stays.** A `gone` or level-lowered file whose hashes differ from its recorded
  ones holds a local change nobody has sent; it is kept and refused, naming the file, never removed.

Until the merge is built, `ahead` and `diverged` are refused per document, naming the file and the command that
sends it (`livediagram push <file>`), and the rest of the sync proceeds. Until then too, `local-new` is reported
and never created, and a conflicted file's refusal names the manual fix (keep one side with
`git checkout --ours <file>` or `--theirs`, then sync) in place of `sync --resolve`.

**Lowering the mirror level** (`files` to `index`, or to `none`) removes the files the new level does not write, as
`gone` removes them; git history keeps them.

## Merging

**Status: Planned.** Not built yet; today `ahead` and `diverged` documents are refused per document, as
[Sync states](#sync-states) says, and `@livediagram/tab-merge` does not exist.

A merge is a **three-way merge per tab, element by element**, of the **base** (the snapshot the local change was made
from), the **local** file and the **remote** tab now. It lives in one pure package, `@livediagram/tab-merge`, so the
CLI and git's merge driver merge alike, and any other front door can.

**The base** is the tab at the recorded revision. The CLI keeps every snapshot it writes in its local sync state
(below), keyed by document, tab and revision; inside a git work tree it falls back to the file's own history
(`git log` for the version recording that revision). A merge with no base (a cleared cache, a squashed history, a
fresh clone) is a **baseless merge**: every field that differs takes the remote value and records the local one as
a lost local value (below); elements only in the file are added, as an edit outranks a delete, and listed in the
report and the changeset's summary.

| Base → local | Base → remote   | Result                                                                   |
| ------------ | --------------- | ------------------------------------------------------------------------ |
| added        | absent          | Added                                                                    |
| changed      | unchanged       | Local                                                                    |
| unchanged    | changed         | Remote                                                                   |
| changed      | changed         | Field by field: each side's changed fields; a field both changed: remote |
| removed      | unchanged       | Removed                                                                  |
| removed      | changed         | Remote kept: an edit outranks a delete                                   |
| changed      | removed         | Local restored: an edit outranks a delete                                |
| reordered    | order unchanged | Local order for the elements it moved                                    |

- **Fields** are an element's top-level fields; an arrow's ends, points and label are one field each. The
  [live fields](../024-agents/agent-changesets.md#what-a-changeset-is) (comments, answers, votes, ticks) are never
  merged from a file: livediagram's always stand.
- **No silent path.** A field both sides changed is a **lost local value**: the merge keeps it in the sync report and
  as a comment on the element in livediagram, "Not applied from <path>: label was "Start game"", authored by the
  person syncing, so whoever looks at the diagram sees it and can resolve it. A restored element and a kept remote
  edit are reported likewise.
- **Tab settings** (name, theme, background) follow livediagram; a local change to them is reported as not sent.
  A tab added in the file is created; a tab removed from the file is not deleted.
- **The send** is one strict `replace` changeset per merged tab, based on the remote revision the merge read. When
  that revision moved meanwhile (`412 stale_tab`) the sync re-reads and re-merges, up to `SYNC_MERGE_ATTEMPTS`
  times, then reports the tab as still diverged. Held elements answer as for any changeset (`--wait-held`).

## Commands

| Command                                                        | Does                                                                                                                         |
| -------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `link init [--folder <f>] [--doc <d>]... [--level] [--images]` | Writes `livediagram.toml`; with no folder, a picker of the person's folders; `--images` also saves [images](#images)         |
| `link status`                                                  | Every covered document with its state; exits 0 ([In CI](#in-ci) for `--fail-behind`)                                         |
| `link ls`                                                      | The covered documents, as `document ls` prints them                                                                          |
| `link from-code [<file>...] [--doc <d>]`                       | Draws `wrangler.toml` / Compose files as a tab ([Infrastructure code import](../020-import-export/infrastructure-import.md)) |
| `sync [--watch] [--relocate] [--dry-run] [--all]`              | One sync of the link; `--watch` keeps syncing until interrupted                                                              |
| `link review <base> [<head>] [--out <dir>]`                    | Before and after pictures of changed mirror files, and a comment ([Pull request review](#pull-request-review))               |
| `sync --resolve <file>`                                        | Planned: a mirror file git left conflicted, resolved by the driver's table                                                   |
| `link hooks install\|uninstall`                                | Planned: the git hooks and the merge driver ([Git](#git))                                                                    |

- `link init` without `--folder` or `--doc` shows a picker of the person's folders on a terminal; where stdin or
  stdout is not a terminal it refuses, listing the folders as runnable `link init --folder <id>` commands.
- Every other command takes a mirror file's path wherever it takes a document, as it takes a pulled file today.
- `sync --watch` listens to each covered document's room through the CLI's [room stream](../015-api/cli.md) and
  writes a tab's snapshot after its burst of changes settles (the `wait --for change` rule), and watches the mirror
  directory for local changes, syncing them after `SYNC_LOCAL_SETTLE_MS` of quiet. It reconnects as the room stream
  does and prints one line per sync. A diagram kept in GitHub is named in that line as
  [Diagrams kept in GitHub](github-diagrams.md#the-cli) says, and a sync with nothing new to say about one prints none.
- A covered document without a live room stream (one trashed and restored, refused a ticket, or dropped) is
  listened to again at the next coverage read, so its changes keep arriving live. A rate-limited ticket (`429`) is
  retried, never treated as a refusal.
- One sync runs at a time per link: a lock in the local sync state makes a second wait for it, or fail after
  `SYNC_LOCK_WAIT_MS` naming the holder's process id. Of two syncs waiting on the same crashed holder, exactly
  one takes the lock over.
- A sync never writes over or removes a mirror file edited while it runs: a file whose bytes changed since the
  sync's scan is refused, as `diverged` (or kept, for a removal), and the edit stays for `push`.

## Git

**Status: Planned.** Not built yet; today the link file's `[hooks]` table is checked and left unread, and
`link status` has no `--fail-behind`.

Git moves slower than diagrams, so the repository holds **snapshots at commit time**. Diagrams are not branched:
every branch's snapshots are views of the one document, and every branch's local changes are proposals to it.

### The hooks

- **Pre-commit** (and **pre-merge-commit**, which `git merge` runs instead) runs `livediagram sync --hook`: one sync,
  then `git add` of exactly the files it wrote. A commit carries the diagrams as they were when it was made, and the
  local changes it carries have reached livediagram.
- **Partial staging is refused.** A mirror file whose staged content differs from the work tree, or a commit with
  its own index (`git commit -o`, `GIT_INDEX_FILE`), would commit what the person did not stage; the hook fails
  naming the file and the fix (`git add <file>`), and syncs nothing.
- **Never in the way.** Past `SYNC_HOOK_BUDGET_MS`, offline, or signed out, the commit goes through with one
  stderr line naming the revisions its snapshots hold. `[hooks] block = true` fails the commit instead.
- **The hook line** is guarded, so a teammate without the CLI commits as before:
  `if command -v livediagram >/dev/null 2>&1; then livediagram sync --hook; fi`. `link hooks install` appends it,
  never replacing a hook, to the tracked hook file where a hook manager keeps one (Husky's `.husky/pre-commit`,
  never its generated `.husky/_`; a `pre-commit` command in `lefthook.yml`), committed for everyone, and otherwise
  to `.git/hooks`, for this clone only.

### The merge driver

`.gitattributes` (committed): `*.livediagram.json merge=livediagram`; the driver itself is registered per clone in
`.git/config` by `link hooks install`. It merges two branches' copies of a mirror file **tab by tab**, telling
livediagram's history from local changes by each copy's own record: a tab whose hash equals its recorded hash is a
**clean snapshot**, any other tab carries a **local change**.

| Ours           | Theirs         | Result                                                                              |
| -------------- | -------------- | ----------------------------------------------------------------------------------- |
| clean snapshot | clean snapshot | The higher revision's tab, verbatim                                                 |
| local change   | clean snapshot | Ours, with its own recorded revision; the next sync merges it with livediagram      |
| clean snapshot | local change   | Theirs, likewise                                                                    |
| local change   | local change   | Ours; theirs is kept as a **pending proposal** in the local sync state and reported |

- The driver never merges two snapshots element by element: two revisions of livediagram are not two edits, and
  their difference is never sent back.
- It works offline and sends nothing. The next sync sends pending proposals first, each merged against livediagram
  from its own base, so both branches' changes arrive.
- A tab in only one copy is kept; the document envelope's other fields come from the copy with the higher revision.
- **Without the driver** (a clone that never ran `link hooks install`), git merges the text and may leave conflict
  markers. `livediagram sync --resolve <file>` reads the three versions from git's index (`:1:`, `:2:`, `:3:`),
  applies the driver's table and stages the result.

### In CI

`link status` answers whether the committed snapshots are current; it fails a build only when asked
(`--fail-behind`), and without a token it says so and exits 0.

## Pull request review

A reviewer of a pull request that changes a mirror file sees the file's text diff, not the diagram. `link review`
draws what changed, and a GitHub Action posts it on the pull request, so a diagram change is reviewed as a picture.

### `link review`

`livediagram link review <base> [<head>] [--out <dir>] [--image-url <template>]` reads only git and the mirror files:
no profile, no token, no request to livediagram. `<head>` defaults to `HEAD`; the comparison runs from the merge base
of the two, as a pull request's diff does.

- **What it compares.** Every `*.livediagram.json` at or below the working directory that git says changed between
  the merge base and `<head>`, read at both commits. A file is paired with its earlier copy by its document's id, so
  a file `sync --relocate` moved is one document, not a removal and an addition. A file that is not a mirror file
  (no `livediagramSync`, conflict markers, invalid) is named in the comment as not drawn, never an error.
- **Tabs.** A tab whose elements and settings are unchanged is skipped, even when its saved revision or time moved on. A changed tab gets a **before** and an
  **after** picture; a tab only at `<head>` gets only an after picture, a tab only at the merge base only a before
  picture. Tab order follows `<head>`'s document, then the removed tabs.
- **Outlines.** Each changed element is outlined where it is drawn: on the after picture an added element in green,
  solid, and a changed one in amber, dashed; on the before picture a removed element in red, dotted, and a changed
  one in amber, dashed. An element whose only change is on a hidden layer is not outlined. Colour is never the only
  mark: each kind has its own line and the comment names them.
- **Pictures** are drawn by the same renderer as `graph render` and the editor's export, from the mirror file and the
  [images](#images) saved beside it, both read from git at that picture's commit. So the pictures need no sign-in, and
  an image swapped between the two commits shows the old one before, the new one after, outlined as changed. Where one
  commit has no saved copy of an image and the other has, the other's is used: an image's bytes never change.
- **Placeholders.** An image with no usable copy is drawn as a plain box with a picture sign, no text, and the
  comment names each one under its tab with why: not saved in the repository (and how to turn that on), too large,
  past the limit, no longer in livediagram, not an image it can draw, or its file missing from the commit. At most
  `REVIEW_IMAGE_PIXELS` of images are drawn in one picture; the rest are placeholders, said alike.
- **The key.** Every picture carries a small key under the drawing, **Added**, **Changed** and **Removed**, each beside
  its own line, so a picture seen on its own explains its outlines. It is sized to the picture's width, so a large
  diagram's key is not lost.
- **Output.** PNGs and `comment.md` in `--out` (default `livediagram-review`). Each picture is named by a hash of its
  drawing, so an unchanged picture keeps its name from push to push. `--image-url` is the address each picture is
  linked at, `{file}` standing for its name; without it the comment links the bare names, so it reads beside the
  pictures. stdout carries the lines `comment.md` and each picture's line, and `--json` the counts the Action reads.
- **The comment** opens with a hidden marker (`<!-- livediagram-review -->`) so the Action finds its own comment.
  Per document, its name, an **Open in livediagram** link to the document at the mirror file's host, the file's
  path, and per drawn tab its name, its counts (added, changed, removed) and the pictures side by side. With no
  changed tab the comment says so in one line.
- **Changes the pictures don't show.** A note, a link, an assigned action, a lock or an animation is not drawn, so a
  change to one leaves the two pictures the same. The comment then says in words what changed.
  - **One picture.** When a tab's two pictures are the same to look at, the comment shows one, and under it a line for
    everything that changed on the tab.
  - **Both kinds.** A tab with a change that shows keeps its two pictures, and under them lists only what they can't
    show. Whether a change shows is asked of the renderer that draws the pictures, never kept as a list of its own.
  - **A line** names the shape by its words, or by its kind when it has none (an arrow also by the two shapes it joins),
    then what changed by the name a person would use in the editor, then the old words and the new ones: **Subscription
    Worker**, note: image storage limit, now file storage limit. Words that were not there before read "note added:" and
    words taken away "note removed:". What has no words to quote (a comment thread, a position) is said to have changed.
    A detail with no plain name is called "other details".
  - **Long words** are shortened around the place they differ, so the difference is always in view.
  - **The tab itself.** A change to the tab's own settings that isn't drawn (its name, its background pattern, its lock)
    is listed first, as the tab's. Shapes that only changed places in the stacking order, where none of them overlap,
    are one line. A shape added, removed or changed on a hidden layer is listed, since no picture shows it.
  - **A long list** stops at `REVIEW_DETAILS_MAX` lines and says how many more there are.
- **Words from a diagram are only words.** Every name, note and path in the comment is written so that it can't change
  the comment's layout, mention a person or team, refer to an issue or commit, or become a link: they come from whoever
  opened the pull request.
- **Large pull requests.** At most `REVIEW_MAX_TABS` tabs are drawn; the rest are listed by document and tab name
  with their counts, under one line saying how many were not drawn. The comment stays under
  `REVIEW_COMMENT_MAX_CHARS`, GitHub's limit less a margin, by listing instead of drawing whatever would pass it.
- **stdout carries data only.** A line a shared module prints to the console goes to stderr, so `--json` stays
  one JSON value.
- Exit 0 whether or not anything changed; a base or head git cannot resolve, a missing merge base (a shallow clone)
  or no git work tree exits 2 naming the fix.

### The GitHub Action

`livediagram/apps/cli/github-action` in this repository: a composite action a repository adds to a workflow run on
`pull_request`. It uses only the workflow's own `GITHUB_TOKEN` (`contents: write` for the pictures,
`pull-requests: write` for the comment), so it works on a private repository with no secret and no livediagram
account, and never through liveplanner's GitHub App, which is read-only by spec.

1. It runs `link review` with the pull request's base and head commits, through the published CLI.
2. **Pictures** are committed to a branch of the repository itself, `livediagram-previews`, under
   `pr-<number>/`, and linked as `https://github.com/<owner>/<repo>/blob/livediagram-previews/pr-<number>/<file>?raw=true`.
   They need no outside host, and GitHub shows them to exactly the people who may read the repository: a private
   repository's pictures stay private. A push that loses a race with another pull request's run starts again
   from the branch's new tip, up to `REVIEW_PUSH_ATTEMPTS` times.
3. **One comment** per pull request: the Action looks for a comment of its own (the bot's login) opening with the
   marker and edits it in place on every push; it posts one only when the first push with diagram changes comes.
   When a later push leaves no changed tab, the comment is edited to say so; with no comment yet and nothing
   changed it posts nothing.
4. **Cleanup when a pull request closes** is optional: a workflow that lists `closed` among the `pull_request` types
   has the Action remove that pull request's `pr-<number>/` folder from the previews branch, so the branch stops
   growing. Without `closed` nothing is ever removed.
   **A pull request closed with merge conflicts** starts no run, because GitHub runs no `pull_request` workflow while
   it conflicts. So each run for a closed pull request also **sweeps**: it asks GitHub about the other `pr-<number>/`
   folders on the branch and removes, in the same commit, those whose pull request GitHub says is `closed`. Any other
   answer (open, not found, rate limited, no answer) keeps the folder, so an open pull request's pictures are never
   removed. A run asks about at most `REVIEW_SWEEP_MAX` folders, starting at a different one each run, so every folder
   gets its turn on a busy repository.
5. **A pull request from a fork** gets a read-only token: the Action uploads the pictures and `comment.md` as a
   workflow artifact, names it in the job summary, and passes.

### Review limits

| Constant                   | Value      | Why                                                                      |
| -------------------------- | ---------- | ------------------------------------------------------------------------ |
| `REVIEW_MAX_TABS`          | 10         | A reviewer looks at ten pairs of pictures; past that a list reads better |
| `REVIEW_COMMENT_MAX_CHARS` | 60000      | GitHub refuses a comment over 65536 characters                           |
| `REVIEW_PUSH_ATTEMPTS`     | 3          | Two pull requests' runs racing settle within a couple of retries         |
| `REVIEW_SWEEP_MAX`         | 20         | One GitHub call each; leftovers are few, and later runs reach the rest   |
| `REVIEW_DETAILS_MAX`       | 10         | Lines a tab; a reviewer reads ten, and past that the file says it better |
| `REVIEW_DETAIL_CHARS`      | 80         | The old or the new words on a line, so both fit on about two lines       |
| `REVIEW_IMAGE_PIXELS`      | 64 million | A picture decodes its images at full size: about 256 MB at most          |

## Local sync state

Per link, never committed: inside a git work tree at `<git dir>/livediagram/<link id>/` (each worktree its own),
elsewhere at `~/.cache/livediagram/links/<link id>/`. The link id is a hash of the link file's absolute path. It
holds the base snapshots (the latest `SYNC_BASES_KEPT` per tab), the pending proposals, the last
`SYNC_REPORTS_KEPT` sync reports, when each tab was last synced, and the lock.

## Who may sync

- The person syncing reads and writes with their own credential, so each person's sync reaches only what they can
  open; a teammate without access to a document finds it `unreadable`: its snapshot stays untouched and they are
  told so once per sync.
- A view-level token syncs one way: snapshots are written, local changes are reported as not sent.
- The mirror is as public as the repository, its [images](#images) included: `link init` says so in one line when the
  repository has any git remote, and always with `--images`. Document and folder ids in `livediagram.toml` grant nothing.

## Limits

| Constant                  | Value | Why                                                                      |
| ------------------------- | ----- | ------------------------------------------------------------------------ |
| `SYNC_MERGE_ATTEMPTS`     | 3     | A busy tab settles within a few attempts; more means people are mid-edit |
| `SYNC_LOCAL_SETTLE_MS`    | 1500  | An editor's save and a formatter's rewrite land as one change            |
| `SYNC_LOCK_WAIT_MS`       | 30000 | Longer than a sync of a large folder; shorter than a person's patience   |
| `SYNC_HOOK_BUDGET_MS`     | 5000  | A commit never waits on a slow network for longer                        |
| `SYNC_REPORTS_KEPT`       | 20    | Enough to find what last week's syncs did; small enough to never matter  |
| `SYNC_BASES_KEPT`         | 5     | Covers several syncs while a local edit is in flight                     |
| `SYNC_IMAGE_MAX_BYTES`    | 1 MB  | A logo or screenshot fits; git keeps every version of a file for good    |
| `SYNC_IMAGES_MAX`         | 50    | Files a document; past that a repository is holding a gallery            |
| `SYNC_IMAGES_TOTAL_BYTES` | 10 MB | A document's images together, so one diagram cannot bloat a clone        |

## Observability and telemetry

- CLI debug fingerprints: `[sync] state`, `[sync] wrote`, `[sync] sent`, `[sync] merged`, `[sync] lost-local-value`,
  `[sync] images`, `[sync] gone`, `[sync] unreadable`, `[sync] pending`, `[sync] resolved`, `[sync] refused`, `[sync] lock-wait`, each with the document and tab ids, never content.
- Telemetry: category `Cli`, action `Used`, type the verb (`LinkInit`, `Sync`, `SyncWatch`, `LinkHooks`), as every
  command ([CLI](../015-api/cli.md#telemetry)). `link review` runs offline, as `graph render` does, and sends none.
- `link review` debug fingerprints: `[review] range`, `[review] file`, `[review] skipped`, `[review] tab`,
  `[review] placeholders`, `[review] capped`, with commit ids, document and tab ids and counts, never content.
