# Pull request review: blueprint

Derived from [Repository link](../repository-link.md) "Pull request review", with the mirror file of the
[repository link blueprint](repository-link.md), and the pictures (`graph render`, CLI30, CLI31) and output rules of
the [CLI blueprint](../../015-api/blueprints/cli.md). The spec decides; this file only adds engineering precision.
Defaults applied where the spec is silent are ledgered in [DEFAULTS.md](DEFAULTS.md) as `RLn`.

| File                                             | Role                                                                                                 |
| ------------------------------------------------ | ---------------------------------------------------------------------------------------------------- |
| `packages/agent-verbs/src/verbs/link.ts`         | `linkReview` (new): the `link.review` verb, local and offline; its input, output, text and JSON      |
| `packages/agent-verbs/src/catalogue.ts`          | `VERBS` gains `linkReview`                                                                           |
| `../packages/cli-kit/src/png.ts`                 | `writePicture` takes an optional `PictureSize` (`scale`, `maxSide`), passed to `renderPng` (new)     |
| `liveworkspace/apps/cli/src/bin-runner.ts`       | `runBin` sends `console.log`/`info` to stderr and drops `console.debug`, so stdout carries data only |
| `apps/cli/src/render/png.ts`                     | Passes the size through                                                                              |
| `apps/cli/src/link/constants.ts`                 | The `REVIEW_*` constants (new)                                                                       |
| `apps/cli/src/link/review-git.ts`                | `reviewRange`, `changedMirrorPaths`, `fileAt` (new): the git `link review` asks                      |
| `apps/cli/src/link/review-diff.ts`               | `reviewDocuments` (new, pure): the files at both commits into documents, tabs and element changes    |
| `apps/cli/src/link/review-images.ts`             | `reviewImages`: a tab's saved images from git as data URLs, and why each other is a placeholder      |
| `apps/cli/src/link/review-picture.ts`            | `reviewSvg` (new, pure): a tab drawn with its images, its changed elements outlined, and the key     |
| `apps/cli/src/link/review-comment.ts`            | `reviewCommentText` (new, pure): the comment, capped                                                 |
| `apps/cli/src/link/review-details.ts`            | `undrawnChanges` (new, pure): a tab's changes its pictures don't show, one Markdown line each        |
| `apps/cli/src/link/review-field-names.ts`        | `ELEMENT_FIELD_WORDS`, `TAB_FIELD_WORDS` (new, data): each stored field's plain name and its words   |
| `apps/cli/src/link/review-words.ts`              | `wordsAround`, `changeText` (new, pure): old and new words shortened around where they differ        |
| `packages/repository-link/src/markdown.ts`       | `commentText` (new): a diagram's words made safe in a GitHub comment                                 |
| `apps/cli/src/commands/review.ts`                | `linkReview` (new): the handler                                                                      |
| `apps/cli/src/main.ts`                           | `runOffline` routes `link.review`                                                                    |
| `apps/cli/github-action/action.yml`, `review.sh` | The composite Action and its script (new)                                                            |

## Domain and naming

| Term            | Identifier                                | Meaning                                                                     |
| --------------- | ----------------------------------------- | --------------------------------------------------------------------------- |
| Review          | command `link review`, verb `link.review` | Drawing what a change did to the mirror files                               |
| Range           | `ReviewRange` `{ base, head }`            | The merge base and the head, as full commit ids                             |
| Review file     | `ReviewFile` `{ path, file }`             | A mirror file read at one commit                                            |
| Document review | `DocumentReview`                          | One document's changed tabs, its host, id, name and path                    |
| Tab review      | `TabReview`                               | One changed tab: `status`, `before`, `after`, `added`, `changed`, `removed` |
| Tab status      | `'added' \| 'removed' \| 'changed'`       | Only at head, only at the base, or at both and different                    |
| Detail          | a line of `undrawnChanges`                | One change the pictures don't show, in words                                |
| Mark            | `ReviewMark` `{ id, kind }`               | One outlined element; `kind` is `added`, `changed` or `removed`             |
| Picture         | `ReviewPicture` `{ file, width, height }` | A written PNG, named `<hash>.png`                                           |
| Marker          | `REVIEW_MARKER`                           | `<!-- livediagram-review -->`, the comment's first line                     |
| Previews branch | `livediagram-previews`                    | The repository branch the Action commits pictures to                        |

Banned: "snapshot" for a picture, "diff" for the comment (the comment shows pictures; git owns the diff), "preview"
in CLI output (the pictures are before and after).

## Behaviour and state

### `link review` (`linkReview`)

1. `reviewRange(io, base, head)`: `git rev-parse --is-inside-work-tree`, then
   `git rev-parse --verify --quiet --end-of-options <ref>^{commit}` for each, then
   `git merge-base --end-of-options <base> <head>`. A ref git cannot resolve exits 2 `bad_revision` naming it; no merge base exits 2
   `no_merge_base` with the hint `fetch the full history (actions/checkout fetch-depth: 0)`; no git or no work tree
   (the first rev-parse answering null, non-zero or not `true`) exits 2 `not_a_repository`. A failing `diff` exits 1
   `git_failed`.
2. `changedMirrorPaths(io, range)`: `git diff --name-only -z --no-renames <base> <head> -- *.livediagram.json`,
   paths relative to the repository root, at or below the working directory (git's pathspec scope).
3. For each path, `fileAt(io, rev, path)` reads `git show <rev>:<path>` at the base and at head; null when the file is
   absent there. Each text read goes through `parsePullFile`. A head copy that fails is a skipped file
   `{ path, reason }` (`hasConflictMarkers` first, so it reads "has conflict markers") and its base copy is unused,
   so the document never reads as removed; a base copy that fails reads as absent, so a repaired file is drawn as
   new.
4. `reviewDocuments(before, after)` pairs files by `document.id` (RL45), then per document compares tabs by id:
   a tab whose `canonicalJson`, less the fields the sync keeps beside it (`rev`, `updatedAt`, `documentId`), is equal at
   both is skipped; otherwise the element ids split into `added` (head
   only), `removed` (base only) and `changed` (both, `canonicalJson` differs), in each tab's stored order. A document
   with no changed tab is dropped. Documents are in head's path order, removed documents after, by path.
5. The first `REVIEW_MAX_TABS` tabs, document by document, are drawn: `reviewImages(io, tab, own, other)` (below),
   then `reviewSvg(tab, marks, hrefs)` per side present,
   written with `writePicture(..., 'png', { scale: REVIEW_PNG_SCALE, maxSide: REVIEW_PNG_MAX_SIDE })` to
   `<out>/<first REVIEW_FILE_HEX of sha256(svg)>.png`; a drawing already written this run is not drawn again. The
   rest are listed.
   Then `undrawnChanges` (below) lists what the two pictures of a tab at both commits don't show.
6. `reviewCommentText` builds the comment; it is written to `<out>/comment.md`.
7. Output `{ lines, documents, tabs, drawn, listed, skipped, pictures }`: `lines` are `comment.md`'s path, then
   one `pictureLine` per picture.

### Images (`reviewImages`)

For each image id on the tab, the mirror file's record (`livediagramSync.images`, repository link blueprint "Images")
at the picture's own commit, then at the other: a recorded file is sized with `git cat-file -s <rev>:<path>` and, at
most `SYNC_IMAGE_MAX_BYTES`, read with `git show` as bytes (`CliIo.runToolBytes`). `embedTabImages` inlines them,
within `REVIEW_IMAGE_PIXELS` a picture. An image id with no bytes is a placeholder with one reason: the record's
(`too-large`, `past-limit`, `missing`, `unsupported`), `unsaved` (no record), `uncommitted` (recorded, its file not
in the commit or unreadable), `too-large` (the committed file is over the limit), `unsupported` (bytes of no accepted
format) or `past-budget`. A file name from a record is used only when it matches `IMAGE_FILE_NAME`, so a pull
request's mirror file never names a path outside its `.images` folder.

### Placeholders and the key (`reviewSvg`)

- A placeholder is an inline SVG at the element's size: a dashed slate box with a picture sign, no text (RL51). An
  image element with no image chosen is drawn the same and not named in the comment.
- The key is a white strip under the drawing, `Added`, `Changed`, `Removed` beside each mark's own line. Its letter
  size is the picture's width over `REVIEW_KEY_WIDTHS`, at least `REVIEW_KEY_MIN_SIZE`; a picture narrower than the
  key is widened to it (RL52).

### Marks (`reviewSvg`)

- After picture: `added` and `changed` ids. Before picture: `removed` and `changed` ids. Only ids drawn
  (`visibleLayerElements`) are marked.
- Each mark is a rounded rectangle around `contentBounds([el], undefined, tab.elements)` grown by
  `REVIEW_MARK_OFFSET` px, stroke `REVIEW_MARK_STROKE` px, no fill, inserted after every element before `</svg>`
  so nothing covers it. Styles (RL47): added `#1a7f37` solid; changed `#9a6700` dashed `8 5`; removed `#cf222e`
  dotted `2 5` with round caps.

### Details (`undrawnChanges`)

Input: the tab at both commits, its `TabReview` ids, the image ids that have bytes, and `same`: whether the pictures are
the same, which they are when their names are equal or the two PNGs hold the same bytes (a changed stored order writes a
different SVG and, with nothing overlapping, the same pixels).

1. **Does a field show?** `drawnSvg` (the drawing under `reviewSvg`, before its marks and key) draws the element alone on
   the tab, an arrow with what its ends reach. The element at head is drawn as it is and with the field as it was at the
   base, then the element at the base as it is and with the field as head has it. A field is undrawn when both pairs are
   equal. An image id stands for its bytes. Fields that share a plain name (`note` and `noteRich`, `x` and `y`) are put
   back together, so a label and its formatted runs never hide each other. A new kind of element is tried whole, its
   fields not fitting the old one's drawing. A move to another layer shows in the element's own drawing only when the two
   differ in being hidden or faint, so it is listed otherwise, over what it overlaps too. With `same` nothing is drawn:
   every changed field is listed.
2. **The tab's settings** are tried the same way over the whole tab, `elements` left out. `orderIndex` is "place among the
   tabs", counted from 1.
3. **Stored order.** The elements at both commits, in each order, trimmed of what starts and ends alike. Listed when
   `same`; otherwise when no two that swapped places overlap (`contentBounds`), or when more than `REVIEW_ORDER_MAX`
   moved, which is not worked out.
4. **Added and removed** elements are listed when `same`, or when their layer is hidden.
5. Lines in order: the tab's settings (`Tab <change>`), `Stacking order changed`, elements in head's stored order
   (`**<name>**, <change>`, an added one `**<name>** added`), then removed ones. An added or removed element on a hidden
   layer says so. A tab that is `same` and has no line (two elements with one id) gets "Other details changed".

**Names.** `ELEMENT_FIELD_WORDS` is typed by `ELEMENT_FIELD_NAMES` and `TAB_FIELD_WORDS` by `Tab`, so a new stored field
fails the build until it is given a plain name or `null`. `null`, and a field neither table knows, is "other details",
listed once per element. An element is named by its label on one line, at most `REVIEW_NAME_CHARS`; else by
`elementKindLabel`, an arrow with two joined shapes as `Arrow from <a> to <b>`.

**Words.** Text and numbers as they are, a list of texts joined with commas, a link by its address, tab or document, an
action by its name and person, a layer or parent by its name. Everything else has none.

| Before and after                          | Text                                                    |
| ----------------------------------------- | ------------------------------------------------------- |
| Words on both sides                       | `<field>: <old>, now <new>`                             |
| Words on one side                         | `<field> added: <new>`, `<field> removed: <old>`        |
| A switch                                  | `<field> turned on`, `<field> turned off`               |
| The same once spaces are folded           | `<field> changed, only in its spacing`                  |
| No words, or the same words on both sides | `<field> changed`, or `added` or `removed` if one-sided |

`plainLine` folds white space and drops control and direction characters first. `wordsAround(old, new)`, when either is
longer than `REVIEW_DETAIL_CHARS`, drops what the two start and end with alike but for `REVIEW_DETAIL_CONTEXT` characters back to a
whole word, `…` for what is dropped, and cuts each at `REVIEW_DETAIL_CHARS` from where it then starts. It walks each text
once, by character, never splitting an emoji's pair.

### The comment (`reviewCommentText`)

```markdown
<!-- livediagram-review -->

### Diagram changes

<n> tab(s) changed in <m> document(s). Outlined: green solid is added, amber dashed is changed, red dotted is removed. A changed element is outlined in both pictures.

#### <document name>

[Open in livediagram](<host>/document/<id>) · `<path>`

**<tab name>** · <a> added, <c> changed, <r> removed[ · new tab| · tab removed]

[Images drawn as placeholders:

- <name>[ ×<n>], <name>[ and <k> more]: <why>]

| Before                    | After                    |
| ------------------------- | ------------------------ |
| ![<tab name> before](url) | ![<tab name> after](url) |

[Changes these pictures don't show:

- **<element>**, <change>
- <k> more]

<details><summary><k> more tab(s) not drawn</summary>

- <document name> · <tab name> · <a> added, <c> changed, <r> removed

</details>

Not drawn: `<path>` (<reason>)
```

- No changed tab: the marker, the heading, then `No diagram changes in this pull request.`
- A side that is absent prints `(none)` in its cell. A tab with placeholder images on either side
  lists them, one line per reason: at most three names, a shared name counted, an unnamed image as `Image`.
- **The same picture** on both sides: one column, `Before and after`, holding head's picture, then `The picture is the
same before and after. What changed doesn't show in it:` and the details.
- At most `REVIEW_DETAILS_MAX` details, then `- and <k> more changes`.
- Names and details go through `commentText`, paths through `codeSpan` on one line; alt text is the name without `[`, `]`
  and `\`, through `markdownText`.
- `commentText` is `markdownText` on one line, with GitHub's own reading of plain text stopped. A backslash does not stop
  it, so a zero-width space (`&#8203;`) goes after every `@`, after a `#`, `GH-`, `/pull/`, `/issues/` or `/discussions/` before a digit,
  inside `://` and `www.`, after the first colon of an emoji's name (`:tada:`), and every six characters of a bare run that reads as a commit id; a `$` is `<span>$</span>`, GitHub's own way to
  write one outside maths. `markdownText` itself escapes an `&` that starts an entity, or `&#64;` would be an `@` again.
- The link is printed only when the mirror file's `livediagramSync.host` parses as an `https:` URL (RL48);
  otherwise the document line holds the path alone.
- **Cap.** Sections are appended while the total stays under `REVIEW_COMMENT_MAX_CHARS` less the room the
  listing needs; a tab whose section would pass it moves to the listing, as do tabs past `REVIEW_MAX_TABS`.

### The Action (`review.sh`)

Inputs `token` (default `github.token`), `cli-version` (default `^` and the CLI's source version, so each published patch reaches the Action; a test keeps the two together), `base`
and `head` (default the event's pull request shas), `branch` (default `livediagram-previews`).

1. Same repository, or a fork (`head.repo.full_name` differs): a fork runs the review without `--image-url`,
   uploads `<out>` as the artifact `livediagram-review` (`actions/upload-artifact`) and writes one job summary line.
2. `npx --yes -p liveworkspace@<cli-version> livediagram --json link review <base> <head> --out <out> --image-url
https://github.com/<repo>/blob/<branch>/pr-<n>/{file}?raw=true`; the JSON's `drawn` and `tabs` decide the rest.
3. Pictures, when any: a worktree checked out at the previews branch's tip (fetched at depth 1, or an orphan when
   the branch does not exist), the pictures copied into `pr-<n>/`, one commit `livediagram: pictures for #<n>` as
   `github-actions[bot]` when anything is new, push. A rejected push starts again from the branch's new tip (never a
   rebase, which a depth-1 history cannot do), `REVIEW_PUSH_ATTEMPTS` in all, then fails the step.
   3a. **Cleanup on close** (optional: it runs only when the workflow lists `closed` in the `pull_request` types, which
   sets `REVIEW_EVENT_ACTION=closed`). The script does no review: it removes `pr-<n>/` from the previews branch in
   one commit `livediagram: remove pictures for #<n>[, #<m> (closed)]…` and pushes, with the same retry from the new
   tip. It removes exactly that folder (`git rm -r -- pr-<n>`, `n` checked to be digits only before anything runs, so
   `pr-1` never touches `pr-12`) and the leftovers below, does nothing when there is none, and never touches the
   comment.
   3b. **The sweep** (`closed_leftovers`), once before 3a's first attempt: the branch's other `pr-<m>` folders
   (`^pr-[1-9][0-9]*$`), at most `REVIEW_SWEEP_MAX`, starting at `GITHUB_RUN_NUMBER × REVIEW_SWEEP_MAX` modulo their
   count. Each is asked for with `gh api repos/<repo>/pulls/<m>`; only a call that answers exactly `<m> closed` makes
   a leftover. A failed call, another state or no answer keeps the folder. It runs only on `closed` runs, so a
   workflow that leaves `closed` out keeps every picture.
4. Comment: `gh api --paginate repos/<repo>/issues/<n>/comments` filtered to `user.login == "github-actions[bot]"`
   and a body starting with the marker; the first found is edited (`PATCH`), else, when `tabs > 0`, one is posted.

## Interfaces and contracts

- **Verb.** `link.review`: `local`, `offline`, behaviour `read`. Input `base` (string, min 1), `head` (string,
  default `HEAD`), `out` (string, default `REVIEW_OUT_DIR`), `imageUrl` (string containing `{file}`, else exit 2
  `usage`: `--image-url needs {file} where the picture's name goes`). Positionals `base`, `head`.
- **JSON** (`--json`): `{ comment, documents, tabs, drawn, listed, skipped, pictures: [{ file, width, height }] }`.
- **Quiet**: the comment's path.
- Refs are passed after `--end-of-options`, so a ref starting with `-` is never read as a git option.

## Data and persistence

Nothing is stored beyond `<out>`. Re-running over the same range writes the same files byte for byte (pictures are
deterministic; their names are hashes). The previews branch grows while a pull request is open: a picture is never removed
then, so an edited comment's earlier pictures stay reachable. When the workflow also runs on `closed`, the pull
request's `pr-<n>/` folder is removed, with those of pull requests that closed with conflicts (see "Cleanup on close"
and "The sweep"); a reopened pull request draws its pictures again on
its next push. Deleting the branch is safe at any time and only blanks old pictures.

## Errors and edge cases

| Case                                     | Handling                                                                                   |
| ---------------------------------------- | ------------------------------------------------------------------------------------------ |
| Unknown ref                              | Exit 2 `bad_revision`, naming the ref                                                      |
| Shallow clone without the merge base     | Exit 2 `no_merge_base`, hint names `fetch-depth: 0`                                        |
| Not in a git work tree, or no git        | Exit 2 `not_a_repository`                                                                  |
| No changed mirror file                   | Exit 0, the one-line comment, no pictures                                                  |
| A changed file that is not a mirror file | Listed under "Not drawn", with its reason                                                  |
| A file added or removed whole            | Its tabs are `added` or `removed`; one picture each                                        |
| A file moved with its document           | Paired by document id; only changed tabs drawn                                             |
| Two files at head claiming one document  | The first by path is paired; the second is listed as not drawn (`same document as <path>`) |
| A tab whose settings alone changed       | Drawn, with no marks; a setting the pictures don't show is listed                          |
| A tab saved again with nothing changed   | Skipped: a revision or a time is not a change                                              |
| A change below what a pixel shows        | The PNGs hold the same bytes: one picture, and the change listed                           |
| Two drawings with one look               | Both PNGs are written and counted; the comment shows head's                                |
| An image element                         | Its saved image, else a placeholder and why                                                |
| A mirror file with no image record       | Placeholders, `unsaved`; the other commit's copy is used when it has one                   |
| A pull request closed with conflicts     | Its folder removed by the next `closed` run's sweep                                        |
| A sweep's lookup fails                   | The folder stays; a later run asks again                                                   |
| A huge tab                               | Bounded by `REVIEW_PNG_MAX_SIDE` on its longer side                                        |
| Comment past the cap                     | Remaining tabs listed; the listing itself trimmed to the cap with a closing count          |
| Fork pull request                        | Artifact and summary, step passes                                                          |
| Previews push races                      | From the new tip again, then the step fails naming the branch                              |

## Security and trust

- No credential is read: `link review` never resolves a profile. The Action holds only `GITHUB_TOKEN`.
- Every git call is `runTool('git', ['-C', cwd, ...])`, no shell, refs after `--end-of-options`; the repository
  variables a hook exports are stripped as for every git the CLI runs.
- The Action runs on `pull_request`, never `pull_request_target`: a fork's code never meets a write token. The CLI
  reads the pull request's files as data and runs none of them.
- Names, notes, links, paths and hosts from the files are escaped for Markdown and for what GitHub makes of plain text
  (`commentText`); an address in a detail is text, never a link. A field name the tables don't know is never printed. A host that is not `https:` is never linked.
- Pictures are as public as the repository: they live in it.

## Performance and limits

- Git: two `rev-parse`, one `merge-base`, one `diff`, two `show` per changed file, and a `cat-file` and a `show` per
  saved image on each drawn picture.
- GitHub: a `closed` run makes at most `REVIEW_SWEEP_MAX` calls, one per other folder; no other run makes any.
- Rendering: at most `REVIEW_MAX_TABS` × 2 pictures, each at most `REVIEW_PNG_MAX_SIDE` px on its longer side, so
  the worst run allocates about 2400 × 2400 × 4 bytes per picture, one at a time.
- Details: two or four drawings of one element per changed field name, about a third of a millisecond each, and of the
  whole tab per changed setting; none when the pictures are the same. Words are read once, in time in step with
  their length.
- The comment is bounded by `REVIEW_COMMENT_MAX_CHARS`, details included.

## Observability

`debugLog(io, 'review')` under `LIVEDIAGRAM_DEBUG=1`:

| Fingerprint                                                 | Where                  |
| ----------------------------------------------------------- | ---------------------- |
| `[review] range <base> <head> files <n>`                    | after step 2           |
| `[review] file <documentId> <added\|removed\|changed>`      | each paired document   |
| `[review] skipped <conflicted\|invalid\|duplicate>`         | each file not drawn    |
| `[review] tab <documentId> <tabId> <status> +<a> ~<c> -<r>` | each changed tab       |
| `[review] placeholders <documentId> <tabId> <side> <n>`     | images not shown       |
| `[review] details <documentId> <tabId> <n>[ same]`          | changes not shown      |
| `[review] capped <n>`                                       | tabs listed, not drawn |

## Testing

| Spec rule                                                                      | Test                                                                           |
| ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------ |
| Range from the merge base; bad ref, no merge base, no repository               | `apps/cli/src/link/review-git.test.ts` (scripted `tool`)                       |
| Files paired by document id; tabs skipped when equal; element splits           | `apps/cli/src/link/review-diff.test.ts`                                        |
| Marks per side, styles, hidden layers unmarked                                 | `apps/cli/src/link/review-picture.test.ts`                                     |
| Undrawn changes: notes, links, mixed, settings, order, hidden layers, names    | `apps/cli/src/link/review-details.test.ts`                                     |
| Old and new words: shortened around the difference, a very long note's time    | `apps/cli/src/link/review-words.test.ts`                                       |
| A diagram's words can't mention, refer, link or break the layout               | `packages/repository-link/src/markdown.test.ts`, `review-comment.test.ts`      |
| One picture when both are the same; a long list cut; the cap with details      | `review-comment.test.ts`, `apps/cli/src/commands/review.test.ts`               |
| Images at each commit, swapped, shared, missing, oversized, unsaved            | `apps/cli/src/commands/review.test.ts` "images"                                |
| Placeholders, the key and its size                                             | `apps/cli/src/link/review-picture.test.ts`                                     |
| The sweep: a closed leftover goes, an open or unclear one stays, the cap       | `apps/cli/src/link/review-action.test.ts` (real git, a stubbed `gh`)           |
| Comment shape, marker, link, caps, listing, not drawn, no changes              | `apps/cli/src/link/review-comment.test.ts`                                     |
| No token, no request; pictures written and named by hash; `--image-url`        | `apps/cli/src/commands/review.test.ts` (real PNGs, empty fetch log)            |
| `writePicture` scale and max side                                              | `review.test.ts` (a 224×124 drawing and its key written 448×286)               |
| Console lines kept off stdout                                                  | `liveworkspace/apps/cli/src/bin-runner.test.ts`                                |
| The Action: post once, edit in place, nothing changed, fork artifact           | Run by hand against a fixture repository and a recording `gh` (PR description) |
| Cleanup on close: removes only `pr-<n>/`, no-ops, refuses a non-numeric number | `apps/cli/src/link/review-action.test.ts` (real git, a bare origin)            |
| `action.yml`, `review.sh` and the example workflow parse and lint              | `.github/workflows/action-lint.yml` (actionlint, shellcheck; path-filtered)    |
| Verb input, `{file}` refusal, text, JSON, quiet                                | `packages/agent-verbs/src/verbs/link.test.ts`                                  |
| The command in the spec's table; help budgets                                  | `commands-table.test.ts`, `help.test.ts`                                       |

## Constants and configuration

| Constant                         | Value                         | Provenance | Safe range        |
| -------------------------------- | ----------------------------- | ---------- | ----------------- |
| `REVIEW_MAX_TABS`                | 10                            | Spec       | 4 to 20           |
| `REVIEW_COMMENT_MAX_CHARS`       | 60000                         | Spec       | 30000 to 64000    |
| `REVIEW_PUSH_ATTEMPTS`           | 3                             | Spec       | 2 to 5            |
| `REVIEW_SWEEP_MAX` (`sweep_max`) | 20                            | Spec       | 5 to 100          |
| `REVIEW_IMAGE_PIXELS`            | 64000000                      | Spec       | 16 to 100 million |
| `REVIEW_KEY_WIDTHS`              | 60                            | RL52       | 40 to 80          |
| `REVIEW_KEY_MIN_SIZE`            | 8                             | RL52       | 8 to 12           |
| `REVIEW_OUT_DIR`                 | `livediagram-review`          | RL46       | any               |
| `REVIEW_PNG_SCALE`               | 2                             | RL46       | 1 to 3            |
| `REVIEW_PNG_MAX_SIDE`            | 2400                          | RL46       | 1200 to 4000      |
| `REVIEW_FILE_HEX`                | 16                            | RL46       | 12 to 64          |
| `REVIEW_MARK_OFFSET`             | 6                             | RL47       | 2 to 12           |
| `REVIEW_MARK_STROKE`             | 3                             | RL47       | 2 to 6            |
| `REVIEW_DETAILS_MAX`             | 10                            | Spec       | 5 to 20           |
| `REVIEW_DETAIL_CHARS`            | 80                            | Spec       | 40 to 160         |
| `REVIEW_DETAIL_CONTEXT`          | 24                            | RL59       | 10 to 40          |
| `REVIEW_NAME_CHARS`              | 60                            | RL59       | 30 to 100         |
| `REVIEW_ORDER_MAX`               | 500                           | RL60       | 100 to 2000       |
| `REVIEW_MARKER`                  | `<!-- livediagram-review -->` | Spec       | fixed             |

## Assets and external resources

| Asset                        | Source           | Licence | Path                                  |
| ---------------------------- | ---------------- | ------- | ------------------------------------- |
| `actions/upload-artifact` v7 | GitHub           | MIT     | referenced by `action.yml`, fork path |
| `gh`, `git`, `npx`           | GitHub's runners | various | preinstalled on `ubuntu-latest`       |

## Defaults ledger

RL45 to RL49, RL51, RL52, RL59 and RL60 in [DEFAULTS.md](DEFAULTS.md).
