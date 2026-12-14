# Web components are gone; groups are gone

## What

Two decisions:

1. **Plan has no web components.** The Banner, Callout, Stat row, Process steps and Header were single shape kinds
   of the diagram editor liveplanner was forked from (`banner`, `callout`, `stat-row`, `process`, `site-header`). A
   Plan tab is a Board, Sheet, Dashboard or Form, and none of them places, edits or draws one: they are
   [diagram kinds Plan has no](retired-kinds.md), dropped on load (`dropRetiredKinds`) with an arrow pinned to one
   freed where it was drawn. The Hero was an image with a caption card (`heroCaption` on an `ImageElement`); an
   image is a plain element and keeps the field.
2. **The editor has no groups**: no `groupId` field, no Group / Ungroup actions or `⌘G`, no group mode, group
   selection or drill-in, no group toolbar actions, no group quick-connect or `pinned-group` arrow endpoints.

## Why groups went

Groups cost more than they give. Every selection, drag, delete, duplicate, lock, layer,
quick-connect and clipboard path needs a group branch, and the interactions (select the group,
click again to drill in, no resize, group mode to extend one) are a steady source of "why did
that happen". What people actually wanted from them is covered by the marquee multi-selection
(move, align, style, delete many at once) and by frames.

## Existing diagrams

- `groupId` on stored elements is **ignored** and stripped on load.
- A `pinned-group` arrow end is refused by the validator; nothing migrates one.

## No groups

The editor has none of these:

- Group / Ungroup in the selection popover, multi-selection toolbar and context menu; `⌘G`.
- Group mode (the "Click another element to add to the group" pill).
- Group selection, drill-in (`soloSelectedId`), and group-aware drag / delete / lock / layer /
  duplicate / clipboard / format-painter paths.
- Group quick-connect and `pinned-group` endpoints.
- A help article on groups.
