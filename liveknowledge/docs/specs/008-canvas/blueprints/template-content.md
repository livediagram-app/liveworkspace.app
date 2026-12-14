# Template content

Derived from [canvas-and-palette.md](../canvas-and-palette.md) "What a template shows off" and "Written documents".
Everything here is pure data or a pure builder in `packages/templates/src`, run on every path that applies a template
(the picker, `/new`, the api and the MCP worker) through `templateCanvasOverrides(kind)` and `buildTemplate(kind)`.
liveknowledge's templates are writing only; the fork's stacked, deck and slide builders are deleted
([Not in liveknowledge](../../002-project-scope/not-in-liveknowledge.md)).

## Domain and naming

| Term             | Identifier                                         | Where                                            |
| ---------------- | -------------------------------------------------- | ------------------------------------------------ |
| Written template | `articleTemplateOverridesFor(kind)`                | `article-templates.ts`, `article-templates-2.ts` |
| Template chart   | `{chart:<key>}` in the Markdown, the `charts` data | `article-template-charts.ts`                     |

## Behaviour and state

- **Written templates** (`article-templates.ts`, `article-templates-2.ts`, `article-template.ts`,
  `template-working-backwards.ts`) read their Markdown through `markdownArticleBlocks(prefix, markdown, columns)`
  (`article-markdown-blocks.ts`): ids `b-<prefix>-<n>`, the first two paragraphs the title and subtitle, a divider a
  page break, each table its column shares; `[^label]` footnotes come from the article's own Markdown reader.

## Interfaces and contracts

- `templateCanvasOverrides(kind: TemplateKind): Partial<Tab>`: the surround, pages and writing a template lands with.

## Data and persistence

Nothing new is stored beyond fields the document already has: the tab's pages and articles, and chart data fields. A
template's `kind` is never changed.

## Errors and edge cases

- A `{chart:<key>}` line whose key has no chart: the line is read as text.

## Performance and limits

All of it runs once per template application, over a few elements: no measurable cost.

## Testing

| Rule                                           | Test                                                                           |
| ---------------------------------------------- | ------------------------------------------------------------------------------ |
| Footnotes, contents, headers and footers       | `article-templates.test.ts`                                                    |
| A written template's charts                    | `article-template-charts.test.ts`                                              |
| New templates: catalogue, categories, previews | `templates.test.ts`, `template-categories.test.ts`, `template-preview.test.ts` |

## Constants and configuration

None.

## Defaults ledger

None. Rows D130 and D131 in [DEFAULTS.md](DEFAULTS.md) were the deck builds', retired with them.
