# Purpose

livesites is a web app where teams **build websites together, in real time, and publish them from what they already
make**: pages drawn from their livedesign wireframes, a blog fed by their livedocuments articles, help fed by their
liveknowledge knowledgebase, and forms whose answers land in a liveplanner sheet.

This is the root of the spec tree: every other spec is a decision taken inside the boundaries set here. That only
works if it stays true, so it carries a [record of the boundaries that have moved](#boundaries-that-have-moved)
rather than quietly describing a product that no longer exists.

## Why it exists

Publishing stops at the edge of the liveworkspace ecosystem today. A team designs its site's screens in livedesign,
writes its news and its launch posts in livedocuments, keeps its help in liveknowledge and collects sign-ups with a
liveplanner form, and then, to put any of it on the open web, copies it all into another tool: a site builder that
knows nothing of the work, holds a second copy of every word and drifts from the first the day after launch.

livesites closes that gap. A site is made from the team's own work and stays connected to it: change the article and
the post on the site changes; verify a page in the knowledgebase and the help on the site says so; a new answer to the
form lands in the sheet it always did. The site is the last step of work the team already does, not a second home
for it.

## What it is

A multiplayer site builder in the browser. A **Site** holds its **pages**, one per **route** (`/`, `/menu`,
`/journal/*`). Each page is drawn on the canvas at one of three **breakpoints** at a time (Desktop 1440,
Tablet 834, Phone 402), built from **sections** and the components a team already keeps, and edited in place
([Domain language](../003-system-architecture/domain-language.md),
[Site editor](../004-interface-design/site-editor.md)). A **Theme** gives the whole site its type, colour, shape and
motion. **Connected content** fills sections from the other apps. **Publish** puts the site on the open web at a free
`livesites.app/live/<name>` address, or, as a Pro feature, at the team's own domain with automatic HTTPS.

What gets published is a fast, plain website: indexable, with green Core Web Vitals, and no editor code in it.

livesites is a fork of livedesign cut down to wireframe pages ([Not in livesites](../002-project-scope/not-in-livesites.md)).
Logos, photo editing and 3D models stay in livedesign; a site can still use what a team made there.

## Target users

Teams who need a real website and already make its parts together:

- Small businesses, studios, cafés and shops that want a site that looks like nobody else's, without a developer.
- Product and marketing teams launching a product, an event or a campaign page, from the wireframes and copy they
  already wrote.
- Teams publishing help, docs and news alongside their product, kept true by the knowledgebase and the articles they
  already keep.
- Freelancers and agencies building a portfolio, or many small sites for clients.

The unit of value is the **team**. The entry point is one person: the editor works fully without signing in, and a
guest can build a site and share it ([Auth + guest access](../014-identity/auth-and-guest-access.md)). Publishing at
a lasting address asks for an account, because a published site needs an owner who can be reached about it.

## Core capabilities

- **Real-time multiplayer editing** with live cursors, per-element merge and Follow Me, as in every liveworkspace app.
- **Pages as routes, at every breakpoint**: a site's pages on the canvas at Desktop, Tablet and Phone, one breakpoint at a time with a switch in the toolbar.
  A style set at a larger breakpoint cascades down to the smaller ones, and an override at a smaller one is marked
  where it is set.
- **Sections and components**: a Section Library (Hero, Work, Text, Gallery, Team, Pricing, and the connected kinds:
  Articles, Docs, Forms, Sites), each previewed in the site's own theme, and the team's own components.
- **Theme Studio**: presets, type pairings, a contrast scale, a palette with locks, colours from a photo and a
  contrast check, shape (Square, Soft, Round), motion (Calm, Lively, Snappy), and Shuffle and Remix for a fresh take.
  A site is meant to look like its owner's, not like a template.
- **Connected content**: livedocuments articles as a blog or news section that updates when the article does;
  liveknowledge pages as help or docs; liveplanner forms whose answers land in a sheet; livedesign designs as pages
  and images.
- **Publishing**: progress, the site's addresses (with a clear DNS error state for a custom domain) and speed checks
  before and after.
- **Every platform feature**: the one account, the Explorer, export, telemetry, the status page, the MCP server and
  the CLI, as every liveworkspace app ships them.

## What it is _not_

- **Not a design tool for everything.** No logos, photo editing or 3D models; that is livedesign. A site can show
  what was made there.
- **Not a word processor or a knowledgebase.** Articles are written in livedocuments and help in liveknowledge; a
  site shows them, connected, and never holds a second copy to edit.
- **Not a spreadsheet or a form builder.** Forms are liveplanner's; a site embeds them and their answers stay in
  liveplanner.
- **Not a web host for anything.** It publishes the sites built in it, not arbitrary files, servers or code.
- **Not a page-speed compromise.** Nothing ships to a visitor that the page does not need; the editor never does.

## Boundaries that have moved

A boundary nobody maintains is not a boundary. When one moves, it gets recorded here in the same change, with the
spec that moved it.

- **Wireframe pages only**: livesites began as livedesign, with logo, wireframe, photo and 3D model pages, and was cut
  down to wireframe pages, each a route of a site
  ([Not in livesites](../002-project-scope/not-in-livesites.md), build plan step 3).

## Why it matters

A website is where a team's work meets everyone else. livesites exists to make that step **fast, connected and
unmistakably the team's own**: built together, from the work they already do, and published without a copy that
drifts.

"Connected" is the load-bearing word. The honest check on any new feature is not "is this good?" but "does it help a
team publish what it already makes, and keep it true?".

## How it ships

livesites is **open source** (MIT) and also runs as a **hosted product**, free for everyone. Pro, the platform's
subscription, raises limits and adds custom domains; with Pro off nothing Pro is shown
([Open source + distribution](../002-project-scope/open-source-and-business-model.md)).

The editor is **always available without signing in**: a visitor can build a real site before being asked to create
an account. Signing in (a liveworkspace account) unlocks sync, teams, publishing at a lasting address and
per-account history.

Usage is measured, anonymously and first-party, and published at `/telemetry`
([Telemetry + public transparency dashboard](../017-telemetry/telemetry.md)).
