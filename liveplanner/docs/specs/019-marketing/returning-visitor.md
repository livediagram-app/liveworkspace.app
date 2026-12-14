# Returning visitor

Status: retired (the hero fan, October 2026; the editor's note, December 2026)

## What

The landing page's hero always ends in the fan of template cards ([Marketing site](marketing-site.md), "Hero"),
with its Shuffle button, for every visitor, signed in or not, new or returning. It never shows the visitor's own
recent work: the hero is for starting something new, and the Explorer is where their work is.

A browser with recent items sees the same hero as anyone else, and no page reads a note of them.

## The old recent-diagrams note

Older builds of the editor left a note of the six most recent plans in `localStorage`
(`liveplanner:recent-diagrams:v1`), with their snapshot SVGs in Cache Storage (`liveplanner-recent-thumbs-v2`), for
the hero's Welcome back window. Nothing writes or reads them now, and listing plans fetches no snapshot for them.

- **Forgotten on sign-out:** signing out clears any note and thumbnails a browser kept, before the session ends, so
  the next person on a shared computer never sees the account's plan names. Deleting the account does the same
  (`forgetRecentDiagrams`, `apps/editor/lib/recent-diagrams-snapshot.ts`).
- The api's project list carries no team projects for it: `GET /api/projects` takes no `include=team-recent`.
