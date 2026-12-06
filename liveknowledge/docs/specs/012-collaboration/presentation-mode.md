# Presentation mode (retired)

Deleted on 2026-12-06 (Work Tracker 1596) with the rest of the fork's unreachable code
([Not in liveknowledge](../002-project-scope/not-in-liveknowledge.md)). The fork from livedocuments brought presenting a tab's pages as slides, with the presenter view, speaker notes, builds and the Present button. A
knowledgebase page has no Selection mode, no zoom and no slides ([The page surface](../030-knowledgebase/page-surface.md)),
so nothing could reach it.

What went with it: the slide deck hooks (`useSlideDeck`, `useDeckFollowsPages`, `deck-save`), `presentation-config.ts`, `components/slide-notes/`, `PresentationHud.tsx`, `PresentationSettings.tsx` and the presenting state in the editor.
