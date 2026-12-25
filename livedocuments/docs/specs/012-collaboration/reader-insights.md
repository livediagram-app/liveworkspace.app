# Reader Insights

> Built in `apps/api/src/reader-insights/` (the store and its routes) and `apps/editor/components/reader-insights/`
> (the recorder, the readers' line and the tool). Blueprint: [reader-insights.md](blueprints/reader-insights.md).

The owner of a shared deck or article can see whether it was read and where readers stopped: how many times it was
opened, by how many people, how far they got and how long they spent on each slide or page. It is a tool in the
footer's Tools, in **Collaborate** ([footer-tools-menu.md](../../../../liveworkspace/docs/specs/004-index/footer-tools-menu.md)),
and every plan has it for the last 7 days; its longer history, 30 Days and All Time, is Pro's
([Subscription](../../../../liveworkspace/docs/specs/019-subscription/subscription.md) "Tiers and limits"; "Tiers"
below).

Thomas, 2026-12-18 (Work Tracker 1933): DocSend and Pitch sell exactly this to sales and fundraising teams, and
livedocuments could not tell an owner whether a shared document was read. Logged for his review once built, to keep or
drop.

Thomas, 2026-12-19 (Work Tracker 1971): "Maybe reader insights is free for 7 days but longer requires pro", and asked
whether Free should keep only 7 days of data: "Yes". So every plan sees the last 7 days, and Free keeps nothing older
than its owner can see.

## Domain language

| Term                | Means                                                                                                                                    |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| **reader**          | Someone who opens the document and may not edit it: a Viewer or a Participant, by name, through a team, or through a link.               |
| **open**            | One reader's visit, from the moment its first page counts to the moment they leave. One browser tab is one open.                         |
| **page on screen**  | The page under the middle of the reading view (the page someone is on, as the palette follows it), or the slide being presented.         |
| **page counts**     | A page that has been on screen for at least 2 seconds (`READER_PAGE_MIN_MS`) in one stretch. Until one does, nothing is recorded at all. |
| **reach**           | The pages an open counted. A page's reach is the opens that counted it.                                                                  |
| **time on a page**  | How long the page was on screen in an open, while the browser tab was showing, capped at 5 minutes (`READER_PAGE_CAP_MS`) an open.       |
| **reached the end** | An open counted the last page of a tab it read.                                                                                          |
| **named reader**    | A signed-in person the document is shared with (their team, or a pass they opened signed in), without GPC or DNT. Only they are named.   |
| **private reader**  | A reader whose browser sends Global Privacy Control (`Sec-GPC: 1`, `navigator.globalPrivacyControl`) or Do Not Track (`DNT: 1`).         |
| **recording**       | Reader Insights' switch is on for the document: opens are being kept, on every plan.                                                     |
| **longer history**  | The 30 Days and All Time ranges and 180 days of keeping: Pro's (`readerInsights` in the limits). Every plan has the last 7 days.         |

"Page" covers a slide, an article page, an infographic page and a flashcard alike: the panel says **Slide** on a tab of
slides and **Page** otherwise (the page kind, [Domain language](../003-system-architecture/domain-language.md)).

## Who is counted

- **Readers only.** A view counts only for someone whose grant is below Editor (a Viewer or a Participant). The
  owner's own views and every Editor's never count, whoever they are and however they came in. A reader's own views
  of their own document never count (they are its owner).
- **Not counted at all:** a Community visitor (the post's link is a content-only pass), an embed on another site (no
  cross-site recording), a workbench frame, an API token or agent, the MCP's view, and a document kept Offline.
- **Named, by person:** a signed-in account, through the document's team or a pass, without GPC or DNT. The panel
  shows their name, picture, when they last opened it, how far they got and how long they spent. livedocuments has no
  share-by-email: every share outside a team is a pass (the index's `shared_with` then remembers the account), and an
  access request granted by name is a pass too. So "shared by name" here means the reader is a known account the
  owner gave a pass to (or their teammate), and the reader's line tells them before anything is kept.
- **Anonymous:** everyone else who is counted: a guest (a pass opened without signing in) or a link visitor with no
  identity at all. A public link (a Community post) is not counted at all. They add to the totals and to each
  page's reach and time, never named. Each is counted as one person by a one-way hash of their identity and the
  document (`reader_key`), so the same guest opening twice is one person; a link visitor with no identity at all
  counts as a person each open.
- **Private (GPC or DNT):** they add an open and whether it reached the end, to the totals only. Nothing else of
  theirs is kept: no name, no person, no hash, no page reached, no time. Each of their opens counts as one person.
  The browser's signal is read twice: the editor sends `private: true` when `navigator.globalPrivacyControl` is true
  or `navigator.doNotTrack` is `'1'`, and the api treats `Sec-GPC: 1` or `DNT: 1` on the request the same way, so
  either is enough.

## What the reader sees

- **One quiet line** while their views are being recorded: "The owner can see that you opened this", under the tab
  bar at the top centre, small and slate, with an eye glyph, never a banner, toast or dialog. It is there from the
  moment the api says recording is on until they leave; it is never shown to someone whose views would not count (an
  Editor, the owner), nor while recording is off.
- Nothing else changes: opening and paging a shared document waits on nothing of this. The status read and every
  write go after the document has opened, off the path that draws it.

## What is recorded

Recording happens in the reader's editor (first party, `livedocuments.app` talking to its own api), never through a
third party, a pixel or a cookie, and never across sites.

- **Pages.** The editor follows the page on screen as the reading view comes to rest (250 ms after the last pan,
  scroll or zoom, as Pages mode follows it), and the presented slide while presenting a page slide. A page counts once
  it has been on screen for 2 seconds in one stretch. Its time runs while it is on screen and the browser tab is
  showing; a hidden tab stops every clock. Each page's time in one open stops at 5 minutes, so an idle tab doesn't
  skew it.
- **Batched.** The editor keeps an open's numbers in memory and sends them as one small write (`POST
…/reader-views`), cumulative, so a retry or a duplicate changes nothing: when the first page counts (that is the
  open), then at most every 30 seconds while something changed (`READER_FLUSH_MS`), and once as the tab is hidden or
  closed (`keepalive`). A busy public link writes at most twice a minute a reader, never per second.
- **Kept on the server per open:** when it was opened and last heard from, whether it reached the end, the named
  person's id (named readers only), the anonymous hash (anonymous readers only), and for each page counted its tab,
  its page id and its time (not for private readers). No address, device, location, referrer or text is kept.

## The switch

- **On by default.** Every document records, on every plan, until someone turns it off. Readers are told by their
  line.
- **In the tool.** The panel's foot holds the switch, **Record Readers**, for the owner and Editors. Turning it off
  stops recording at once: the api reads the switch on every write and keeps nothing more. What was recorded stays
  (to its expiry, "Keeping") and the panel still shows it, with a line saying recording is off. Readers already reading keep
  their line until they leave; their writes are dropped.

## The tool

**Reader Insights**, in Tools' **Collaborate** category after Walkthroughs, its glyph an eye in a viewfinder (`lucideScanEye`), its short name under the icon **Readers**, and its `?` this help article. Offered to the
owner and Editors of a document in the cloud (a grant at Editor, not confined to one tab), never to a Participant, a
Viewer, a link visitor at view or participate, a Community visitor, an embed or a workbench frame. Signed out (a
guest owner) it is still offered: a guest's document is Free with Pro on, and everyone's is Pro's with Pro off. It
opens inside Tools at Tools' width, on every plan, with no Pro mark on its icon.

- **Range.** A segmented control under the band: **7 Days**, **30 Days**, **All Time** (180 days, all there is). It
  opens on 30 Days where the owner's plan has the longer history and on 7 Days where it doesn't: the first read asks
  for no range and the api answers with the one it chose. Changing it reads again.
- **The longer history on Free** (Pro on, the owner's plan without it): 30 Days and All Time stay in the control,
  each with the small round Pro mark after its name, and choosing one never switches the range or reads older opens.
  Instead it opens the upgrade prompt, the subscription's usual way: the upgrade dialog on Reader Insights for someone
  who may upgrade the owner, Ask an Admin for a team's member, and for anyone else (an Editor who cannot act on the
  owner's plan) the note below comes into view. The arrow keys move between the ranges the plan has and pass over the
  locked two; a click, Enter or Space on one opens the prompt. Under the numbers, the shared Pro note (`box`) says
  "Free shows readers from the last 7 days. Pro shows 30 days and all time, and keeps them for 180 days.", with See
  Pro or Ask an Admin, and for someone who cannot act on the owner's plan "Readers from the last 7 days are shown for
  this document." (no plan named).
- **Totals.** Three tiles in a row: **Opens**, **People**, **Reached the End** (a percentage of the range's opens),
  with one sentence above them for a screen reader and for the copy: "23 opens, 14 people, 61% reached the end".
- **Pages.** One row a page of the open tab, in the tab's order, numbered ("Slide 3" or "Page 3"): a bar of its reach
  as a share of the opens that read the tab, the count beside it ("14 of 23"), and the average time spent on it
  ("1m 12s", over the opens that counted it, private readers not among them). The page where the most readers left
  (the largest fall in reach from one page to the next, at least two opens) wears an amber **Biggest Drop** mark, so
  the drop-off stands out. A tab with one page shows its one row. More than one tab: the rows are the open tab's, and
  a line says so ("Pages of “Pitch”").
- **People.** The named readers, most recent first: their picture or initials, their name, when they last opened it
  ("2 days ago"), how far they got on the open tab ("Slide 7 of 12", or "Finished" for the last) and their time over
  the range. Opens from anonymous and private readers are summed in one quiet line under them: "Plus 9 opens not
  named: guests, and readers who asked not to be tracked." At most 100 people are listed, most recent first.
- **Empty.** No opens kept at all (none the plan can see, whatever the range; the read's `kept`): the explainer (art: a deck with a reach curve and an eye), title **No Readers Yet**,
  "Share this document and see who opened it and how far they read.", steps: "Share it with a pass from Share.",
  "Readers see a line saying you can see they opened it.", "Come back here to see who read how far." On a range with
  none but older opens: the tiles at 0 over "No opens in the last 7 days." (or 30). Nobody named among the range's
  opens: "Nobody signed in has opened it yet." under People.
- **Loading.** Skeleton tiles and three skeleton rows in their final shape, `aria-busy`, nothing moving when they land.
- **Failed.** "Reader Insights couldn't load." with **Try Again**, never the empty state.
- **Off.** The switch off: the tiles and rows still show what was kept, and a line over them: "Recording is off.
  Readers are not being counted."
- **Free** (Pro on, the owner's plan without the longer history): everything above for the last 7 days, the totals,
  each page's reach and time and the people, the switch at the foot, and the locked ranges and the Pro note as in
  "The longer history on Free".

## Share roles

| Role                                       | Reader Insights                                                                     |
| ------------------------------------------ | ----------------------------------------------------------------------------------- |
| Owner                                      | The tool, the switch. Their views never count.                                      |
| Editor (by name, team or an edit link)     | The tool, the switch. Their views never count.                                      |
| Participant                                | No tool; the api refuses (403). Counted as a reader; sees the line while recording. |
| Viewer                                     | No tool; the api refuses (403). Counted as a reader; sees the line while recording. |
| Link visitor at view or participate        | As a Viewer; never named.                                                           |
| Tab-scoped link                            | No tool (any level). Counted as a reader below Editor; never named.                 |
| Community visitor, embed, workbench, token | No tool, not counted, no line.                                                      |

The server is the rule ([Share roles](../013-workspace/share-roles.md)): the editor's `can` only decides whether the
icon is drawn.

## Tiers

With Pro off nothing here is Pro's: every document records, keeps its opens 180 days and reads every range. With Pro
on, every plan records and reads the last 7 days, and the longer history is the subscription's `readerInsights`, a yes
or no: Free has none, Pro and Pro for Teams have it.

| Plan                  | Ranges                    | An open recorded now is kept |
| --------------------- | ------------------------- | ---------------------------- |
| Free                  | 7 Days                    | 7 days                       |
| Pro, Pro for Teams    | 7 Days, 30 Days, All Time | 180 days                     |
| Pro off (self-hosted) | 7 Days, 30 Days, All Time | 180 days                     |

- **The owner's plan decides**, for the owner and every Editor alike (the team's plan for a team's document): what a
  document records, how long it keeps it and which ranges it reads. It is decided on the server from the owner's
  entitlement, never the browser, and an Editor sees exactly the ranges the owner does. A grant that names no owner
  is read as Free, so nothing past 7 days is shown or kept on a guess.
- **The api enforces the ranges.** A read of 30 Days or All Time for a document whose owner's plan lacks the longer
  history is refused (403, `range_needs_pro`), never answered with fewer or older opens, so a range that only lived in
  the panel could not leak them. A read that names no range gets 30 Days where the plan has it and 7 Days where it
  doesn't.
- **Upgrading** starts the longer history from then on: opens recorded after it are kept 180 days. There is nothing
  older to reveal: an open recorded on Free is never shown past its 7 days, even before the upkeep deletes it.
- **Downgrading deletes nothing** (Subscription, "An owner over a new limit keeps what they have"): opens recorded on
  Pro keep to their 180 days but are hidden past the last 7 days, and show again if the owner has Pro again before
  they expire. Opens recorded after the downgrade follow Free's 7 days.

## Keeping

- **By the plan it was recorded on.** An open recorded while the owner's plan has the longer history is kept for 180
  days from when it was opened (`READER_VIEWS_KEEP_DAYS`); one recorded on Free for 7 days (`READER_FREE_DAYS`). Each
  open remembers which (its `pro` mark, set when it is first written and never changed), so a plan change never
  shortens or lengthens what was already kept. The document's daily upkeep deletes each past its expiry, with its
  pages. Reads never show an open past its expiry, even before the upkeep runs.
- **With the document.** Every open lives in the document's own storage, so deleting the document for good (out of
  the Trash) deletes them with it. A document in the Trash records nothing.
- **A closed account.** A reader whose account closes stops being named: their opens stay in the totals as one
  anonymous reader's, under a key made of nothing of theirs (`forgetReaderStatement`).
- **Bounded.** At most 500 pages an open (`READER_VIEW_PAGES_MAX`), ids up to 64 characters, and at most 20,000 opens a
  document in 180 days (`READER_VIEWS_MAX`): past it the oldest open goes as a new one arrives.

## Privacy

The privacy policy's livedocuments section says all of this in plain words
(`liveworkspace/apps/site/app/privacy/app-sections.tsx`, "Reader Insights"): first party only, no third parties, no
cross-site tracking, named only for signed-in people the document is shared with, GPC and DNT honoured, readers told,
kept 7 days on Free and 180 days on Pro, deleted with the document, and a switch. So "No ads or trackers" stays true.

## Telemetry

Opening the tool sends `track('UI', 'Opened', 'ReaderInsights')`, counted under the dashboard's Other Panels Opened.
Nothing about readers, and nothing about the switch, is ever sent to telemetry.

## Help

[Reader Insights](../../../../liveworkspace/apps/help/app/collaboration/reader-insights/page.mdx) in the help centre's
Collaboration category.
