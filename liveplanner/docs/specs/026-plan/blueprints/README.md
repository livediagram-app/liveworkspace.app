# Plan blueprints

Follow the references below only as needed; never upfront.

- ./board-widgets.md - when implementing board widgets: the kinds and edits, the header zone, the palette tiles and drop
- ./item-types.md - when implementing item types: the catalogue model and checks, its column and route, the Card Types panel, the type editor and every consumer
- ./card-conditions.md - when implementing card conditions: the condition model and check, Show When tabs, Entry Rules on every move path, state rename and the status track
- ./item-store.md - when implementing items: the items package, the plan's table, REST routes, room op, editor slice, offline store, undo
- ./automations.md - when implementing Automations: the rule model, the plan's tables, the queue and runner, the routes and the editor's screen
- ./plan-board.md - when implementing the Plan board or Plan card: element fields, SVG render, editor components, drag, keyboard, item panel, Fill Tab (boards and Sheets), Focus
- ./board-layouts.md - when implementing board layouts: the layout and Rows' settings, `doneFrom`, the Rows view, ticking, Configure's Layout, the export and the agent doors
- ./plan-views.md - when implementing plan views: the plan-view element, view ids, the pure models, the view components and their tiles
- ./plan-tour.md - when implementing the Plan tour: the shared tour engine and stage, the host, the steps on the tour subject, and the old tour content's leftover sweep
- ./plan-agents.md - when implementing the agent Plan tools: the plan route, naming, card type changes, board placement, the MCP and CLI doors
- ./linked-boards.md - when implementing linked boards: the Actions board, linked cards, the heal, Won't Do and the links between canvas and board
- ./tracker-import.md - when implementing the import from another tool: the readers, the plan and preview, imported comments, the editor's Import dialog view and the agent doors
- ./plan-file.md - when implementing the whole plan file: the Export dialog's Whole Plan, the Import dialog's A Whole Plan row, the api's file routes and their checks
- ./plan-ai.md - when implementing Plan AI: the ask and its reader, the api route, the editor's Tools icon, its view, tab readers and each kind's changes
- ./describe-a-plan.md - when implementing Describe a Plan: the ask and the reply's reader, the api route and its per-account count, the editor's entry, dialog and preview
- ./github-pull-requests.md - when implementing GitHub pull requests: the Pull Request field's reading module, card mentions, every consumer of the kind, and the parts still to build (webhook receiver, connection, state, rules)
- ./calendar-feed.md - when implementing the calendar feed: the plan's feed table, the token, the access check, the .ics writer and the route, and the My Work feed through the index
- ./public-roadmap.md - when implementing the public roadmap: the roadmaps table, the managing routes, the allowlisted public read and the vote, Votes as a sort field, the Publish Roadmap dialog and the public page
- ./email-to-board.md - when implementing Email to Board: the addresses table and directory, the managing routes, the Worker's email door, the delivery and the card, the dialog
- ./card-from-photo.md - when implementing Add from Photo: the ask and its reader, built-in AI pictures, the api route, the camera button, the dialog and the add
- ./session-tabs.md - when implementing Session tabs: the `session` tab kind and `Tab.session`, the queue and target stage rules, the outcome route and history entry, the page, the fill button and the facilitator
- ./catch-up.md - when implementing Catch Up: the grouping model, the chart, the plan-wide history read, the AI summary route, the last visit, the badge and the tool
- ./forecast.md - when implementing Forecast: the pure history, scope and seeded runs, the `forecast` plan view settings, the Tools view, the chart, the widget and Add to Dashboard
- ./DEFAULTS.md - when a Plan blueprint applies a default the spec leaves open
- ./COMPLETENESS.md - when checking which completeness categories a Plan blueprint covers
