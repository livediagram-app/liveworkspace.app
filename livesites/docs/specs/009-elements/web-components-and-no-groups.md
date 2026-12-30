# Web components are elements; groups are gone

## What

Two decisions, the second resting on the first:

1. The palette's **Components** (Banner, Callout, Stat row, Process steps, Hero, Header) are
   **single elements**, not bundles of primitives held together by a shared `groupId`, each with
   a layout that re-flows as it is resized and every piece of text editable in place.
2. **The editor has no groups**: no `groupId` field, no Group / Ungroup actions or `⌘G`, no
   group mode, group selection or drill-in, no group toolbar actions, no group quick-connect or
   `pinned-group` arrow endpoints.

## Why

Groups cost more than they give. Every selection, drag, delete, duplicate, lock, layer,
quick-connect and clipboard path needs a group branch, and the interactions (select the group,
click again to drill in, no resize, group mode to extend one) are a steady source of "why did
that happen". What people actually wanted from them is covered by the marquee multi-selection
(move, align, style, delete many at once) and by frames.

The one real dependency is the palette's Components. A component built as grouped primitives
comes apart the moment a user drags the wrong piece, resizes as a
uniform zoom of loose boxes (so text and padding scale together), and can only be edited by
drilling into the group. The better answer is to make it one element.

## The elements

The Callout has since become a preset of the Card ([The card](card.md)): its row below describes the stored
`callout` kind that the read migration turns into a card with `cardMedia: 'badge'`.

Each is a `ShapeElement` kind except the Hero, which is an image (see below). All of them keep
the ordinary element behaviours for free: move, resize, rotate, lock, layers, colours, font,
shadow, comments, links, copy / paste, undo.

| Kind          | Text                                                    | Rows (bounded)                        |
| ------------- | ------------------------------------------------------- | ------------------------------------- |
| `banner`      | `label` = title, `pageSubtitle` = subtitle              | none                                  |
| `callout`     | `pageTitle` = heading, `label` = body                   | none                                  |
| `stat-row`    | none                                                    | `stats: { value, caption }[]`, 1 to 6 |
| `process`     | none                                                    | `processSteps: string[]`, 2 to 8      |
| `site-header` | `label` = brand                                         | `navLinks: string[]`, 0 to 6          |
| image hero    | `heroCaption: { title, subtitle }` on an `ImageElement` | none                                  |

**The label is the main text wherever there is one**, so double-click edits it with the normal
label editor (rich text, alignment, size, bold) exactly like any shape. The masthead lines
(`pageTitle` / `pageSubtitle`) are single-line plain strings with one bound and one setter, shared by every element that carries them.

## Colours

- **Banner and Header** paint their bar in `fillColor`, falling back to the stroke (the theme
  accent) when unset, with white text by default. Theme switches retheme only their stroke
  (`THEME_COLOUR_FIELDS` exception), because writing the theme's pale element fill into an
  accent bar under white text is how the old grouped banner went unreadable.
- **Callout, Stat row** are ordinary cards: the theme's surface fill and ink text, with
  the accent (stroke) for the badge and the values.
- **Process** draws no card: its step circles and connectors are the accent (stroke) and its captions sit on the
  canvas, so they take the theme's text colour when the theme has one and otherwise carry none, following the
  ground like a timeline's (white on a dark canvas). A card's dark ink there would be dark on dark.
- **Hero**: the caption card is the image's `fillColor` (the theme accent at creation), white text.

## The hero is an image

A hero IS an image with a caption card on it, so it is an `ImageElement` with an optional
`heroCaption`. Keeping it an image means upload, the picker, offline conversion, export
embedding and the image menu all keep working with no second image pipeline. The caption card
can be turned off and on from the image's context menu, which also means any image can become a
hero.

## Existing sites

- Components already on a tab were built as loose primitives and **stay as they are**: they
  are simply separate elements. We do not try to recognise and fuse them.
- `groupId` on stored elements is **ignored** and stripped on load.
- A legacy `pinned-group` arrow end is **frozen to a free endpoint** at the position it resolved
  to, by `migrateLegacyGroups`, at the two boundaries where stored tabs enter: the api worker's
  `rowToTab` (so the editor, MCP, share links and thumbnails all see migrated data) and the
  offline store's tab load. The validator still accepts the legacy endpoint shape on write, so a
  browser running a cached pre-change build can still save; the next read migrates it.

## No groups

Components ([Components](components.md)) reuse a piece of a site across screens without bringing groups back:
an instance is one element, and its main lives in the site's library, off the tab.

The editor has none of these:

- Group / Ungroup in the selection popover, multi-selection toolbar and context menu; `⌘G`.
- Group mode (the "Click another element to add to the group" pill).
- Group selection, drill-in (`soloSelectedId`), and group-aware drag / delete / lock / layer /
  duplicate / clipboard / format-painter paths.
- Group quick-connect and `pinned-group` endpoints (except the load-time migration above).
- A help article on groups.
