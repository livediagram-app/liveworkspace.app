# Template quality

Status: shipped (Work Tracker 1726)

Every liveknowledge template scores **at least 8.5 out of 10** on the shared
[template quality guide](../../../../liveworkspace/docs/specs/022-interface-design/template-quality.md): five criteria
(First screen, Economy, Layout, Content, Finish), two points each, half points allowed. liveknowledge's templates are
the thirty-two **knowledgebase structures** ([Describe to set up](describe-to-set-up.md) "The start screen"): a whole
knowledgebase's tree of pages, each with its one line and its headings, never sample writing. So the shared criteria
are read here for a page tree rather than a canvas. This spec says how.

## How a template is looked at

- Through the real path: `/new?structure=<id>` on the router, as a person picking it from the landing gallery or
  Home. The knowledgebase is made, the structure is picked on its start and it opens on its first page.
- On a 1440x900 desktop, light and dark, and once on a 390 px phone. The shot is the knowledgebase as it opens: the
  sidebar's Pages tree on the left, the first page on the right.
- Blank Knowledgebase and Describe to Set Up are not scored: they are empty on purpose.

## The criteria, for a page tree

| Criterion        | 2 (world class)                                                                                                                                                                                                                                                                 | 1 (flawed)                                                                                                             | 0 (failing)                                                                  |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| **First screen** | The whole tree as it opens reads on the first screen without scrolling the sidebar, and no title is cut short; the first page shows its cover, icon, title, line and the start of its headings above the fold, and says plainly what the knowledgebase is and where to go next. | The tree scrolls a little, a title is cut, or the first page is a thin line with nothing to start from.                | The tree is mostly below the fold, or the first page is empty or misleading. |
| **Economy**      | Every page earns its place: no page that says what another says, no heading that repeats its page's title, no section of one subpage. Its size suits its job (a recipe book is small, a company knowledgebase earns more).                                                      | A page or two of filler: a duplicate, a section with one child, a template page no one asked for, headings said twice. | Near the 30 page bound for a small job, or padded with pages nobody keeps.   |
| **Layout**       | A clear reading order: the way in first, then sections grouping like with like, then reference (glossary, contacts, archive) last. Two levels where one would sprawl, sections of two to five pages, siblings of one kind and one grammar.                                      | One slip: a page in the wrong section, an uneven section, a sibling of another grammar.                                | No discernible order, or a tree that hides the main pages three deep.        |
| **Content**      | Titles in the words its readers use, specific to the job (Website Down, Stopcock), headings that are what the writing will sit under, and a line on each page that says what belongs there.                                                                                     | Plausible but generic titles or lines, a vague heading.                                                                | Placeholder words (Feature One), contradictions, or the wrong job.           |
| **Finish**       | Icons that mean their page and set siblings apart, one calm cover, titles in Title Case, readable in light and dark; the start card's picture matches the tree it makes.                                                                                                        | Two neighbours on one icon where a better one exists, a heading in another case, a cover that dims in dark.            | Icons that mislead, or a theme in which the tree or page does not read.      |

## What the opening view must leave clear

- The **welcome wizard** opens over the first page as the start closes ([Welcome wizard](welcome-wizard.md)). The
  template is scored once it is dismissed, as a person sees it after the three steps.
- The sidebar opens every section at the top level, so the tree's size is the opened size: a tree is judged by how
  many rows it opens to, not by its page count.

## Keeping it there

- `setup-structures.test.ts` holds every structure to the bounds, unique Title Case titles under each parent, four a
  group and the words the product uses.
- `structure-quality.test.ts` holds what the screenshots caught: no placeholder titles, no section with one subpage,
  no heading that repeats its page's title, no two pages of one structure with the same title, and a tree that opens to
  no more rows than the sidebar shows on a 900 px screen, a way-in first page, and a starter line under every heading
  of that first page.
- A change to a structure is rescored from a fresh screenshot against this guide before it ships.
