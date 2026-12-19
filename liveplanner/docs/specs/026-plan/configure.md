# Configure

Every plan surface that has settings is set up the same way: a **Configure** panel, the one a board on a Board tab
opens ([Configure](plan-board.md) under "The board set-up"), and no cog menu of collapsible sections anywhere (Work
Tracker 1981; Thomas, 2026-12-19: "I want the same for sheets and anything else in liveplanner using the cog menu,
make it look nice like configure with some easy presets and fine tuning").

## The panel

- **Frame**: `ClusterPanel` with the [dialog hero header](../../../../liveworkspace/docs/specs/004-index/dialog-hero-header.md),
  titled **Configure <Kind>** (Configure Board, Configure Sheet, Configure Form, Configure Dashboard, Configure
  Chart, Configure Slot), each with its own hero drawing, the line "Start from a preset, then fine-tune any part." (Configure Slot's own:
  "Its name, what it shows, and slots beside it."), and Help where the surface has an article. On a
  screen wider than a phone it flies up from its corner button; without one on screen it is a centred dialog; on a
  phone a bottom sheet. Nothing dims, each change applies live, a click outside, Escape or the close button closes it.
- **Suggested for This <Kind>**: presets, each a small drawing of what it does (80 by 56, in the hero's tokens and
  the product palette's hues, light and dark), its name, a line on what it does and, when the surface's own content
  gives one, why it suits it. The one it is set up as now is marked with the brand's ring. A preset only changes
  settings: it never deletes a row, a cell, a card, a response or a slot, so trying one is safe, and it is one undo
  step. A surface with no preset that fits shows none.
- **Fine-Tune**: a tile per part of the set-up, each with its glyph, its name and how it stands now ("1 row, no
  columns"). A tile opens that part's controls, the ones the cog's section held, unchanged, in a popover coming out
  of it (300 px wide unless the part needs more), the rest of the screen dimmed behind it; pressing the tile again,
  a press outside or Escape closes the popover alone. On a phone the controls rise as a bottom sheet over Configure's
  own, headed by the part's name. Three tiles a row, two at medium widths, one on a phone.
- **In a Dashboard slot**: the slot's toolbar (Open Tab, Duplicate, Clear, Remove) heads the panel as its own group,
  **Slot Actions** (not "This Slot", which the Add a Slot drawing's centre says), above the presets: one bordered
  card fitted to its buttons, each an icon and its word, no line inside it.
- **The hero's corner piece** stays low in the band, at most 96 by 30, its still parts from 14px down its box and
  its bobbing part from 21px, so even at the top of its bob it stays 12px or more below Help and the close, on every
  Configure.
- **One piece, shared**: the dialog shell, the hero, the preset row and its cards, the tiles and their popovers are
  one set of parts (`components/plan/configure/`), the board's too. A section of settings written once
  (`BoardSettingsSection`) is a Fine-Tune tile inside Configure; the panels that hold the sections (a Sheet's, a
  chart's, a dashboard's, a slot's) are not copied.

## Where it opens

| Surface                                    | Way in                                                                              | Presets                                                         |
| ------------------------------------------ | ----------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| A Board tab's board                        | The corner's **Board** tool ([plan-board.md](plan-board.md))                        | The board's ([plan-board.md](plan-board.md))                    |
| A Sheet tab's Sheet                        | The corner's **Sheet** tool, left of Style; the Sheet's header has no cog           | Sheet presets (below)                                           |
| A Sheet elsewhere (a tab, maximised, slot) | The cog at the end of its header, now opening Configure Sheet                       | Sheet presets                                                   |
| A Form tab                                 | The corner's **Form** tool, left of Style; the status bar has no Settings button    | Form presets (below)                                            |
| A Dashboard tab                            | The corner's **Dashboard** tool, left of Style; no cog card at the page's top right | The layouts, while nothing is in a slot (below)                 |
| A chart (a visualisation)                  | The cog at the end of its header, opening Configure Chart                           | Grouping and swimlane presets, where the chart has them (below) |
| A board maximised from a Dashboard slot    | Its header's cog, opening Configure Board                                           | The board's                                                     |
| A slot with no cog of its own              | The slot's cog, opening Configure Slot: the slot toolbar and the Slot section, open | None                                                            |

- **Corner tools** (Sheet, Form, Dashboard) are tools in Tools' Canvas group, pinned by default where they show, as
  Board is ([The corner's buttons are tools](../../../../liveworkspace/docs/specs/004-index/footer-tools-menu.md)).
  Each shows on its own kind of tab only, and only one is offered at a time. Pressing it again closes the panel.
- **Roles**: only someone who may change the surface's settings sees its way in: an Editor (for a Sheet, one who may
  shape it). A Participant, a Viewer or a link visitor sees no Configure, no cog and no corner tool. What a Sheet's
  cog showed them before is elsewhere: the totals in the status bar's menu, the title in the header, and **Download
  CSV** as a button of its own in the header of a Sheet not filling its tab (a Sheet tab's is the tab's Export
  dialog).
- **Opening on a part**: something that asks for one part (Tab Style's Sheet Settings row, the form's "Fix" for
  Responses Go To) opens Configure with that part's popover open.

## Sheet presets

Settings only: gridlines, headers, cell size and freeze, one write and one undo step. The header row is read from the
sheet: the first of its top ten rows with two or more filled cells and a filled row under it (row 4 on a template,
under its title and subtitle), else row 1; the presets freeze through it, within the freeze limits.

| Preset      | Cells   | Gridlines | Headers | Frozen rows | Frozen columns |
| ----------- | ------- | --------- | ------- | ----------- | -------------- |
| Simple List | Default | On        | On      | The header  | None           |
| Tracker     | Compact | On        | On      | The header  | 1              |
| Budget      | Default | Off       | Off     | The header  | None           |
| Inventory   | Compact | On        | On      | The header  | 2              |
| Roomy Entry | Roomy   | On        | On      | The header  | None           |
| Clean Page  | Roomy   | Off       | Off     | None        | None           |

- Its reason, when the header is not row 1: "Your header is row 4".
- No preset adds a column or a rule: the cog's Data Validation and Conditional Formatting stay Fine-Tune's.
- Fine-Tune: Sheet Setup, Sheet Options, Cells, Freeze, Calculations, Named Ranges, Data Validation and Conditional
  Formatting, as [Sheet Settings](../029-sheets/sheet.md#sheet-settings) lists them, then a slot's Slot section in a
  Dashboard slot.

## Form presets

Settings only, never the questions, the responses or where they go. A message is set only while the form has none
of its own, so a message someone wrote is never replaced. A message that is another preset's, word for word, counts as
none: picking Quick Poll after Sign-Up Sheet gives the poll's messages, and a closed message the new preset has none
for is cleared, so a Survey never says "Sorry, every place has gone."

| Preset        | Width  | Closes                       | Limit | Confirmation (when unset)                        | Closed message (when unset)  |
| ------------- | ------ | ---------------------------- | ----- | ------------------------------------------------ | ---------------------------- |
| Survey        | Narrow | Never                        | None  | Thanks for taking part. Your answers are in.     |                              |
| Request Form  | Wide   | Never                        | None  | Thanks, your request is in. We will be in touch. |                              |
| Sign-Up Sheet | Narrow | Never                        | 50    | You are signed up. See you there.                | Sorry, every place has gone. |
| Event RSVP    | Narrow | Two weeks from now, at 17:00 | None  | Thanks for letting us know.                      | RSVPs have closed.           |
| Quick Poll    | Narrow | A week from now, at 17:00    | None  | Thanks for voting.                               | This poll has closed.        |
| Feedback      | Wide   | Never                        | None  | Thank you for the feedback. Every word is read.  |                              |

- Marked while the width, the limit and whether it closes match.
- Fine-Tune: **Responses Go To** (480 px, the cog's picker), **Taking Responses**, **Layout** and **Messages** (the
  cog's Settings, each group its own tile). **Show Me Around** sits in the header, beside Help (not on a phone, where the title needs the room: the
  Forms tour stays on Learn).

## Dashboard presets

The layouts, drawn as now, offered as presets only while no slot holds anything (starting over then loses nothing).
Once a slot holds something, Fine-Tune's **Layouts** tile keeps starting over, with Undo in a toast, as ever.
Fine-Tune: Dashboard Setup, Background, Layouts. **Show Me** sits in the header, beside Help (not on a phone, where the title needs the room: the
Dashboards tour stays on Learn).

## Chart presets

A chart that groups (Cards by Field and the like) is offered **By Status**, **By Person**, **By Priority** and **By
Card Type**, each where its card types have it; a Gantt chart **No Swimlanes**, **By Person**, **By Priority** and
**By Card Type** for its swimlanes. They use the board's own drawings. A chart with neither shows no presets.

## Telemetry

As before: `Sheet · Opened · Settings`, `Plan · Opened · BoardSettings`, `Plan · Opened · DashboardSettings`, and
`Plan · Opened · Configure<Kind>` for the Form, Chart and Slot. A preset: `Plan · Changed · Preset.<Kind>.<id>`
(`Preset.Sheet.simple-list`, `Preset.Form.survey`, `Preset.Dashboard.<layout>`, `Preset.Chart.people`), as a board's
is `Preset.<id>`. No new event names: every one rides an existing category and action.
