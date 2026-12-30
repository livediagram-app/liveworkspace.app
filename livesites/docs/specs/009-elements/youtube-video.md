# YouTube video element

## What

A **Video** element in the palette's **Media** category (Palette top-level categories and bands): a
16:9 card that shows a YouTube video's poster frame and plays it inline when
pressed.

## The element

`VideoElement` (`type: 'video'`) is a boxed element added through the standard
new-type surface, following the `link-card` precedent ([Link cards](link-cards.md)): `isBoxed`,
`createVideo` (480×270, a true 16:9), the `colors.ts` defaults +
`supportsColours`, `search.ts`, `export-tab.ts`,
`validate.ts`.

**It carries no new data field.** The URL lives in `element.link`
(`{ kind: 'url' }`) exactly as a link card's does, so double-clicking opens the
existing `LinkPickerDialog` and `applyElementLink` commits it: no second URL
editor, no new dialog.

The video id is **parsed at render time** from that link by a pure helper
(`youtubeVideoId` in `../packages/model-core/src/youtube.ts`), never stored. Link
cards cache their preview in `meta` because unfurling costs a network round
trip; parsing an id costs nothing, so caching it would only create a second
copy of the truth that can drift from the link.

**Aspect-locked to 16:9** on resize, like an icon and for the same
reason: a letterboxed or stretched video frame is never what anyone wants.

`THEME_COLOUR_FIELDS` gives video an **empty** list: like image and sticky, a
video keeps its own look across themes.

## Accepted URLs

`youtubeVideoId` accepts every form YouTube hands out, and returns `null` for
anything else:

| Form                                        | Example                     |
| ------------------------------------------- | --------------------------- |
| `youtube.com/watch?v=<id>`                  | plus any other query params |
| `youtu.be/<id>`                             | the share-sheet short link  |
| `youtube.com/embed/<id>`                    | someone pasting embed HTML  |
| `youtube.com/shorts/<id>`                   |                             |
| `youtube.com/live/<id>`                     |                             |
| `m.` / `www.` / `music.` hosts, `-nocookie` | all normalised              |

An id is exactly 11 characters of `[A-Za-z0-9_-]`. The host must be a YouTube
host; a query string `?v=` on some other site is not a video. Anything the
parser rejects renders the "not a YouTube link" state rather than an id-shaped
guess.

## Export

- **JSON** round-trips through `validate.ts` like any element.
- **SVG / PNG export and the share thumbnail** cannot contain an iframe or a
  cross-origin image, so a video renders as its card with a play glyph and its
  title. That is the honest static representation.

## Not in scope

Start-time offsets, autoplay-on-load (deliberately never), and playlists.
Other providers are specified in [More than YouTube](embed-providers.md).
