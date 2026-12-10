# Speaker note cards blueprint (retired)

Deleted on 2026-12-06 (Work Tracker 1596) with the rest of the fork's unreachable code
([Not in liveknowledge](../../002-project-scope/not-in-liveknowledge.md)). The fork from livedocuments brought a slide's
speaker notes as note cards for the presenter. A knowledgebase page has no slides and nothing presents
([The page surface](../../030-knowledgebase/page-surface.md)), so the editor could not reach them.

What went with it: everything the [Speaker note cards](../speaker-note-cards.md) stub lists. The api's deck save and
its note-card merge (`apps/api/src/routes/deck-write.ts`, `deck-note-card-merge.test.ts`) stay with the document model
they guard, so a document that carries a deck still saves whole.
