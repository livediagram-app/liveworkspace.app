# Scope

What livesites is for and what it leaves to the other apps ([Purpose](../001-project-vision/purpose.md) says why).
Work Tracker 1710 is the card it comes from.

## In scope

### Sites and pages

- A **Site** is the item: one per website, in the Explorer like any app's item, with a name, an owner (a person or a
  team), share links and a Trash ([Domain language](../003-system-architecture/domain-language.md)).
- A site's **pages** are its routes. Each is drawn on the canvas at one of three **breakpoints** at a time,
  Desktop 1440, Tablet 834 and Phone 402, with a switch between them. A page is edited in place, at any breakpoint.
- **Breakpoint overrides**: a style set at a larger breakpoint cascades to the smaller ones; set at a smaller one, it
  overrides there and below, and a dot marks it. Clearing it returns to the cascade.
- **Sections** are a page's horizontal bands. The **Section Library** holds the kinds (Hero, Work, Text, Gallery,
  Team, Pricing; connected: Articles, Docs, Forms, Sites), each previewed in the site's own theme.
- **Components** are the reusable parts a team keeps (a header, a footer, a card), placed on any page and changed in
  one place.
- **Started From**: a site made from a livedesign wireframe keeps a link to it, so the team can see where each page
  came from.

### Look

- The **Theme**: the site's type pairing and contrast scale, its palette (with locks, colours from a photo and a
  contrast check), its shape (Square, Soft, Round) and its motion (Calm, Lively, Snappy). **Theme Studio** edits it,
  with presets, **Shuffle** (a fresh take within the locks) and **Remix** (a new direction from the current one).
- Text styles, the site palette, motion and custom code (a head snippet and per-page CSS, checked and sandboxed) in
  the Design panel.

### Connected content

- **Articles**: livedocuments articles as a blog or news section and their own pages (`/journal/*`), updated when
  the article changes.
- **Docs**: a liveknowledge knowledgebase's pages as a help or docs section, with its tree as their navigation.
- **Forms**: a liveplanner form embedded on a page; its answers land in the form's sheet in liveplanner.
- **Designs**: a livedesign design's pages or images placed on a page.
- Connected content is read through the index's grants and each app's api, as the person who connected it; a
  published site shows a snapshot taken at publish and refreshed when the source changes.

### Publishing

- **Publish** builds the site into static files and serves them from Cloudflare at a free address,
  `livesites.app/live/<name>`.
- **Custom domains** with automatic HTTPS (Cloudflare for SaaS custom hostnames) are a Pro feature.
- The Publish panel shows progress, every address with its state (a DNS error says what to fix), and speed checks.
- Published sites are fast (Core Web Vitals green), indexable (titles, descriptions, a sitemap, social cards) and
  carry no editor code.
- **Abuse**: a published site has a Report link; reports reach the platform's moderation and a site can be taken
  down, as Community posts can.

### The platform

Every platform feature ships, as in every liveworkspace app: the one account and sign-in, the One Explorer, the
Inbox and comments, sharing, teams, Offline Mode, export and Download Your Data, the Drive mirror, the Community,
telemetry and its dashboard, the status page, the MCP server and the CLI
([Platform registration](../016-platform/platform-registration.md)).

## Out of scope

- **Logos, photo editing and 3D models**: livedesign's ([Not in livesites](not-in-livesites.md)).
- **Writing articles or knowledgebase pages in livesites**: they are written where they live and connected.
- **A database, accounts or payments for a site's own visitors**, server code, or hosting arbitrary files.
- **E-commerce** beyond a link out to a shop.
- **A theme marketplace** and third-party plugins.

## Phases

The build is one piece of work on one branch ([Build plan](../005-project-roadmap/build-plan.md)): the fork and its
registration first, then the site model, Theme Studio, connected content, publishing, and the marketing site and help.

## Risks

- **Abuse**: free hosting attracts phishing and spam. Mitigated by reports and takedown, publishing asking for an
  account, and rate limits on publishing.
- **Custom hostnames**: Cloudflare for SaaS is new infrastructure for the platform; its setup is the owner's.
- **Scope**: a site builder can grow without end. The test in [Purpose](../001-project-vision/purpose.md) holds the
  line: it helps a team publish what it already makes, and keep it true.
