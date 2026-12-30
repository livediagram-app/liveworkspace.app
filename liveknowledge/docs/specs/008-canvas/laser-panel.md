# Laser Panel (retired)

Deleted on 2026-12-06 (Work Tracker 1596) with the rest of the fork's unreachable code
([Not in liveknowledge](../002-project-scope/not-in-liveknowledge.md)). The fork from livedocuments brought the Laser tool and its panel (the pen's width, colour, trail and effect), the laser broadcast and its `laser` room op, and the trails drawn for peers. A
knowledgebase page has no Selection mode, no zoom and no slides ([The page surface](../030-knowledgebase/page-surface.md)),
so nothing could reach it.

What went with it: `../packages/workbench/src/lib/laser-config.ts`, `hooks/canvas/useLaserConfig.ts`, `LaserPanel.tsx`, `LaserColourRow.tsx`, the laser trail rows (`lib/presence-rows.ts`, `usePresenceRows.ts`) and `useEditorBroadcast`'s `broadcastLaser`.
