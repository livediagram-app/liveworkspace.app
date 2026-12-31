# Explorer filters

Status: shipped on the shared Explorer, [`@liveworkspace/explorer`](../../../../packages/explorer/README.md). The
grammar, matching, suggestion engine and view models live in its `src/lens/` (pure, no DOM or React); the field, the
chips and the states are its SearchField and Lens components. The index narrows the lists
themselves: the filters are `GET /items` and `GET /shared` query parameters
([one-explorer-contracts.md](../../../../liveworkspace/docs/specs/004-index/one-explorer-contracts.md) "The lens's filters").

## What

Every Explorer list can be narrowed by one **lens**: a single filter state written as one string of words and
**tokens**. People pick **chips**; experts type tokens like `made-by:ai edited:7d people:me`
into the Search panel's **Filter This List** ([The field](#the-field)). Both edit the same string:

- Choosing a chip value **writes its token** into the string.
- A token typed into Filter This List **lights its chip**.

One string means the lens fits a URL as it is, and a saved view later is that string with a name.

## Scope and lens

Two different things narrow a list, and they never mix:

- The **scope** is where you are: a folder, a team, the person's
  [own space](../../../../liveworkspace/docs/specs/003-accounts/own-space.md). It is the **breadcrumb**, never a chip
  and never a token. A scoped view lists what lives in its scope.
- The **lens** narrows whatever the current view lists.

An **aggregate view** lists items from every place at once: **Recent**, **Shared With Me**
and **Search results**. Only aggregate views have no scope to narrow by, so only they show the **Space**
chip and apply the `space:` token. The person's own space, a folder and a team are **scoped views**.

Which apps' items a list holds is the header's **Which apps** switch (one-explorer.md "Which apps", Work Tracker
1671): every app's when the Explorer opens, or the app's own once narrowed; it is not a dimension of the lens.

## Views

| View                                            | Route                                                      | Lens                            |
| ----------------------------------------------- | ---------------------------------------------------------- | ------------------------------- |
| The person's own space, and each of its folders | `/explorer/all`, `/explorer/folder?id=<id>`                | Scoped                          |
| A team, at its root or in one of its folders    | `/explorer/team?id=<id>`                                   | Scoped                          |
| Recent, Shared With Me, Search results          | `/explorer/recent`, `/explorer/shared`, `/explorer/search` | Aggregate                       |
| Offline                                         | `/explorer/offline`                                        | Scoped, matched in this browser |
| Home, Inbox, Timeline, Trash                    | Their own                                                  | None                            |

- **Search results** (`/explorer/search`) lists every item the reader can open: their own, every team's they have
  joined, and Shared With Me, newest first (the index's `view=search`). It has no sidebar row.
- A view that lists no items has no lens of its own; the Search panel's **All Results** opens Search results with
  the words typed there.
- **A scoped lens reaches the whole scope.** While a lens is set on a scoped view, the list holds every matching item
  in the scope, its subfolders at any depth included (`deep=1` on a folder; `view=all` on the person's own space and a
  team's root), as one flat list, newest first. Folder rows step aside while the lens is set and return when it is
  cleared. A row from a subfolder names its folder.
- The old Generated view's address, `/explorer/generated`, opens Search results filtered by `made-by:ai`.
- **Offline** (`/explorer/offline`) takes the lens too: the chip row (and Filter This List) narrow what is kept Offline
  (on liveworkspace.app, the pointers the apps send; in the editor's panel, this browser's list and its local folders by
  name). The index's lists never hold them, so the Explorer matches them itself (`thisBrowserSubject`, `compileLens`):
  the words against the name, Edited against the last change, Opens in against this app, People as the reader's
  own and Space as their own space (a Space token is inert here, as on any scoped view). Template, Made by AI and Mode are
  not kept in this browser's list, so the chip row offers no chip for them there; a typed token for one still reads,
  matches nothing, and says so with Clear Filters.

## The chip row

Every list view shows its chips at the head of the pane's toolbar: one row, the chips on the left and the layout switch,
Help and Create on the right (owner 2026-12-06, Work Tracker 1607: the chips on a row of their own under the controls
looked broken). A view with a title (a folder, Recent, Search) keeps the title on its own line above that row. Until
the chips' code is in, their part of the row keeps its height, so nothing moves when they draw:

- One chip per dimension, in dimension order (Opens in while every app shows, Mode, Template, Made by AI, Edited, People), then **Space** on aggregate views
  only. Template shows only when the host names template families (`lensTemplates`), and Mode only when it names
  editor modes (`lensModes`). livediagram names neither, in its editor or on liveworkspace.app: a canvas can hold
  Diagram, Draw and Workshop tabs at once, so one mode per canvas is no filter, and its one template family was too
  thin to be worth a chip. liveplanner names its template families.
- **Clear** ends the row while the lens is set and empties `q`. It keeps its place when hidden, so nothing moves.
- **The words** the lens holds (Search results' `?q=untitled`, or Filter This List), when it holds any, show as one
  set chip after the dimensions' chips and before Clear: a search glyph, the words in quotes (cut with an ellipsis
  when long) and a cross. Pressing it removes the words and keeps every token. So a list narrowed by words always
  says by which, though the header's search box is only a launcher and stays empty. It sits after the dimensions so
  removing it moves none of them.
- A chip opens a listbox of its values under it. Choosing a value toggles it and leaves the listbox open; Escape, Tab,
  a click outside or the chip again closes it, focus returning to the chip.
- Under the row, every reported issue reads as one line, its word named (the messages of the
  [Token grammar](#token-grammar)).
- Below `sm` (a phone, or a window under 640 px) the chips take a line of their own under the controls (a titled
  view's title and controls sharing the line above), and scroll sideways in it with no scrollbar under it (the chip
  cut at the edge shows there is more). From `sm` up they share the row, scrolling sideways in their part of it when
  the pane is too narrow for them all; the controls never shrink, so a chip never runs under Create. Which of the two
  shows depends on the width alone, never on what is set, so the row never jumps as a filter is set or cleared.

## Dimensions

| Dimension | Key        | Chip label  | Values and their labels                                                                                                                                       | Index filter |
| --------- | ---------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------ |
| Text      | (none)     | (the field) | Free words                                                                                                                                                    | `q`          |
| Opens in  | `opens-in` | Opens in    | `canvas` livediagram, `document` liveplanner, `document` livedocuments, `design` livedesign: its app                                                          | `apps`       |
| Mode      | `mode`     | Mode        | The host's editor modes, matched against the mode the item opens in (its summary's `mode`). None today                                                        | `modes`      |
| Template  | `template` | Template    | The host's template families (liveplanner's `kanban` Kanban): the last word of the item's creation intent                                                     | `intent`     |
| Made by   | `made-by`  | Made by AI  | `ai` Made by AI: the item's `source` is `ai`, an AI tool through the MCP server (not the CLI)                                                                 | `source=ai`  |
| Edited    | `edited`   | Edited      | `today` Today, `7d` Last 7 days, `30d` Last 30 days, `12m` Last 12 months, `this-year` This year                                                              | `since`      |
| People    | `people`   | People      | `me` Me, `others` Others: the item's owner                                                                                                                    | `owner`      |
| Space     | `space`    | Space       | `mine` the person's own space by its name ("Ada’s Space", or My Work for a guest), `shared` Shared With Me, `team:<id>` the team's name. Aggregate views only | `space`      |

- **Mode** is the editor mode an item opens in, the one its room last reported to the index (`summary.mode`). The
  values are the host's (`lensModes`) and no host names any today: livediagram dropped its Mode chip because a canvas
  holds tabs in several modes. The dimension stays in the grammar for a host that opens each item in one mode. The
  old Explorer's `opens-in:draw` spelling still reads as a Mode token, which with no modes named matches nothing and
  says so with Clear Filters.
- **Template** is the template family an item was made from, read from the creation intent the index keeps
  (`template:kanban`), from the host's `lensTemplates`. livediagram names none. A template picked after creation does
  not change it ([Default folders](default-folders.md#a-template-picked-after-creation)).
- **Made by AI is a filter, not a place.** AI-made items live at the root of their space or in a folder like any
  other, and `made-by:ai` finds them anywhere. Every row, card and details row of an AI-made item carries a **Made by
  AI** pill (a sparkle and the words), so what the filter reads is visible.
- **Edited** reads the item's last save, in local time. Today starts at midnight; Last 7 days and Last 30 days count
  back that many days from now; Last 12 months counts back 12 calendar months; This year starts at midnight on
  1 January. Several values keep the widest. The cutoff sent to the index is rounded to the minute, so a list is not
  read again every millisecond.
- **People** is the owner: `me` when the reader owns the item, `others` otherwise. Both values together admit
  everyone and send nothing.
- **Space** is `mine` for an item in the reader's own space, `team:<id>` for one in a team, `shared` for one reached
  through a link. A token names a team by id; every label shows the team's **name**.
- **Opens in** is the app an item opens in, named by its kind (`opens-in:document`) and labelled with the app's name from
  `@liveworkspace/sites`. Its chip and suggestions show while a list holds every app's items (All, and
  liveworkspace.app's Explorer); on a list held to the host's own app there is no chip, and a typed `opens-in:` token
  still reads and narrows within that app (another app's leaves the list empty). **Kind** is not a dimension: a
  canvas's tabs are not in the index.

## Matching

- The index matches: the lists page, so the reader's side cannot narrow them. A dimension may hold **several
  values**: they combine with **or**. Dimensions combine with **and**.
- Text matches the item's **title or the name of its folder**: every word must appear in one of them. It is SQLite
  `LIKE`, so capitals are ignored for ASCII letters and accents are not folded ("cafe" does not find "Café").
- The empty lens matches everything.
- The Explorer still runs the lens's non-text dimensions over a row the reader just changed (renamed, moved, shared),
  so the row stays honest until the list is read again (`compileLens`, `{ text: false }`).

## Token grammar

The string is words separated by whitespace.

- A word of the form `<key>:<values>` whose key is a dimension key is a **token**. `<values>` is one value or a
  **comma list** of them (`edited:today,7d`). Keys and values are read without regard to case and written lower case;
  a team id keeps its case.
- A dimension may also be **repeated** (`people:me people:others`): its tokens' values join, exactly as
  one comma list does. A value listed twice counts once.
- Every other word is **text**.
- A word shaped like a token that is not one stays **text**, whole, and is **reported by a named reason**, never
  dropped. A comma list is reported by its first bad value:

| Reason              | When                                                                      | Message                                                   |
| ------------------- | ------------------------------------------------------------------------- | --------------------------------------------------------- |
| `unknown_dimension` | The key is no dimension (`colour:red`)                                    | “colour:red” isn’t a filter, so it’s searched as text.    |
| `missing_value`     | Nothing after the colon, or an empty list entry (`edited:`, `edited:7d,`) | “edited:” needs a value, so it’s searched as text.        |
| `unknown_value`     | A value is not in the list (`edited:never`)                               | “never” isn’t an Edited option, so it’s searched as text. |
| `unknown_team`      | `space:team:<id>` names no team of the reader                             | That team isn’t one of yours, so it’s searched as text.   |

- A valid token that cannot apply is kept in the string, not applied, and reported:

| Reason           | When                                              | Message                                                           |
| ---------------- | ------------------------------------------------- | ----------------------------------------------------------------- |
| `space_not_here` | A `space:` token on a scoped view                 | The breadcrumb sets the space here, so Space filters don’t apply. |
| `too_long`       | The string passes 512 characters; the rest is cut | The search is cut to 512 characters.                              |

- A word **being typed** (the caret is in it or at its end, in the field) that starts with a dimension key and a colon
  is **pending**: neither applied nor text, and not reported until the caret leaves it.

The **canonical** string writes **one token per dimension, its values as a comma list**: the tokens in dimension order
(Opens in, Mode, Template, Made by, Edited, People, Space), each list in its dimension's value order (teams after the own space and Shared
With Me, by id), then the text words, single spaces between. Parsing accepts both spellings;
writing produces only this one. Clearing a chip removes every token of its dimension. The index takes at most 16 words
and 8 values per filter.

## The field

The lens has no field of its own (Work Tracker 1574). The header's search box and Home's hero's are launchers of the
one Search panel ([site.md "Search"](../../../../liveworkspace/docs/specs/010-site/site.md#the-explorer-explorer)):
they search nothing inline. Words and tokens typed in the panel reach a list through its **More** group:

- **Filter This List by "<words>"**, on a list that takes a lens (the person's own space, a folder, a team, Recent,
  Shared With Me, Offline, Search results): the list on screen with `?q=<words>`, read by the same grammar, so
  `made-by:ai edited:7d` lights those chips. A token the view cannot apply (Space on a scoped view) is muted on its
  chip and says why.
- **All Results for "<words>"**, everywhere: Search results with `?q=<words>`.

The chip row is the lens's control on screen: each chip writes its token, **Clear** empties the lens, and the words
the lens holds are reported beside it.

### Accessibility

- After the lens changes, a polite **live region** announces the count once the list has loaded and 400 ms have
  passed: "12 canvases", "50 or more canvases" while more pages remain (the index pages and gives no total), or "No canvases
  match". Arriving at a view says nothing.
- Chips sit in a `group` named "Filters". A multi-select chip is a button with `aria-haspopup="listbox"`, named
  "Edited: Today, Last 7 days" when set and "Edited, any" when not, opening a listbox with
  `aria-multiselectable="true"` whose first option, "Any", clears it. **Made by AI** is a toggle button with
  `aria-pressed`.
- A set chip shows its values as text and each chosen option a check, never by colour alone.

## URL and carry-over

- The lens lives in the view's URL as `?q=<string>`, whitespace collapsed, removed when empty. Every change replaces
  the current history entry (`onNavigate(view, href, { replace: true })`). The lens changes only by a
  chip, Clear or a link, one write each. The first search from a view with no lens is a new entry,
  so Back returns to it.
- Moving between aggregate views **carries** the lens. Entering a scoped view, or a view with no lens, starts with an
  empty lens; each view's URL keeps its own. Back and Forward restore the lens of the entry they land on.
- The lens is **not** stored: a new session starts unfiltered.

## States

| State          | Shows                                                                                                 |
| -------------- | ----------------------------------------------------------------------------------------------------- |
| Empty          | The view's own empty copy, unchanged: there is nothing here at all                                    |
| Filtered empty | "No canvases match these filters", the reported reasons under it, and **Clear Filters** (empties `q`) |
| Failed         | "Couldn’t load this list." and **Try again**; the lens stays as it was                                |

## Telemetry

Each time a dimension gains a value it did not hold, from a chip, an accepted suggestion or a typed token, the
Explorer calls the host's `onLensSelected(<Facet>)` once, and livediagram's count is `Explorer / Selected / <Facet>`, with
`<Facet>` from the closed set `Text`, `OpensIn`, `Mode`, `Template`, `MadeBy`, `Edited`, `People`, `Space`
(`LENS_TELEMETRY_TYPES`).
Text counts when it goes from empty to non-empty. Never a value, a word or an id. A lens arriving with a link, or
restored by Back, counts for nothing. `Kind` is a retired type.

## Help

The help centre's [Search and Filter](../../../../liveworkspace/apps/help/app/explorer/filters/page.mdx) article describes the
field, the chips and the typed filters; Search results opens it from its Help button.
