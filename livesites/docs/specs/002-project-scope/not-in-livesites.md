# Not in livesites

livesites began as a fork of livedesign (`livesites/.forked-from` names the commit). livedesign makes four kinds of
page: logos, wireframes, photos and 3D models. A website builder needed none of them in the end: a site is drawn as
real HTML in its own frame ([Site editor](../004-interface-design/site-editor.md)). This page records what the fork left behind, and what
it kept and why, so nobody puts a cut feature back by accident and nobody cuts a kept one by mistake.

## Cut from the fork

- **Logo pages.** The square artboard with construction guides, the 25 logo layouts, the logo templates (Logo Design,
  Lockups, Wordmarks, Emblems, Marks, Brand Board) and the Logo Kit export (outlined SVG, PNGs from 16 to 1024 pixels
  and a favicon in a .zip). A site's mark is an image or a vector drawing placed on its pages.
- **Photo pages.** The layered pixel editor (`packages/photo-engine`): pixel layers, masks, blend modes, adjustment
  layers, filters, the paint, select and retouch tools, PSD import and export, and the photo blob store behind them
  (the `PHOTO_BLOBS` R2 bucket, its routes under `/api/sites/<id>/tabs/<tabId>/photo-blobs`, the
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
  (`../packages/design-model/src/wireframe-device.ts`) for stored tabs.
- **Their surface everywhere else.** The photo, 3D model and logo page specs, tours,
  start cards, palette categories, settings, e2e specs, agent verbs, MCP and CLI descriptions, page kinds in the edit
  operations (`PageKind` is `'wireframe'` alone) and the marketing site's logo, photo and model scenes, art, FAQ
  answers and template copy.
- **The canvas editor.** Drawing on the canvas: elements and their menus, the palette, the pens, arrows, the eraser,
  laser, spotlight and format painter, layers, the Quick Style bar, the Map, Tab Style, the page panel, element and
  page tours, templates for canvas pages, and SVG, JSON and pasted elements. A site is built from sections, and its tab
  holds no elements ([Site model](../030-site/site-model.md)), so nobody could reach any of it on a site.
- **Components.** A site's header and footer are its own, shared by every page, so nothing on a site is an instance.
- **Drawing by an agent.** The MCP, the CLI and the api drew what the canvas no longer could: elements, wireframe pages
  and their layouts, components, the edit-operations engine and the page lint. An agent changes a site by its pages and
  sections ([No drawn elements](../024-agents/site-for-agents.md#no-drawn-elements)).
- **Prototypes and Inspect.** They read wireframe pages. Preview clicks through a site as it will be published
  ([Site editor](../004-interface-design/site-editor.md)).

## Kept from the fork, and why

- **The canvas surface.** A site's frames stand on it: pan, zoom, the marquee and undo.
- **The stored element model.** A tab can still hold elements: the api, the exports, the Concept Graphics and the
  comment threads on sections (each an unseen host element, [Section comments](../030-site/section-comments.md)) use
  it. The editor opens such a tab and draws none of it.
- **Collaboration, comments, share and approvals.** A site is made by a team and reviewed before it goes live.
- **The templates machinery.** Start a Site, categories and previews, now holding whole sites in the five Community
  categories (Landing Pages, Business, Portfolios, Events, Blogs).
- **Ask AI, the MCP server and the CLI.** The platform's features every app ships; they make and edit sites.
- **Export as PNG, SVG and PDF.** For sharing a page before it is published and for print.
- **Community and Offline Mode.** The platform's sharing of finished work, and a guest's site kept in their browser
  until they share it.
- **Identifiers.** The item is a Site in every word a person reads, but the code keeps livedesign's names: the
  `@livesites/design` package, `apiNoun` `design`, the `/site/<id>` route, the `find_sites` and `read_site`
  tools and the `livesites site` CLI group. Renaming them would touch the wire format and every shared platform
  contract for no gain to anyone using the product.
