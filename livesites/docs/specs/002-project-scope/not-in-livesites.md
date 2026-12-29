# Not in livesites

livesites began as a fork of livedesign (`livesites/.forked-from` names the commit). livedesign makes four kinds of
page: logos, wireframes, photos and 3D models. A website builder needs one of them, the wireframe page, which already
draws a page in the browser, laptop, tablet or phone it is for. This page records what the fork left behind, and what
it kept and why, so nobody puts a cut feature back by accident and nobody cuts a kept one by mistake.

## Cut from the fork

- **Logo pages.** The square artboard with construction guides, the 25 logo layouts, the logo templates (Logo Design,
  Lockups, Wordmarks, Emblems, Marks, Brand Board) and the Logo Kit export (outlined SVG, PNGs from 16 to 1024 pixels
  and a favicon in a .zip). A site's mark is an image or a vector drawing placed on its pages.
- **Photo pages.** The layered pixel editor (`packages/photo-engine`): pixel layers, masks, blend modes, adjustment
  layers, filters, the paint, select and retouch tools, PSD import and export, and the photo blob store behind them
  (the `PHOTO_BLOBS` R2 bucket, its routes under `/api/designs/<id>/tabs/<tabId>/photo-blobs`, the
  `photo_blob_refs` table, the daily sweep and the share carry, and `PHOTO_MAX_BYTES_PER_TAB`). Pictures on a site
  are image elements, with crop, masks and greyscale (009-elements/picture-crop-and-mask.md).
- **3D model pages.** The model engine (`packages/model-engine`): the build plate, shapes, holes and fixings, the
  print estimate, 3MF and STL export, the 3D viewport and Model AI (the `/api/model-ai` route).
- **The logo page's tools.** Construction guides and their snapping, Mirror While Drawing and Mirror Copy, Combine
  (Unite, Subtract, Intersect and Exclude), Tidy and the Edit Points it gave a hand-drawn stroke, the Logo palette
  with its Draw category (the Pen, the pencils, the markers and the Fill tool) and the Pencil and Shape Pen
  keys (P, 7 and 6), the Start From a Layout card on an
  empty page, and the Logo Kit's outlined text. Wordmark type and the display faces stay, for every text element
  ([Type and shape tools](../009-elements/type-and-shape-tools.md)); a path of several contours still edits, as an
  imported SVG makes one.
- **Photo and model collaboration.** Photo presence, the `photo` and `model` room ops, the zoom ceiling a photo raised
  and its Alt-wheel zoom.
- **App wireframe templates.** The phone, tablet and watch app flows (mobile app, dashboard, social, delivery, travel,
  ride, music, onboarding, project tool, team inbox, video, fitness watch, watch music, account settings, class
  booking). A site's templates are whole websites; a page at Tablet or Phone is a breakpoint of the same site, not a
  separate app.
- **The watch blank.** A site has three breakpoints, Desktop, Tablet and Phone, plus a laptop frame for a desktop
  page shown narrower, so Start With offers no watch page. The watch frame stays in the page model
  (`packages/design/src/wireframe-device.ts`) only because the shared layout catalogue names it.
- **Their surface everywhere else.** The photo, 3D model and logo page specs, tours,
  start cards, palette categories, settings, e2e specs, agent verbs, MCP and CLI descriptions, page kinds in the edit
  operations (`PageKind` is `'wireframe'` alone) and the marketing site's logo, photo and model scenes, art, FAQ
  answers and template copy.

## Kept from the fork, and why

- **The canvas and its pages.** Each page of a site is a frame on the canvas at its breakpoint, the editor the chosen
  design is built on (004-interface-design/site-editor.md).
- **Components and auto layout.** A nav bar or a footer is made once and placed on every page; auto layout is how a
  section reflows between breakpoints.
- **Text, images and shapes.** What a section is made of. Display faces stay, offered on every page, for headings and
  wordmarks.
- **Collaboration, comments, share and approvals.** A site is made by a team and reviewed before it goes live.
- **The templates machinery.** Start With, categories and previews, now holding whole sites in the five Community
  categories (Landing Pages, Business, Portfolios, Events, Blogs).
- **Prototypes and Inspect.** Linked pages click through as the published site will, and Inspect hands sizes,
  spacing and colours to whoever extends the site in code.
- **Ask AI, the MCP server and the CLI.** The platform's features every app ships; they make and edit sites.
- **Export as PNG, SVG and PDF.** For sharing a page before it is published and for print.
- **Community and Offline Mode.** The platform's sharing of finished work, and a guest's site kept in their browser
  until they share it.
- **Identifiers.** The item is a Site in every word a person reads, but the code keeps livedesign's names: the
  `@livesites/design` package, `apiNoun` `design`, the `/design/<id>` route, the `find_designs` and `read_design`
  tools and the `livesites design` CLI group. Renaming them would touch the wire format and every shared platform
  contract for no gain to anyone using the product.
