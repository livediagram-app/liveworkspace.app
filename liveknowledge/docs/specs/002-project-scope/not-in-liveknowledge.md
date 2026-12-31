# Not in liveknowledge

What the fork from livedocuments brought that liveknowledge does not keep, and what v1 leaves for later.

## Cut from the fork

- **Slides, infographics and flashcards**, with their templates, layouts, palette entries, presenter view, speaker
  notes, animated GIF export, PowerPoint import and export, and the MCP's page-layout and element tools. A knowledgebase page
  is writing. Pictures, charts and drawings stay as zones in the writing.
- **Paper sizes and orientation** as choices while writing ([Knowledgebases and pages](../030-knowledgebase/knowledgebases-and-pages.md)
  "The continuous page"). Export still paginates.
- **The tab bar and tab kinds.** Pages live in the page tree.
- **Diagram lint** for free canvases. Zones keep the checks that apply inside a drawing.

## Not in v1

- A model paid for by liveworkspace, and semantic (embedding) search. Search is keyword search in the Durable Object.
- Ask across several knowledgebases at once, and Ask through anonymous share links.
- Reading from a Google account (it needs Google consent changes only the owner can make). A Google Doc comes in through its own File › Download › Markdown file and the Markdown import.
- File attachments other than pictures.
- Page-level permissions inside a knowledgebase. Sharing is per knowledgebase, as every app's is.
- Public knowledgebases as websites with their own domain.

## Kept from the fork, and why

The fork's slides, infographics, row of paper pages, presenting, PowerPoint, laser and spotlight, Map, page looks and
the palette's other kinds are deleted (Work Tracker 1596), with marketing's Slides and Infographics pages. The
unlisted slide, infographic and design templates followed: their kinds, builders and previews, the layered and
stacked templates, and the Make a Plan Beside It offers (`beside-offers.ts`, which no liveknowledge surface read). `isTemplateKind` reads only the
listed catalogue, so no picker, link, agent, script or stored automation could name one. What
stays, and why:

- **`packages/document`'s page kinds, paper sizes and the page row's edits** (`slide-deck*.ts`, `slide-builds.ts`,
  `page-sizes.ts`, `pages-edits.ts`, `Page.locked`). A JSON import of a tab exported from livedocuments, and an agent's
  `update_document`, still carry slide and infographic pages and free elements; the model reads them and
  `migrateStoredTab` settles them (an article becomes one continuous page, looks and locks are dropped). Export
  still paginates on the paper sizes. Such a slide or infographic page now draws its elements on the page surface
  with no sheet. To settle when the MCP server and CLI are reworked in pages (build plan step 13).
- **The editor's page lock reads** (`lib/article/article-lock.ts`, `usePageLockedIds.ts`). They read
  `Page.locked`, which stays with the model above; nothing in liveknowledge sets it.
- **`packages/templates`' page and slide layouts** (`page-layouts*.ts`, `slide-layouts*.ts`, `layout-catalogue.ts`,
  `page-layout-build.ts`, `page-layout-carry.ts`): an agent's `update_document` page change still lays out a slide or
  infographic page it carries (`layout` in `pages/page-changes.ts`), and the `pages` view lists the layouts each page
  offers. Settled with the page kinds above.
- **The agents' page changes** (`packages/edit-operations` `pages/page-changes.ts`, `changePages` in
  `packages/agent-verbs`, the `pages` branch of `apps/api/src/changesets/pages.ts`, `PageChange` in
  `packages/api-schema`): the same `update_document` path, settled with it.
- **The view's own maths** (`useEditorViewport`'s fit and glides, `lib/tab-fit-view.ts`, `usePageSnap.ts`, the phone
  framing in `usePagesMode`, `useTouchPagePan`, the `pan` canvas tool and the zoom keys). The view is locked and
  scrolled natively ([The page surface](../030-knowledgebase/page-surface.md) "No zoom and no panning"), but a
  drawing zone being edited still pans, Follow Me frames a collaborator's view, and the split view and editor commands
  frame the page with the same calls.
- **`lib/tab-looks.ts`**: Knowledgebase Style picks its looks from `TAB_LOOKS`, and the looks' contrast tests apply
  each with `withLookApplied`.
- **`../packages/workbench/src/components/canvas/PageMotionLayer.tsx` and `lib/canvas-backgrounds.ts`**: a page cover's motion draws with the
  first, and the image and PDF exports, theme swatches and split view paint with the second.
- **`lib/search.ts`**: the universal search panel's Pages and Elements groups over the open pages.
