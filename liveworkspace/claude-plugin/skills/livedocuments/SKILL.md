---
name: livedocuments
description: Make and edit docs in livedocuments, part of liveworkspace - slide decks and presentations, articles, reports, briefs and one-pagers, infographics, posters and résumés. Use when the person asks for a deck, slides, a pitch, a presentation, a write-up, a report, a newsletter, a poster or an infographic, or to restyle, extend, fix or restore one they already have.
---

# Docs in livedocuments

Read the `liveworkspace` skill's loop first. Decks, articles and infographics are all the `doc` kind; their editing
tools come from `list_app_tools` with kind "doc", and its `guide` there explains pages, layouts, articles, looks
and pictures. This skill is the judgement around them.

## Pick the form

- **Prose people read** (a report, a brief, a proposal, meeting notes): an article. Write it whole in Markdown with
  `write_article`; the editor flows it onto pages. Headings, lists, tables and quotes carry the structure.
- **Something presented** (a pitch, a talk, a review): slides. `create_item` with kind "deck", then
  `change_doc_pages` adds every slide in one call, each from a layout.
- **One page that has to land at a glance** (a poster, a one-pager, a summary of numbers): an infographic.

## Slides that work

- **Outline first.** Settle the story in a few lines (the problem, the idea, the proof, the ask) before any page.
  Ten to fifteen slides suits most talks; one idea per slide.
- **Layout by job.** `list_doc_layouts` lists each layout's purpose, when not to use it and what it needs. Use a title
  layout to open, section layouts to break the story, a data layout when there are numbers, a quote for a voice.
  Vary them: a deck of identical bullet slides is the result to avoid.
- **Replace every word of sample text.** A layout arrives with placeholder copy: read the tab with `read_doc` (the
  pages view lists each element's ref and text) and replace all of it with `update_doc`.
- **Short on the slide.** Six lines at most; the detail goes in an appendix slide or an article beside the deck.

## Pictures make it theirs

A doc about a product, a place, a team or an event needs real pictures of it, not only shapes. Use what the person
gave you or what `list_doc_images` already holds. If you can search the web, find pictures they may use and add each
with `upload_doc_image`, then put it in the page's picture frames. Fill every empty frame, or pick a layout without
one. With no way to find pictures, say so and ask for some.

## Look

Choose the look for the content and the audience: a formal report wants a quiet, professional look, a pitch a bold
one, a workshop a friendly one. `create_item`'s `style` takes a whole look in one choice (or "auto");
`livedocuments://guide/styles` says which recipe suits what. To change it later, `style_item`, which keeps colours
set by hand.

## Changing an existing doc

- Read before writing; change only the pages or passages asked about.
- An article: `write_article` can append to one or replace it; prefer appending a section to rewriting it all.
- Every change is versioned: `list_doc_versions` and `restore_doc_version` take a tab back if a change went wrong.
- Leave review questions as comments with `change_doc_threads`, and set `needsResponse` only when the author must
  decide.
