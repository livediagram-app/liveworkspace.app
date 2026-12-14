# Quick Style bar (retired)

Deleted on 2026-12-06 (Work Tracker 1596) with the rest of the fork's unreachable code
([Not in liveknowledge](../002-project-scope/not-in-liveknowledge.md)). The fork from livedocuments brought a small
toolbar beside a paper page's title bar with the style choices people reach for most. A knowledgebase page has no
paper sheet and no title bar ([The page surface](../030-knowledgebase/page-surface.md)), so nothing could show it; a
selection's style is set from the element's own menu ([Element menu quick bar](element-menu-quick-bar.md)).

What went with it: `QuickStyleHost.tsx`, `QuickStyleBar.tsx`, `QuickMoreColours.tsx`, the `quick-style-*` files,
`lib/quick-style-bar.ts` and its slots. Its last pieces followed on 2026-12-14: the bar's actions
(`hooks/canvas/useQuickStyle.ts`), its custom swatches (`hooks/canvas/useSwatchOverrides.ts`), its view and edits
(`lib/quick-style.ts`) and the `quickStyleDeps` the editor still built for it. Style memory stays: it remembers a
style set from the element's menu, for the unlocked shapes, arrows and text it records (`lib/style-memory.ts`). A
`quickSwatchOverrides` entry already in someone's synced preferences is kept as stored and read by nothing.
