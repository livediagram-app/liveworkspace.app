# Fact sheet

The canonical facts all marketing copy is built from. If something
below stops being true, fix it here first, then propagate to the taglines and
descriptions. Mirrors [Purpose](../../docs/specs/001-project-vision/purpose.md)
and the site-wide pitch in `packages/ui/src/site.ts` (`SITE_PITCH`: "a real-time
website builder that publishes from what your team already makes").

## One line

A real-time website builder that publishes from what your team already makes.
Open a link, build together, publish at a free address.

## What it is

A multiplayer website builder in the browser. A site holds pages, one per route
(`/`, `/menu`, `/journal`), each made of sections and drawn at Desktop, Tablet
or Phone. One theme gives the whole site its look. Sections can be filled from
the other liveworkspace apps, and Publish puts the site online as plain, fast
pages. The editor never sits behind a sign-in wall, so the friction to start is
"open the link, start building." Publishing asks for a free account, so every
site has an owner who can be reached.

## Who it's for

Teams who need a real website and already make its parts together:

- Small businesses, studios, cafés and shops that want a site of their own
  without a developer.
- Product and marketing teams launching a product, an event or a campaign page.
- Teams publishing help, docs and news alongside their product.
- Freelancers and agencies building a portfolio, or small sites for clients.

The unit of value is the team, not the individual.

## Shipped

- Real-time multiplayer: live cursors, edits to different sections merge,
  comments with mentions on any section, Follow (pin your view to someone else's), one realtime room per site.
- Pages as routes: a site map in the Pages sidebar, in the order of the menu.
- Three breakpoints, one switch: Desktop 1440, Tablet 834 and Phone 402. A style
  set at Desktop flows down to the smaller sizes, and a change made at a smaller
  one is marked.
- The Section Library: hero, features, work, text, gallery, testimonials, team,
  pricing, FAQ, contact, call to action, logos and stats, plus the header and
  footer. Each has at least six layouts, previewed in the site's own theme.
- Components: a section made once, placed on any page and changed in one place.
- Style: twelve presets, type pairing, a palette with locks, colours from a
  photo, a contrast check that can fix what it finds, corners, motion, Shuffle
  and Remix.
- 64 whole-site templates in ten categories, each with its own pages, words and
  theme. A site can also start blank, from a description written to AI, or from
  a livedesign wireframe (the last two need sign-in).
- Connected content, read again at each publish: livedocuments articles as a
  blog with an RSS feed, slide decks and infographics; a liveknowledge
  knowledgebase as docs with search; liveplanner forms whose answers land in
  their sheet, and plan cards or sheet rows as a menu, a team or an events list;
  livediagram diagrams; and livedesign designs, placed on a page as pictures.
- Contact sections whose answers go to an email address or become cards in a
  plan.
- Publishing at a free `livesites.app/live/<name>` address over HTTPS: a preview
  first, checks before anything goes live, the last 10 publishes kept to roll
  back to, and Unpublish.
- Published pages are static, with no editor code in them. Every page has a
  title, a description and a social card, the site has a sitemap, and each
  publish shows every page's weight with estimates of its speed.
- Export pages as PDF or PNG; export a site as JSON and import it back.
- Share links as passes with three roles (Editor, Participant, Viewer), with optional
  passwords and expiry, revocable any time.
- Approvals: ask named people to approve a site, or request changes.
- Teams with a shared library of sites; nested folders in the Explorer.
- Snapshots and History; undo and redo, personal to each editor; every change
  saves on its own.
- Ask AI: signed in, ask about a site and get answers from the words on its
  pages, each page named.
- Offline Mode: a site can be kept in this browser only.
- Machine access: a public REST API, an MCP server and a CLI.
- Guests get the full editor keyed to their browser; signing in (a
  liveworkspace account) adds publishing, teams and sync across devices.
- Anonymous first-party telemetry with a public dashboard at `/telemetry`.

## What it is not

- Not a tool for logos, wireframes, photo editing or 3D models (that is
  livedesign). A site can show a design made there.
- Not a word processor or a knowledgebase (those are livedocuments and
  liveknowledge). A site shows their pages, connected.
- Not an online shop: no checkout, payments or bookings, and no accounts for a
  site's visitors.
- Not a host for files or code made elsewhere, and a site does not export as
  code.
- Not a desktop app.

## Open source and price

- MIT-licensed and publicly viewable.
- Hosted free at livesites.app: almost every feature works on the free plan, with no trial and no
  card, and publishing at a livesites.app address is free. Pro, one paid subscription across the
  liveworkspace apps, adds Google Drive sync, can hide the "Built with livesites" line, and raises a
  few limits. Don't claim there is no paid tier, and don't lead with Pro.
- **Custom domains** are a Pro feature that is built but not switched on yet
  ([Custom domains](../../docs/specs/040-publishing/custom-domains.md) "Setting it up"). Leave them out of
  listings until they are.
- The open-source core never calls home and never gates features behind a
  license check. Sign-in through liveworkspace accounts is optional; without it
  the editor runs in guest mode.

## Stack

Runs entirely on Cloudflare: Workers for the API, routing and published sites,
Durable Objects for each site and its realtime room, Static Assets for the
Next.js frontends. No Node-hosted backend, no SSR.

## Links

- Hosted: https://www.livesites.app
- Editor: https://www.livesites.app/new
