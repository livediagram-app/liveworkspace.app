# Find & Replace

Work Tracker 1930 (Thomas, 2026-12-18, logged for his review once built, to decide keep or drop). Renaming a service or
fixing a misspelling used to mean editing every box by hand, tab by tab. Find & Replace finds text inside the open
diagram, on the tab on show or on every tab, lists each match with the words around it, and replaces one match or all
of them in one step. draw.io, Lucidchart and Visio all have it.

It searches only inside the one open diagram. Search (Tools > Find > Search…) finds items, tabs and elements by
name; Declined Ideas' "Searching inside content" is about that universal Search reaching into every item's content,
which this is not (Thomas accepted the difference by logging the card).

## Where it sits

- **A Tools icon** in the footer's Tools ([footer-tools-menu.md](../../../../liveworkspace/docs/specs/004-index/footer-tools-menu.md)),
  in **Find**, after Search and before Ask AI. Its name is **Find & Replace**, its line "Find text on this tab or every
  tab, and replace it.", its glyph Lucide's `replace` (two lines and a curved arrow swapping them). It opens inside
  Tools, at Tools' width, with the Tools band (back, Help, close) over it, and is pinnable like every tool.
- **It stays open beside the canvas** (`keepOpen`): pressing a match selects on the canvas behind it, so a press
  outside never closes it; its close button and Escape do.
- **Cmd+F on a Mac, Ctrl+F elsewhere, opens it** (Work Tracker 1969, Thomas 2026-12-19: "ctrl F on livediagram
  should open the find replace tool", "not browser find"). It opens Tools at Find & Replace with the Find field
  focused and its text selected; pressed again while it is open, it focuses the Find field. The browser's own find
  cannot see text drawn on the canvas, so the key people know for finding is the editor's here: it is claimed
  (`preventDefault`) and the browser's find never opens from it in the editor.
  - It works **anywhere in the editor**, a text field included: while editing a label, in a comment, in the Find field
    itself. No editor text field has a find of its own, so no field loses anything to it.
  - It is matched on the letter the key types (`f`, either case), or on the key's place (`KeyF`) when the layout
    types no Latin letter there (Cyrillic, Greek), the way a browser matches its own find. Never with Shift or Alt
    (Cmd/Ctrl+Shift+F toggles a Mac browser's full-screen toolbar; Ctrl+Alt is AltGr).
  - **On a Mac it is Cmd alone**: Ctrl+F there moves the caret one letter forward in a text field (the system's
    Emacs keys), and stays so. Elsewhere it is Ctrl alone (the Windows key with F is the system's).
  - While a dialog has the keyboard, or a deck presents (no footer, so no Tools), it is still claimed, so the
    browser's find stays shut, but nothing opens: the dialog or the deck stays in front.
  - It holds with Keyboard Shortcuts off too: it stands in for the browser's own find, which the switch would
    otherwise hand back, and Thomas's answer is "always". Alt+Shift+F, an editor key, follows the switch.
  - In an embed there is no footer and so no Tools: the key stays the host page's browser's.
- **Alt+Shift+F** (⌥⇧F on a Mac) opens it too, the same way. It is matched on the key's position (`KeyF`), so it is
  the same key on every layout. Unlike Cmd/Ctrl+F it waits while a text field (but Find & Replace's own), a menu or a
  dialog has the keyboard, since a Mac's ⌥⇧F types a character, and it does nothing with Keyboard Shortcuts off or
  while a deck presents.
- Both are listed in Settings > Keyboard, in the Edit section, as one row: "⌘ F, Find & Replace (or ⌥⇧F)".

## Share roles

| Who                                   | Sees it        | May                                                                                                           |
| ------------------------------------- | -------------- | ------------------------------------------------------------------------------------------------------------- |
| **Editor** of the whole diagram       | Yes            | Find on This tab or All tabs; Replace and Replace All                                                         |
| **Editor** through a one-tab link     | Yes            | The same on the one tab it has; the This tab / All tabs choice is not shown                                   |
| **Participant**                       | Yes, find-only | Find and go to matches; no Replace (a Participant writes on elements one at a time, never across the diagram) |
| **Viewer**                            | Yes, find-only | Find and go to matches; no Replace                                                                            |
| **Community** visitor (a listed post) | Yes, find-only | Find and go to matches; no Replace                                                                            |
| An **embed** (no footer, so no Tools) | No             | Nothing; Cmd/Ctrl+F stays the browser's                                                                       |

**Find-only** (Work Tracker 1969: "find-only for those who cannot edit") is the same tool, row and keys with the
replacing taken out: no Replace field, no Replace or Replace All buttons, Alt+Enter does nothing, and the line under a
cut list reads "Showing the first 300." Its Tools line reads "Find text on this tab or every tab." Held matches keep
their lock and its word, which say the element is locked. Everything else (the options, the scope, the list, going to
a match, the phone's peek) is as an Editor has it.

The tool is offered wherever the app's chrome is (`appChrome`); Replace is the session's `can.level === 'edit'` and
not read-only, never `isReadOnly` alone ([Gate a feature by share role](../../instructions/gate-a-feature-by-share-role.md)).
The panel refuses a replace without it, whatever the view shows. A Participant's Never list in
[Share roles](../013-workspace/share-roles.md) names replacing.

## What it searches

Only text a person typed onto the canvas, field by field:

| Element                                            | Field searched                                         | Named in the list as                  |
| -------------------------------------------------- | ------------------------------------------------------ | ------------------------------------- |
| A shape's label (squares, circles, every box kind) | `label` (its rich runs when formatted)                 | the shape's kind ("Square")           |
| A frame's, lane's or boundary's heading            | `label`                                                | "Frame", "Lane", "Boundary"           |
| A text box                                         | `label` (rich runs)                                    | "Text"                                |
| A sticky note                                      | `label` (rich runs)                                    | "Sticky note"                         |
| An arrow's label                                   | `label`                                                | "Arrow label"                         |
| A card (and a Page, a callout, a banner)           | `pageTitle`, `pageSubtitle`, and its body, the `label` | "Card title", "Card subtitle", "Card" |
| A table                                            | every cell (`cells`), header row included              | "Table cell"                          |
| A code block                                       | `code`                                                 | "Code block"                          |
| Any element's note                                 | `note` (its rich runs, `noteRich`, when formatted)     | "Note"                                |

**Never searched or changed**: comments and replies, people's names (authors, participants, cursors, responses,
votes), an image's alt text (`alt`, and the `label` an image mirrors it into), text inside an image, a link card's
fetched title, a card's tags, chart data, a record's (entity's) rows and a checklist's items, tab names and the
diagram's name. A self-drawing data shape (a chart, a progress bar, a rating) has no label to search.

## Matching

- **One matcher for every editor**: the shared `findInText` (`@liveworkspace/workbench/lib/find/find-text`), the one
  livedocuments' and liveknowledge's Find bars use. Plain text, never a pattern, so nothing typed reaches a regular
  expression; one linear scan per text, whatever the query.
- **Match case** off (the default): letters match in either case. On: exactly as typed.
- **Whole word** off (the default): any run of the text. On: a match whose either end touches a letter, digit, mark or
  underscore is passed over ("cat" finds "the cat sat", never "concat" or "cats").
- **This tab / All tabs** (default This tab): the tab on show, or every tab in the tab bar's order. Choosing All tabs
  loads every tab not opened yet first (the search sweep, [per-tab storage](../006-document/per-tab-storage.md)); while
  they load the list says "Loading tabs…". A tab that cannot load is left out, and the summary says so ("1 tab could
  not be searched").
- **Rich text is matched over its plain text** (the `label` every formatted label mirrors, `runsPlainText`), so a
  match that runs across differently formatted runs ("**Pay**ment") is found like any other.
- The query is at most 500 characters (`FIND_QUERY_MAX`). An empty query finds nothing. Line breaks in a label are
  matched as they are; the field takes one line.
- Matches never overlap, left to right inside a text; texts in the order of their element on the tab, then field
  order (title, subtitle, label, cells row by row, code, note).
- Options and the query stay as they were for as long as the editor stays open; they are never saved or synced.

## The list

- **Grouped by tab**, in the tab bar's order. Each group's heading is the tab's name and its count ("Payments · 4").
- **Each match is a row**: what it is in (the "Named in the list as" column above), and the text around the match,
  up to 32 characters each side, cut at a word where one is near, with an ellipsis where it was cut; the match itself
  is marked (bold on the brand's tint). Line breaks show as spaces.
- **A summary line** over the list: "14 matches in 6 tabs", "1 match", "No matches". Past 5,000 matches the count reads
  "5,000+" (`FIND_REPLACE_MATCHES_MAX`) and the search stops there. The list shows the first 300 rows
  (`FIND_REPLACE_ROWS_MAX`) and a line under them, "Showing the first 300. Replace All changes every match.";
  Previous and Next still step through all of them.
- **The current match** is the row marked current (a brand edge, `aria-current`). It starts as none; pressing a row,
  Next or Previous makes one current. Next with none current starts at the first match on the tab on show (the first
  of all when it has none). After an edit (anyone's) the current match is the same text at the same place when it is
  still there, else the next one after where it was.

## Going to a match

Pressing a row, or Next / Previous (or Enter / Shift+Enter in the Find field):

1. switches to its tab when it is on another (the tab's own entry fit is skipped, so the view lands on the match);
2. selects the element, as a click on it would;
3. brings it into view in the canvas left free of Find & Replace's panel, no closer than 100%, so the match and its
   selection toolbar are never behind the panel (the Map's fit clear of a panel, `fit-clear-of-panel`, as Draw with
   AI frames its drawing). On a phone the sheet steps aside for the peek, so the frame is the whole canvas.

Next after the last match goes round to the first, Previous before the first to the last.

**On a phone** Tools is a drawer over most of the canvas. Going to a match there steps Tools aside (footer-tools-menu.md
"Stepping aside") so the canvas shows the selected element, and a bar at the foot holds "Match 3 of 14", Previous,
Next and **Show List**, which brings the drawer back. Escape does as Show List.

## Replace

- **Replace** swaps the current match for the Replace field's text, then makes the next match current and goes to it.
  With no current match it goes to the first match instead of replacing (so nothing is ever changed unseen).
- **Replace All** swaps every match in the scope (This tab or All tabs) at once: **one commit through the editor's one
  commit path, one undo step**, however many elements and tabs it touches. Undo puts every one back.
- The summary then reads **"Replaced 14 in 6 tabs"** ("Replaced 1 in 1 tab"), in a polite live region, until the query,
  an option or the scope changes. When some matches were held (below), it adds "2 locked were left."
- The Replace field may be empty: the match is removed.
- Replacing never touches a field this tool does not search, and never changes an element's id, place or style.
- **Formatting is kept.** In rich text the new words take the formatting of the run the match starts in; a match that
  runs across differently formatted runs is replaced as one, its words in the first run's format, and every other
  run's text and format stay as they were. The plain `label` (or `note`) stays exactly the runs' text. A label left
  with no formatting at all drops its runs, as an edit by hand does.
- **Sizes.** A text box that hugs its words is fitted to the new ones, as typing them would; every other box keeps its
  size.
- **Held matches** are listed but never replaced: a locked element, an element on a locked layer, any element on a
  locked tab (a lock icon and "Locked" on the row), and a table whose cells come from a Sheet ("From a Sheet": the next
  read would put the Sheet's words back). Replace on a held current match does nothing but say why; Replace All passes
  over them.
- Buttons: **Replace** (secondary) and **Replace All** (primary), side by side at the foot. Replace All is disabled with
  no match; Replace with no match at all.

## Sync

Replace and Replace All change tabs only through the editor's commit (`commitTabs`), the path every edit takes: the
autosave writes each tab touched and the room sends each tab's changed elements to everyone with the diagram open,
on every tab touched, never a direct write. A tab someone else has open, or is editing, is still replaced; their own
edit to the same element meets this one as any two edits to one element do ([realtime conflict
resolution](../012-collaboration/realtime-conflict-resolution.md)). A tab not yet loaded in this browser is loaded
before it is searched, and never written while it is only the empty placeholder.

## States

| State         | What shows                                                                                                   |
| ------------- | ------------------------------------------------------------------------------------------------------------ |
| Nothing typed | The fields and options; under them "Type to find text on this tab." (or "…on every tab.")                    |
| Empty diagram | "There is no text on this tab yet." (All tabs: "There is no text in this diagram yet.") The fields stay.     |
| Loading tabs  | "Loading tabs…" with a small spinner, the list as found so far on the tabs already here                      |
| No matches    | "No matches for “query”." and, with Match case or Whole word on, "Try turning off Match case or Whole word." |
| Matches       | The summary, Previous / Next, the grouped list, Replace and Replace All                                      |
| Replaced      | "Replaced 14 in 6 tabs", the list found again (empty when every match was replaced)                          |

## Keyboard and screen reader

- Opening it focuses the Find field. Tab order: Find, Replace, Match case, Whole word, This tab / All tabs, Previous,
  Next, the list, Replace, Replace All.
- **Enter** in Find goes to the next match, **Shift+Enter** to the previous; **Enter** in Replace replaces the current
  match; **Alt+Enter** (⌥↩) in either field is Replace All. Escape leaves the tool, as in every tool.
- Match case and Whole word are toggle buttons (`aria-pressed`), named in full; This tab / All tabs is a radio group.
- The list is a set of groups (one per tab, named by its heading) of buttons; Up and Down move between rows, Home and
  End to the first and last. Each row's name reads its kind, its tab and its text ("Square on Payments: …Payment
  Service…"), and "locked" when held.
- The summary and every result ("Replaced 14 in 6 tabs") are spoken through a polite live region.
- Every state is drawn in light and dark, focus rings on every control, touch targets of at least 44 px on a phone.
  No motion beyond Tools' own.

## Performance

A diagram of 10 tabs and 1,000 elements on each finds a query on every tab in well under a frame's work on the
reference laptop: each tab's searched texts are read once per version of the tab (kept by the tab's identity, so an
edit re-reads only the tab it changed) and the scan is linear. A unit test holds it to its CPU budget
(`cpuBudgetMs`). Typing never waits on the search: the list follows the deferred query. Replace All over the same
diagram is one commit.

## Telemetry

`UI / Opened / FindReplace` when the tool opens; `UI / Used / FindReplace` for each Replace; `UI / Used /
FindReplaceAll` for a Replace All that changed something. Never the query, the words, a count or an id.

## Not in it

Patterns (regular expressions), replacing in comments or names, reading text in images, finding across other
diagrams (that is Search), and a replace preview per match.
