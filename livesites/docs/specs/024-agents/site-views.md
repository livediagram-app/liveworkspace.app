# Site views

**Status: built.**

A **view** is a read-only text projection of a site, each answering one kind of question at the lowest token cost.
Views are what an agent reads by default; JSON is what it asks for.

| View       | Answers                         | Holds                                                                                                 |
| ---------- | ------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `site`     | What is this site made of?      | Its pages, routes, sections, theme and publishing ([The site view](site-for-agents.md#the-site-view)) |
| `overview` | What is stored under this site? | A line for its tab: pages and sections, open threads, the revision, the last edit                     |
| `comments` | What are people saying?         | Open threads, each with the ref it is answered by, every comment in full                              |

- `site` is the default. An agent changes what it prints with `change_site`.
- The comments view opens with a header line naming the tab, what it holds and its `rev`, so a later write can carry
  it as a base. The overview opens with the site's name, its tab count and its last edit.
- A section's thread is hosted by a hidden element ([The site model](../030-site/site-model.md)), so a thread's
  **ref** is that host's: the shortest prefix of its id unique within the tab, at least 4 characters. The comment
  verbs and tools also take the section's own id.
- A tab with no site says `no site yet`, and one that still stores drawn elements from before livesites was a website
  builder says how many (`3 older drawn elements`). They are counted, never listed: `format: "json"` (the CLI's
  `--raw`) returns the stored tab with them in it ([No drawn elements](site-for-agents.md#no-drawn-elements)).

The views of drawn elements (`outline`, `graph`, `layout`, `show`, `find`, `lint`, `diff`, `pages`, `components`) are
gone with the canvas that drew them. The api answers one with `400 elements_retired`, the MCP and the CLI in the same
words, each pointing at the `site` view.

## Budgets

- `--budget <tokens>` fits a view to a budget by keeping whole lines in order. Tokens are estimated at characters ÷ 3.
- The api and the CLI apply no budget unless asked; the MCP's `read_site` applies 8,000 tokens unless its caller
  passes another.
- A view never truncates silently: it ends with one line naming what it left out and the command that shows it, in the
  syntax of the door it was read through (`… 2 resolved threads hidden: view --all` in the CLI,
  `read_site {"all":true}` in the MCP). The site view prints one page or section in full when it fits, and past its
  budget shortens the longest texts first, counting them
  ([The site view](site-for-agents.md#the-site-view)).

## Where views are made

- One package, `@livesites/site-views`, holds every view as a pure function of a tab.
- The api serves two: `GET /api/sites/:id/tabs/:tabId?view=comments` and `GET /api/sites/:id?view=overview`, as
  `text/plain`, or as JSON with `json=1`. The site view is made by the MCP and the CLI from the plain tab, with the
  publish state beside it.
- The MCP's `read_site` returns a view's text first, then one line of JSON naming the site, the tab, its revision and
  its link. It returns the stored tab with `format: "json"`, and attaches a PNG only with `image: true`.
- Each view the api answers counts one anonymous `Agent·Viewed` event typed by the view's name
  ([Telemetry](../017-telemetry/telemetry.md)).
