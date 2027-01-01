# Site views: blueprint

Derived from [Site views](../site-views.md), with the tab revision of [Agent changesets](../agent-changesets.md), the
route rows of [API](../../015-api/api.md) ("Agents"), `read_site` of [MCP server](../../015-api/mcp-server.md) §4.2 and
the events of [Telemetry](../../017-telemetry/telemetry.md). The spec decides; this file only adds engineering
precision. Defaults applied where the spec is silent are ledgered in [DEFAULTS.md](DEFAULTS.md) and cited as `VWn`.

Scope, by file:

| File                                                     | Role                                                                                      |
| -------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `packages/api-schema/src/site-views.ts`                  | View names, query parameters, JSON wire types, the retired element views and their words  |
| `../packages/design-model/src/element-refs.ts`           | Refs over element ids, shared with every product (`@liveworkspace/element-model`)         |
| `packages/site-views/src/model.ts`, `header.ts`          | `buildViewModel`, `headerFactsOf`: a tab's threads, its site's counts, its older elements |
| `packages/site-views/src/comments.ts`, `overview.ts`     | The two api-served views                                                                  |
| `packages/site-views/src/site-view.ts`                   | `siteView` ([Sites for agents](../site-for-agents.md#the-site-view))                      |
| `packages/site-views/src/view-text.ts`                   | A line's texts apart: printing them whole, shortening the longest to a budget             |
| `packages/site-views/src/budget.ts`, `elision.ts`        | Fitting whole lines to a budget, the closing line                                         |
| `apps/api/src/routes/site-views-route.ts`                | `parseViewQuery`, `answerTabView`, `answerOverview`                                       |
| `packages/agent-verbs/src/verbs/tab.ts`, `site-model.ts` | The CLI's `tab view`, `site view` and `site outline`, and the MCP's `read_site`           |

## Behaviour

- **Refs.** A ref is the element's id when the id is a slug, else its shortest unique prefix of 4 or more characters;
  an id whose prefix would hold anything but letters, digits, `_` and `-` prints as `id:"…"` (`VW1` to `VW3`). A label
  is never a ref.
- **Thread hosts.** A section's host (`section-thread-<sectionId>`) is a thread, never an older drawn element: the
  header's `elements` leaves it out.
- **The header** (`VW8`): `tab <ref> "<name>" · <n> pages, <m> sections` or `no site yet`, then `· <n> older drawn
elements`, `· threads <open> open/<total>` and `· rev <n>`, each only when there is one.
- **Comments** (`VW33`): a line a thread, `<kind> <ref> "<label>" · open · <count>`, then each comment indented,
  `<author> YYYY-MM-DD: "<text>"` in UTC. Resolved threads are counted, and shown with `all`.
- **Overview** (`VW37`): `doc <id> "<name>" · <n> tabs · edited <age>`, then the header's segments a tab. A tab
  outside a tab-scoped visitor's scope prints `(out of scope)` and its body is never read.
- **Budgets** (`VW38`, `VW40`): `ceil(UTF-16 length / 3)`; whole lines in order, then the elision line, which counts
  against the budget too. The header and the elision line always print. The site view (`detail`, `shorten`) finds by
  halving the greatest length, 60 or more, at which every text of a page or section fits with its closing lines.

## Interfaces and contracts

Both api doors are `guest-or-account`, token-usable and gated exactly like the plain GETs they extend, and answer
`text/plain; charset=utf-8` (or JSON with `json=1`), `Cache-Control: no-cache` and the tab read's `ETag` (`VW44`).

| Method | Path                                       | Query                                        | Failures                                                          |
| ------ | ------------------------------------------ | -------------------------------------------- | ----------------------------------------------------------------- |
| GET    | `/api/sites/:id/tabs/:tabId?view=comments` | `json=1`, `budget`, `all=1`, `door=cli\|mcp` | 400 `unknown_view`, `invalid_value`, `elements_retired`; 404; 410 |
| GET    | `/api/sites/:id?view=overview`             | `json=1`, `budget`, `door=cli\|mcp`          | as above                                                          |

- `budget` is an integer in `[1, VIEW_BUDGET_MAX]`; a flag takes `1`; a parameter its view does not take is
  `invalid_value`; a name no view ever had is `unknown_view` with the names this door takes (`VW43`).
- A retired element view is `elements_retired` with `ELEMENT_VIEW_WORDS`, before any body is read into a view.
- Both render after the plain read's gate and redaction, so a view shows exactly what the same caller's plain read
  does. No author id is ever printed.
- `overview` reads in-scope tabs in batches of `OVERVIEW_TAB_BATCH`, dropping each before the next (`VW47`).
- Every answered view sends `Agent` / `Viewed` / `Overview` or `Comments` off the response path (`VW51`).

## Observability

`[views] rendered comments`, `[views] rendered overview` (counts, milliseconds; a warning past `VIEW_SLOW_MS`),
`[views] invalid request` (parameter, code) and `[views] elements-retired` (view), never content.

## Testing

| Spec rule                                                  | Test                                                                              |
| ---------------------------------------------------------- | --------------------------------------------------------------------------------- |
| Refs and slug ids                                          | `../packages/design-model/src/element-refs.test.ts`                               |
| Header: site counts, older elements, thread hosts left out | `packages/site-views/src/header.test.ts`, `model.test.ts`                         |
| Comments: open, resolved, `all`, budget                    | `packages/site-views/src/comments.test.ts`                                        |
| Overview: lines, ages, out of scope                        | `packages/site-views/src/overview.test.ts`                                        |
| Elision line for each door                                 | `packages/site-views/src/elision.test.ts`                                         |
| The site view                                              | `packages/site-views/src/site-view.test.ts`                                       |
| Every word of a section; the budget; what was shortened    | `packages/site-views/src/site-view-words.test.ts`                                 |
| Query, gates, retired views, telemetry                     | `apps/api/src/routes/site-views-route.test.ts`                                    |
| `read_site`, `site view`, `tab view`                       | `apps/mcp/src/tools.test.ts`, `packages/agent-verbs/src/verbs/site-model.test.ts` |

## Constants and configuration

`VIEW_BUDGET_MAX` 1,000,000 (`packages/api-schema`); `CHARS_PER_TOKEN` 3, `LABEL_CUT_CHARS`, `OVERVIEW_TAB_BATCH` 8 and
`VIEW_SLOW_MS` 100 (`@liveworkspace/document-views/constants`); the MCP's default budget 8,000 (`VW45`).

## Defaults ledger

The `VW` rows of [DEFAULTS.md](DEFAULTS.md).
