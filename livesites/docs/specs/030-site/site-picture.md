# A site's picture

A page of a site drawn as a picture without a browser: what an AI assistant sees with `read_site` `image: true`, what
the CLI's `tab render` and the api's `render.svg` answer for a site, the interactive view's drawing, and the site's
preview on its Explorer card.

A site is made of sections, not canvas elements ([The site model](site-model.md)), so the canvas renderer
(`renderElementsToSvg`) has nothing to draw for one: it answered an empty white page. A site is always drawn as
described here instead.

## What it shows

- **The page itself**: the header, the page's sections in order and the footer, with their real words, wrapped as the
  page wraps them, in the theme's faces, sizes and colours, and their pictures cropped as the page crops them.
- **One page, or one section.** The home page when none is named; any page by its id, route, place or title; or one
  section alone, by its id, `header` or `footer`.
- **At one width**: Desktop (1440 px, the default), Tablet (834) or Phone (402), the editor's own frame widths, with
  that breakpoint's layout.
- **At rest**: nothing is hovered, open or part way through an animation. A page's dark palette is drawn when its theme
  is always dark; a site that follows the visitor's system is drawn light.
- **As the editor draws it**: a connected section not connected yet says so.

## How it draws

`@livesites/design/site-picture`, pure and DOM-free, in the api's Worker:

1. **The page's own HTML and CSS** come from `renderSitePage`, the one renderer the editor's frames, the export and the
   published site use. So every section kind, every layout and every new one is covered with nothing to add here, and
   there is no second drawing of a section to keep in step.
2. **Its rules are settled** for the width asked: layers, weight and order, `revert-layer`, custom properties,
   container and media queries, `calc()` and its kin, `color-mix()`.
3. **It is laid out** as CSS lays it out, for what a site's pages use: blocks and their margins, lines of words, flex
   rows and columns, grids, tables, columns, floats, and boxes positioned over others.
4. **It is painted** as plain SVG: grounds, gradients, patterns and designs, borders and soft shadows, pictures, inline
   drawings, and every letter as an outline.

The SVG holds no script, style sheet, foreign content or address to load, so every reader of an SVG draws the same
thing: resvg (the MCP's PNG, the share card), a browser's `<img>` (the Explorer), and the MCP's interactive view.

### Type

Words are measured and outlined from the theme's own font files: the static TrueType faces Google Fonts serves, read
through the fetch and cache every app's MCP previews use (`@liveworkspace/api-kit/preview-fonts`), with the face's own
kerning, ligatures and weight forms. Lines break at spaces, after a hyphen or a dash, and between letters only when a
word is wider than its column; headings balance. A face of the visitor's own machine (Georgia, a monospaced one) is
drawn in the nearest of the site's own. When no face can be fetched, words are plain SVG text at rough widths, and the
answer says so.

### Pictures

- A picture is read exactly as it was before: the site's own pictures only when the site may serve them
  (`servableImageIds`), and a connected section's only from what its read returned to this person.
- A connected section is read as the person asking, with their own token, as the editor's canvas reads it. Without one
  (an API token), or when the read is refused, its block says so in the section's place.
- A picture at an outside address goes through the guarded fetch publishing uses (`fetchWebPicture`), for a picture an
  agent or the CLI asks for. The Explorer's preview fetches none.
- **A picture that is not drawn is a labelled block** with its description and why (too large to draw here, a WebP
  resvg cannot read, not found), never a gap.
- A section that draws nothing, though it takes room, is a labelled block naming its kind.

## Limits

| Limit                  | Value                                           | Why                                                                                                 |
| ---------------------- | ----------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Page height drawn      | 2800 px at Desktop, 2400 at Tablet and Phone    | The PNG's longest side is 2048 px, so a taller one would be too small to read                       |
| PNG size               | 2048 px on its longest side                     | Every MCP preview's (`PREVIEW_MAX_SIDE_PX`)                                                         |
| Pictures, for a PNG    | 2 MB each; 6 MB and 8 million pixels together   | Every MCP preview's (`PREVIEW_PICTURE_LIMITS`): a Worker has 128 MB                                 |
| Pictures, for the view | 512 KB each; 2 MB and 4 million pixels together | The interactive view's (`VIEW_PICTURE_LIMITS`)                                                      |
| Pictures, otherwise    | 3 MB together                                   | The Explorer's, unchanged                                                                           |
| Boxes laid out         | 60,000                                          | Bounds the time; the largest template page uses under a tenth of it. Past it the picture is refused |
| Fonts                  | 4 families, 2.5 s                               | Every MCP preview's                                                                                 |

A page cut at its foot says so in the answer, with the height drawn, the page's whole height, and each section left
below with its id, to be drawn alone with `ref`.

## When it can't be drawn

The api answers `422 { error: 'picture_failed', message }`, and `read_site` answers its text with a line saying the
picture could not be drawn and why. A page with nothing on it at all (no header, section or footer) is answered the
same way, and such a site's Explorer card shows its icon. A tab with no site yet (a site made by name alone) is
answered by `read_site` with a line saying so. A blank picture is never answered.

## What it does not show

Hyphenated line breaks (which vary by browser), a video (its poster is drawn), live embeds (a labelled block), and
right-to-left or joined scripts, whose letters are drawn unjoined. A character no face holds is counted in the answer.
Cloudflare Browser Rendering would draw these too; it is a paid service this does without.
