# Page Designs

## What

A **page design** is decoration drawn behind a page's content from a catalogue of procedural designs (Soft Mesh,
Aurora, Waves, Halftone, Bauhaus, Starfield and the rest, in families: Gradients, Geometric, Organic, Texture, Light,
Frames, Bold, Tech), in the colours a product hands it. Two products draw them, from one copy of the code,
`@liveworkspace/page-designs` (`packages/page-designs`):

| App           | Where a design shows                                    | Its spec                                                                                                   |
| ------------- | ------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| livedocuments | Behind a deck's, an infographic's or an article's pages | [page-designs.md](../../../../livedocuments/docs/specs/011-theme/page-designs.md)                          |
| livesites     | A section's or a group's Design background              | [site-model.md](../../../../livesites/docs/specs/030-site/site-model.md) "Sections and nodes", "Rendering" |

## Why

livedocuments built the catalogue first; livesites wanted the same designs behind a website's sections (Thomas,
2026-12-29: "pull over the designs we have there which make sense for this app also", and "Why not all the other
amazing ones from livedocuments?"). One copy keeps a design looking the same in both and a new design reaching both.

## What is shared and what each product keeps

- **Shared** (product-neutral, pure): the catalogue (each design's id, name, family, controls, styles, defaults,
  whether it moves, how busy it is, its words), the stored design and its tuning (read leniently, compacted,
  resolved to defaults), every family's drawing, the drawing cache, the still frame as SVG with its calm (safe area)
  mask and grain, and a design **as a picture** (below). A design draws in a **palette** of five colours (`a`, `b`,
  `c`, the ink for lines and grain, the base under it) and whether the page is dark; it never reads a theme.
- **Each product's**: the palette it works out from its theme, where the design shows, and its own controls.
  livedocuments keeps resolution across a tab's pages, rhythm and flow, the contrast guard and its scrims, text
  backdrops, design sets, picking by a tab's words, edits and its exports. livesites keeps which designs a section
  offers, its palette from the site's roles, and its rules in the site's stylesheet.

## As a picture

A design as an SVG document of its own, for a page that shows it as a CSS background picture: no script, no
stylesheet inside it, so a page under a strict Content Security Policy can show it. It fills the box that shows it,
cropped and centred (as `cover` crops a picture). Still, it is the frame every export draws. Moving, each moving layer
moves by SMIL along the same path, at the same pace and easing as on livedocuments' canvas, always from rest; a page
offers the moving picture only to a visitor who has not asked for less motion. As a `data:` address it keeps to
single quotes and escapes only what an address cannot hold, so it stays near the markup's own size.
