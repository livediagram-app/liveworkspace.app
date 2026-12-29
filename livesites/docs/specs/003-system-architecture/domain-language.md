# Domain language

## Site

What a person makes in livesites is a **Site** (plural Sites): one website. It is never a "document" in copy, a spec or
the Explorer, and never a "design", in copy or in code: `siteId`, `/api/sites`, the `/site/<id>` route, `apiNoun:
'site'` in `@liveworkspace/sites`, the Drive kind `livesites.site`, the `*_site` tools and the room's `site` table.
"Design" stays only as a craft (the Design panel, design tokens, `@livesites/design`, the package that holds the site's
model) and for livedesign's own designs (a connected Designs section, Start From a livedesign Wireframe).
`packages/design/src/site-naming.test.ts` holds the line on "document". The DOM's `document` and the
platform's shared names (an OpenAPI document, `@liveworkspace/api-schema/document-*`) keep theirs.

| Term                  | Means                                                                                                    | Never called                         |
| --------------------- | -------------------------------------------------------------------------------------------------------- | ------------------------------------ |
| **Site**              | The item: one website, its pages, its theme and its addresses                                            | document, project, design (in copy)  |
| **page**              | One **route** of a site (`/`, `/menu`, `/journal/*`): a wireframe page on the canvas                     | screen (in copy), slide, tab         |
| **route**             | A page's path on the published site; `*` marks a page made once per connected item (`/journal/*`)        | URL, slug (a slug is one part)       |
| **section**           | One horizontal band of a page, of a kind from the Section Library (Hero, Work, Text, Gallery, Team, ...) | block, row, module                   |
| **component**         | A reusable part placed on many pages and changed in one place (a header, a footer, a card)               | symbol, widget, partial              |
| **breakpoint**        | One of the three widths a page is laid out at: Desktop 1440, Tablet 834, Phone 402                       | device, viewport, screen size        |
| **override**          | A style set at a smaller breakpoint than the one it cascades from, marked with a dot                     | variant, responsive style            |
| **Theme**             | The site's type pairing, contrast scale, palette, shape and motion, edited in Theme Studio               | skin, template, style kit            |
| **connected content** | A section or route filled from another app's item (an article, a knowledgebase page, a form, a site)     | embed (an embed is an element), feed |
| **Started From**      | The livedesign wireframe a site was made from, kept as a link                                            | source, parent, origin               |
| **Publish**           | Building the site into static files and serving them at its addresses                                    | deploy, export, go live              |
| **address**           | Where a published site is served: its free `livesites.app/live/<name>` or a custom domain (Pro)          | URL, host, endpoint (in copy)        |

- A site is one tab of its item (the storage keeps the platform's tabs; livesites shows and offers none). The Pages
  sidebar lists a site's pages as a site map by route, and the canvas draws one page at one breakpoint at a time.
- "Publish" is the verb in copy; the code may say `publish` and `build`. "Deploy" is the platform's word for its own
  Workers, never a site's.

## Mode, kind and template

Three words describe how a site and its tabs differ. They answer different questions and are never
interchangeable. These are design decisions, taken before any feature that uses them.

| Term         | Answers                    | Values                            | Where it lives                                |
| ------------ | -------------------------- | --------------------------------- | --------------------------------------------- |
| **mode**     | How is a tab worked on?    | Pages (`EditorMode`)              | Per tab, the same for everyone; `Tab.opensIn` |
| **kind**     | What is a tab?             | the general tab (`TabKind`)       | `Tab.kind`                                    |
| **template** | What was a site made from? | a Pages template (`TemplateKind`) | Captured once, at creation                    |

### Mode

- livesites has one **editor mode**, Pages: every tab is a run of pages on a surround
  ([Pages mode](../007-editor/pages-mode.md)). The mode stays a named value (`EDITOR_MODE_CATALOGUE` in
  `packages/design/src/editor-mode.ts`) so a stored mode reads through one place.
- A tab stores the mode it **opens in**. A stored mode from livediagram (Diagram, Draw, Workshop, Plan, or Pages'
  old names Illustrate and Infographic), a `/new?mode=` link or an `opens-in:` filter all read as Pages
  (`parseEditorMode`).
- A mode is never a type of site or tab.

### Kind

- A **tab kind** is what a tab is. livesites has one kind, the general tab (`'diagram'` in code, kept for stored
  tabs); a kind this build does not have, such as a livediagram Board tab, reads as a general tab (`tabKindOf`).
- What a **page** is is the page's kind (`PageKind`), not the tab's ([Pages mode](../007-editor/pages-mode.md)).
  livesites has one page kind, the wireframe: a stored logo, photo or model page from livedesign reads as a page whose
  kind is not chosen yet ([Not in livesites](../002-project-scope/not-in-livesites.md)).
- livesites has no **slide** pages, article or infographic pages, and no slide deck: a stored page of a kind it
  does not have reads as a page whose kind is not chosen yet, and nothing presents
  ([Presentation mode](../012-collaboration/presentation-mode.md)).
- A wireframe tab's screens are played in **Prototype mode**, following **screen links** (an element link of kind
  `page`) and **back links** (kind `back`). Prototype mode is a player, never presenting, and never a mode in the
  sense above ([Wireframe pages](../007-editor/wireframe-pages.md) "Clickable prototypes").

### Template

- A **template** is what a site was made from. It shapes the starting pages of a tab and then has no further
  hold on it.
- A template is never a kind or a type: a portfolio site is a general tab made from a Portfolios template, whose
  pages are wireframe pages.

### Using the three together

- **Default folders** are keyed by template ([Default folders](../013-workspace/default-folders.md)).
- **Explorer filters** offer them as separate chips ([Explorer filters](../013-workspace/explorer-filters.md)).
- Code, copy and specs use these words only in these meanings.

## Page elements

The words for the elements a page is built from ([The card](../009-elements/card.md), [The badge](../009-elements/badge.md),
[The step number](../009-elements/step-number.md), [Concept graphics](../009-elements/concept-graphics.md)).

| Term                | Means                                                                           | Never called                              |
| ------------------- | ------------------------------------------------------------------------------- | ----------------------------------------- |
| **Card**            | The element (`card`) with a header band, media, title, meta line, body and tags | node card, info card                      |
| **slot**            | One part of a Card a person switches on or off                                  | section, field (in copy)                  |
| **Badge**           | The small pill element (`badge`)                                                | tag (a tag is a chip inside a Card), pill |
| **Step number**     | The numbered disc element (`step`)                                              | marker (that is a shape's status mark)    |
| **attachment**      | A badge or step number held on one of eight points of a host element            | group, pin, dock                          |
| **host**            | The element an attached badge or step number sits on                            | parent                                    |
| **concept graphic** | A Layer stack, Pyramid or Cycle: one element laying out its own rows            | SmartArt, diagram                         |
| **row**             | One layer, tier or step of a concept graphic (`conceptRows`)                    | item                                      |

## Agents

The words for a program working on sites for a person ([Agents](../024-agents/README.md)).

| Term               | Means                                                                                                   | Never called                            |
| ------------------ | ------------------------------------------------------------------------------------------------------- | --------------------------------------- |
| **agent**          | A program acting as a person through their API token: an MCP client, a CLI caller, a script             | bot, AI user, assistant                 |
| **changeset**      | One agent write to one tab: atomic, sequenced by the room, attributed, revertable                       | batch, commit, patch                    |
| **edit operation** | One step in a changeset (`set`, `add`, `connect`, ...), compiled into element ops                       | op (that is a room op), action, command |
| **view**           | A read-only text projection of a tab (outline, layout, ...)                                             | mode, format                            |
| **ref**            | The short name a view prints for an element: its id, or its shortest unique id prefix                   | handle (that is a mention), alias       |
| **selector**       | An expression matching one or more elements (a ref, `type:sticky`, `in:f1`)                             | query, filter (that is the Explorer's)  |
| **access level**   | What a share link, embed or token admits: Viewer, Participant or Editor (`view`, `participate`, `edit`) | permission, scope (the field is `role`) |
| **ownership**      | The owner's powers over a site (sharing, delete, move), apart from any level                            | admin, edit level                       |

- **Participant** is the access level; a person's name and colour (their profile, kept by the liveworkspace accounts Worker) are their
  **display identity**.
- An **element op** (`ElementOp`) stays the room's unit; an edit operation is the agent's, and compiles into them.
- A CLI **command** and an MCP **tool** are the two front doors to one **verb** (`tab.view`, `element.set`).
- What an agent reads says **Site** too: the CLI's resource is `site` (`livesites site ls`, `design` and `doc` kept as
  aliases), and every tool text, hint and refusal names a site. The MCP tools keep the fork's names
  (`create_site`, `siteId`), which the one MCP serves as `create_site`
  ([MCP server](../015-api/mcp-server.md#415a-words-a-site)).

## Colours

The words for choosing a colour ([Colour picker](../004-interface-design/colour-picker.md)).

| Term                     | Means                                                                                             | Never called                        |
| ------------------------ | ------------------------------------------------------------------------------------------------- | ----------------------------------- |
| **colour picker**        | The one control that chooses a colour, in any skin                                                | swatch picker, palette, colour well |
| **standard colours**     | The ten named colours every picker offers (Ink or White, Grey, Red ... Pink)                      | stock colours, presets              |
| **tone**                 | Which version of the standard colours a picker offers: `strong` (lines, text) or `soft` (fills)   | shade, variant, a drawing finish    |
| **theme colours**        | The active theme's own colours, offered on the canvas only                                        | presets                             |
| **Custom colours**       | The colours picked with + in the site, kept with its tabs                                         | custom swatches, recent colours     |
| **custom colour editor** | The square, hue, hex and eyedropper panel that **Add a custom colour** (four coloured dots) opens | colour wheel, native picker         |
| **skin**                 | Where and how a picker opens: inline, field, swatch button                                        | variant, mode                       |

## Drawing

The words for how elements are drawn, apart from their colours ([Finish](../008-canvas/finish.md)).

| Term           | Means                                                                                           | Never called                   |
| -------------- | ----------------------------------------------------------------------------------------------- | ------------------------------ |
| **finish**     | The drawing style of a tab and its elements: Flexible (default), Professional, Sketch or Marker | tone, look, style, render mode |
| **Follow Tab** | An element with no finish of its own, drawn in its tab's                                        | inherit, default               |

## Workbenches

The words for the editor framed beside code ([Workbench embeds](../013-workspace/workbench-embeds.md)).

| Term                    | Means                                                                                 | Never called                           |
| ----------------------- | ------------------------------------------------------------------------------------- | -------------------------------------- |
| **workbench**           | A developer tool that frames the editor beside an agent (an agent workbench, VS Code) | host (that is a profile's server), IDE |
| **selection reference** | The text naming what was selected, attached to a person's message to their agent      | context, selection payload             |

## Animation

- An **animation set** is the catalogue of animations one family of elements takes: Shape, Sticky, Drawing,
  Media, Table, and Text for words ([Element animations](../028-animation/element-animations.md)). Icons, charts
  and arrows keep sets of their own.
- An element's **body set** animates the element; the **Text set** animates its words. A set is never a kind or a
  mode.
- A **reveal** brings an element or its words in; a **loop** repeats around the rest frame.

## Offline

**Offline** is the name for the place a site saved only in this browser lives
([Offline Mode](../006-site/offline-mode.md)): its Space in the sidebar, beside My Work and the teams, its view and folders, its tile on
Home, and the pill on its Explorer rows and cards (Archived, the Trash, Most Used and Recent, the Inbox, the editor's
Explorer panel), and the editor's badge on such a site (the pill at the top of an open site, and the editor's own
copy). The Explorer first called the place "This Browser", then "Browser Storage" (the owner's rename of 2026-11-10,
for clarity); "Browser Storage" renamed to "Offline" by the owner on 2026-11-19, the day the editor's badge went
from "This Browser" to "Offline" too. A site is **kept Offline**, never "Local Only" or "Local Browser". "Offline Mode" stays the name of the feature, and code may say `offline` and `thisBrowser`.

## Names in a sentence

Copy that builds a phrase around a name (a page kind, a template, a chart type, an element type in an agent's
error) takes its article from the name: `withArticle` / `indefiniteArticle` in `../packages/model-core/src/indefinite-article.ts`
(exported by `@livesites/design`). A vowel sound takes "an" ("Add an emblem", "Create an Emblem"),
and a vowel said "you" keeps "a" ("a User Persona"). A fixed "a" before an interpolated name is how "Create a Org
Chart" once reached livediagram's marketing site.
