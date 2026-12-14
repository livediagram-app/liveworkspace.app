# Templates

Plan is the one editor mode ([Editor mode](editor-modes.md)), so the templates people start from are **Plan's**:
`isPlanTemplate(kind)` in `packages/templates/src/template-modes.ts` is the one place they are declared: Blank Plan,
Blank Spreadsheet, Blank Form, the [Plan templates](../026-plan/plan-templates.md) (Kanban Board, Project Planner, Bug
Tracker and the rest, each setting up a way of working across tabs), the twelve
[spreadsheet templates](../026-plan/plan-templates.md#spreadsheet-templates) and the
[form templates](../030-forms/forms.md) ("As templates"). Start Planning offers them
([Plan mode](../026-plan/plan-mode.md#starting-a-board)) and its search finds only them; `/new?template=<kind>` makes
one directly ([New project route](new-project-route.md)).

Every `TemplateKind` is one of those except `blank`, the empty tab. A template carries no mode, the picker has no mode
filter, and a card no mode glyph ([Editor mode](editor-modes.md#other-mode-ids)).

## The blanks

`BLANK_TEMPLATES` lists the blanks, in the order the landing page's Blank Slate shows them: **Blank Plan**
(`blank-plan`, an empty tab that opens on Start Planning), **Blank Spreadsheet** (`blank-spreadsheet`, one tab holding
an empty Sheet that fills it, [Sheet store](../029-sheets/sheet-store.md#template-starts)) and **Blank Form**
(`blank-form`), then the catalogue's other blanks. A blank (`isBlankTemplate`) is in no category and on no category
shelf, and leaves the tab's name as it was.

## Hidden templates

A template may be **hidden** (`hidden: true` on its definition in `packages/templates/src/templates.ts`): it never
appears in a listing (Start Planning's grids and search, the template picker, the MCP's `list_templates`) but stays
buildable by name through `buildTemplate`, for an entry point that names the kind directly. No template sets it
today; its last user was the retired guided-tour sample. The flag stays because the listing paths already filter on
it, and `templates.test.ts` asserts the set is empty. A hidden template ships no preview.

## Popular

`POPULAR_TEMPLATE_KINDS` (`packages/templates/src/popular.ts`) is a short curated list of Plan's templates, Blank Plan
first: what the Explorer's welcome and the marketing gallery lead with.

## Testing

- Popular leads with Blank Plan and holds only Plan's templates (`popular.test.ts`).
- Every form template is Plan's (`form-templates.test.ts`).
- The blanks are in no category, and every other template in exactly one (`template-categories.test.ts`).

## The tab's name

- A template picked on Start Planning or on /new names the tab it fills after itself (a Kanban Board's tab is
  "Kanban Board"): the template's own name for the tab where it gives one
  (a Plan template's tabs), else for a Board or Sheet template the board's title, else the template's title. It does
  so whatever the tab was called before. A blank template leaves the name as it was (`templateTabName`).

## The project's name

A new plan is named after what it is, so plans can be told apart in the Explorer at a glance (Work Tracker 1645): never
"Untitled" in front of a template's name, and never the same default name twice in a row.

- **A template names it after itself**, on /new, in a workspace frame's create in place and when picked on Start
  Planning: "Kanban Board", "Hiring Pipeline", "Sprint Board", a blank naming what it makes ("Spreadsheet", not "Blank
  Spreadsheet"), no template or Blank "Untitled plan" (`defaultNameForTemplate`).
- **A blank plan takes a name from its first board or card**: a board, sheet, form, dashboard or visualisation picked
  for its first tab on Start Planning names it after the title that tab takes ("Bug Tracker", "Gantt Chart"), read
  once the tab has changed (`usePlanStartProjectName`); otherwise the first card given a title in the session names it
  after that title ("Launch the site", cut to the [name length](../006-project/name-length.md),
  `useFirstCardProjectName`). The first element's label still names a blank canvas plan, as livediagram names a tab
  after its first label.
- **Numbered, never twice the same.** A default name already worn by a recent plan of this browser's (one it named in
  the last 30 days, `recent-plan-names.ts`, or one of its Offline plans) gets the next free number: "Sprint Board",
  then "Sprint Board 2", "Untitled plan 2". The plan being named never counts against itself.
- **Only while the plan still has a default name**: "Untitled plan" (numbered or not), a template's name (numbered or
  not), the "Untitled <template>" names plans were given before (`isDefaultProjectName`), or the legacy "Untitled
  project" and "Untitled diagram". A name someone gave it, or the first element's label the editor named it after, is
  kept. A name typed in the editor's rename is marked as the person's in this browser (`markNamedByPerson`), so it is
  never replaced even when it reads like a default one ("Sprint Board").
- Only for the project's **first** tab: a template filling a later tab names that tab, not the project.
- Start Planning's picks and the first card name it only from a change seen in the session (opening a project on a
  Plan tab, or with cards, is not a start), only for someone who can edit, and a name the start gave the project
  itself (a template's) is kept.
- It is the project's name like any other: saved with it, shown in the header and the Explorer at once, and changed
  by renaming. No telemetry: it is not a person's rename.
