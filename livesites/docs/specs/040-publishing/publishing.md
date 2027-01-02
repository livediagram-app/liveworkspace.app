# Publishing

**Publish** builds a site into static files and serves them at its addresses
([Domain language](../003-system-architecture/domain-language.md)). This spec is what a publish is, who may do it,
what the build makes, what is kept, and what the Publish panel shows. Where the files are served from is
[Hosting](hosting.md); custom domains are [Custom domains](custom-domains.md); reports and takedown are
[Abuse](abuse.md). The implementation detail is in the [blueprints](blueprints/README.md).

## What a publish is

A publish is one **build** of the site's latest saved content, made in one go and switched live in one step.

1. **Snapshot.** The site as its room last saved it (`Tab.site` of the site's site tab,
   [The site model](../030-site/site-model.md)): every page and route, its sections and components, the site-wide
   header and footer, the Theme and the settings (name, description, language, favicon, social picture). Nothing unsaved in
   anyone's browser is published. Two people pressing Publish at once publish the same snapshot or the later one,
   never a mix.
2. **Build.** A pure function (`@livesites/site-build`) turns the snapshot into files: one HTML page per route, the site's
   stylesheet and each page's own, a few bytes of script only where a feature needs it, the 404 page, `sitemap.xml`, `robots.txt`, the
   favicon and the social card. The same snapshot always builds the same bytes. Connected sections' content is read
   before the build, as the person publishing, and is part of the snapshot
   ([Connected content](../050-connected-content/connected-content.md) "Publishing").
3. **Check.** The build is checked before it goes anywhere: every internal link resolves to a page of the build, every
   picture can be fetched, the pages fit their budgets, and nothing a free address may not carry is in it
   ([Abuse](abuse.md) "Checks before a publish"). A failed check stops the publish and says what to change and on
   which page; nothing is uploaded. A picture with no words (alt text, or marked decorative) is a warning shown after
   the publish, not a stop: the site goes live, and the panel says which page to fix.
4. **Upload.** The files go to the sites bucket under the build's own id; the site's pictures and fonts go beside them
   once and are shared by every build that uses them.
5. **Go live.** One write points the site at the new build. Every address the site has serves the new build from
   that write on; no visitor ever gets a page of one build with the stylesheet of another, because a build's files
   are named by the build.

A publish that fails at any step before **Go live** leaves the live site exactly as it was.

### Who may publish

Publishing at a lasting address asks for an account ([Purpose](../001-project-vision/purpose.md)): a published site
needs an owner who can be reached about it.

| Action                                         | Owner (or a team member, for a team's site) | Editor through a link | Participant | Viewer |
| ---------------------------------------------- | ------------------------------------------- | --------------------- | ----------- | ------ |
| See the Publish panel, the address and history | yes                                         | yes                   | yes         | no     |
| Publish, Roll Back                             | yes                                         | yes                   | no          | no     |
| Choose or change the address, Unpublish        | yes                                         | no                    | no          | no     |
| Add or remove a custom domain (Pro)            | yes                                         | no                    | no          | no     |

- "Owner" is what the index's grant says: an Editor grant that came through the owner's own library or the team's,
  never a share link ([Share roles](../013-workspace/share-roles.md)). A guest holding an Editor's place may not
  publish until they sign in: the panel says **Sign In to Publish**. A guest on a Participant link is never asked to,
  since signing in would not let them publish: they read the panel as any Participant does.
- An Editor's site kept Offline (only in this browser) still shows **Publish** in its place, so a first-time person
  finds it where it always is. Its press opens the shared gate every gated tool uses ("Publish needs this site synced
  first", **Sync Site**; for a guest, **Sign In to Continue**), and once the site is synced the real pill takes over
  (`GatedPublishPill`, through the workbench's tool gate).
- A Participant sees where the site is live and its history, read-only ([What a Participant
  reads](#what-a-participant-reads)). A Viewer gets no button and no panel, and the api answers one as if the site
  were not there.
- **Opening the panel and being able to publish are two answers**, given by one rule the button, the command menu and
  anything else that opens the panel share. A link to one tab only opens neither: the api refuses it, since a publish
  is the whole site's.
- An API token may publish with its Editor grant, the same as the editor; a read-only token may only read the status.
- The api decides every one of these on the server from the grant; the panel only hides what it would refuse.

### Publishing by a rule

A rule publishes through the button's own path, as the person who made it
([Automations "Publish Site"](../013-workspace/automations.md#publish-site)): the same checks, moderation and history,
at most 20 of the site's 60 an hour, never a first publish, and never while the site is unpublished, held or taken
down. A connected source goes out by a rule only when it is live already or whoever put it on the site can open it
([Connected content "What a rule may publish"](../050-connected-content/connected-content.md#what-a-rule-may-publish)).
The panel's foot says when the next one is, and every one that was stopped since the last publish.

### An open editor keeps up

Whoever publishes, rolls back, unpublishes, or changes the address or the badge, whether a person, a rule or an
assistant, every open editor of the site hears it from the site's room and reads the status again with its own access:
the button, the panel, its History and the count of changes. Nothing polls. What someone changed since that publish is
still counted, and an edit not saved yet joins the count when its save lands. An editor whose connection dropped reads
the status again as it comes back. A source the publish read newer than this editor had is read again, so it is not
counted as a change.

### The address

Every published site has one free address, `https://www.livesites.app/live/<name>`, shown as
`livesites.app/live/<name>` ([Hosting](hosting.md) "Addresses"). Free addresses are paths on the app's host, not
subdomains, for now (Thomas, 2026-12-29: "can we not use subdomains for now and use /live/_sitename_ (unique)").

- The first publish asks for it, suggesting one made from the site's name (`Harbour & Hearth` suggests
  `harbour-and-hearth`), with the next free variant (`harbour-and-hearth-2`) when it is taken.
- A name is 3 to 63 characters of lower-case letters, digits and hyphens, starting and ending with a letter or digit,
  never `xn--` or two hyphens in the third and fourth places. Names in the reserved list ([Hosting](hosting.md)
  "Reserved names") and names that look like another company's ([Abuse](abuse.md) "Names that look like someone
  else's") are refused, each with its own sentence.
- The field tidies a name as it is typed or pasted: lower case, anything but letters and digits becomes one hyphen,
  and punctuation at either end is dropped (`Bistro!` reads `bistro`). A space or hyphen typed at the end stays, so
  `my-` can go on to `my-site`; leaving the field drops it.
- A name is unique across livesites. Claiming one is atomic: two sites asking for the same free name at once, one gets
  it and the other is told it was taken.
- **Change Address** moves the site to a new name. The old name keeps redirecting to the new one for 30 days and
  nobody else may take it meanwhile, so a link someone shared never lands on a stranger's site. Changing back within
  the 30 days takes the old name straight back.

### History and Roll Back

- Every publish is kept in the site's **history**: when, who, how many pages, the page weight and the speed estimate.
- The last **10** builds are kept whole. **Roll Back** on any of them (none while the site is on hold or taken down, when it is refused) points the site at it again in one write: no
  build runs, so it is instant. Roll Back is itself a history entry naming the publish it went back to ("Rolled back to 14 December, 10:42
  by Thomas"), with no page count or weight of its own.
- A [timed change](timed-changes.md) that is up is carried by every publish and by a Roll Back. Its own builds are kept
  apart (the last 3), so a year of notices never pushes out a person's.
- A build older than the last 10 has its files deleted; its history line stays, without Roll Back.
- A build's "Built with livesites" line is in its files, so an owner on Free can't Roll Back to one built without it
  on Pro: the server refuses ("That version hides "Built with livesites", which comes with Pro. Publish again to put
  it back with the line.").

### Unpublish

**Unpublish** takes the site off every address at once: the address answers "This site isn't published" and search
engines are told it is gone (`410`). The confirmation says so in those words, and that the address is kept for the
site for 30 days so publishing again brings it back. The builds are kept, so publishing again can Roll Back.
After 30 days unpublished, the address is released and the published files are deleted: every build, and the copies of
pictures, videos and captions made for them. The site itself stays as it was in the editor, with its own pictures,
content and version history. Its publish history keeps its lines, without Roll Back, and publishing again builds
everything afresh, at the old address if it has not been released yet, else at one chosen then (the old one again, if nobody has taken it).

- Once deleted, only a publish puts files back. A rule's checks still read and check the site and report the same
  problems, and a timed change can still be saved, but neither copies a picture, video or caption to the published side.
  A picture removed from the gallery before the next publish is therefore not in it. Fonts are shared by every site and
  are not deleted.
- A publish after a deletion that fails or stops part way, a person's or a rule's, leaves nothing for good: what it had
  copied or uploaded goes with the next daily run. One that goes live keeps everything.
- Past its 30 days an address is still the site's until it is released, which happens when names are next looked up;
  the panel then stops saying it is kept for 30 days.
- The api's daily run deletes them, oldest first, a fixed number of sites a day, so files go within days of their
  thirtieth, not to the hour.
- Only a site that is **unpublished** loses files. One live, on hold or taken down keeps them, and a hold or takedown
  undone on an unpublished site starts a new 30 days.
- A site published, rolled back or restored before its files are claimed for deletion keeps them all. A publish that
  starts while they are being deleted waits for that to end, then goes live whole.
- A site unpublished before this rule was kept has 30 days from when the rule began.

A site **deleted for good** (emptied from Trash, or its owner's account closed) is unpublished the same way at once,
by the api's purge (`publish/forget-site.ts`): its custom domain is removed at Cloudflare and freed, and every file
it published (builds, pictures, videos) is deleted. Its free address is held for the 30 days as after Unpublish, so
nobody can take it over and pose as the site.

### A site in the Trash

A site moved to the **Trash** goes offline at once (Thomas, 2026-12-29), so a site its owner meant to delete is never
left on the web for the Trash's 30 days: wherever it was trashed (the editor, the Explorer, the API or MCP), the
index tells the api (its `standing` door, `routes/internal-items.ts`), which unpublishes it as **Unpublish** does. Its
address answers "This site isn't published" (`410`) and is held for the site for 30 days, its builds are kept, and a
custom domain stays attached and serves the same page. The registry remembers whether the site was **live when it was
trashed**.

**Restore** from the Trash puts back what the Trash took: a site that was live when trashed is live again on its last
build at once, with no new publish, at the same address (its custom domain too). One that was unpublished, never
published, held or taken down stays as it was. If its free address was released meanwhile (30 days unpublished), the
site stays unpublished and its owner publishes it again with a name. The same holds once its files are deleted. Emptying the Trash deletes it for good (above).

### Changes to publish

The editor shows how many **changes** the live site is behind the saved site: "3 changes to publish".

- A change is one page added, removed or edited (its sections, its route, its title or its SEO), the site-wide
  header or footer changed, the Theme changed, the site's settings changed, or a connected source's content changed
  since the live build. Each counts once however many edits it took.
- It is worked out by comparing each page's content fingerprint, and the Theme's and the settings', with the ones the
  live build recorded. Nothing is counted on the client.
- A site never published shows "Not published yet"; a site whose live build matches shows "Up to date".

### Limits

| Limit                  | Value       | Why                                               |
| ---------------------- | ----------- | ------------------------------------------------- |
| Pages a site publishes | 60          | The site model's own limit (`SITE_LIMITS.pages`)  |
| One page's HTML        | 512 KB      | A page that big is never fast                     |
| The site's stylesheet  | 256 KB      | The same                                          |
| Pictures in one build  | 300         | Each picture is processed once per publish        |
| One picture            | 25 MB       | The media service's Largest Image                 |
| Publishes, per site    | 60 an hour  | A build costs work and storage; Roll Back is free |
| Publishes, per account | 10 a minute | Bursts from a script                              |
| Builds kept whole      | 10          | Roll Back's reach                                 |

A limit met is said in words on the panel ("This site has published 60 times in the last hour. Try again in 12
minutes."), never as a bare error.

## The static build

What a published page is, whatever the site holds ([Purpose](../001-project-vision/purpose.md): "a fast, plain
website ... no editor code in it").

### Files

| Path                         | What                                                                                                                                                       | Caching    |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| `/index.html`                | The home page (`/`)                                                                                                                                        | revalidate |
| `/<route>/index.html`        | Every other page, served at `/<route>` (no trailing slash)                                                                                                 | revalidate |
|                              | A collection route (`/journal/[slug]`) publishes one page per connected article; until connected content fills it, it is left out and the progress says so |            |
| `/<route>/<slug>/index.html` | A post, or a docs page ([Connected content](../050-connected-content/connected-content.md))                                                                | revalidate |
| `/<route>/feed.xml`          | An Articles section's RSS feed                                                                                                                             | revalidate |
| `/<route>/search.json`       | A Docs section's search index                                                                                                                              | revalidate |
| `/_assets/*.<hash>.js`       | The docs search and the form scripts, on the pages that use them only                                                                                      | immutable  |
| `/404.html`                  | The site's own 404 page, in its theme, with its nav                                                                                                        | revalidate |
| `/_assets/site.<hash>.css`   | The site's stylesheet: the base, the faces, the Theme's tokens, the header and footer, the breakpoints they use                                            | immutable  |
| `/_assets/page.<hash>.css`   | A page's own stylesheet: its sections' styles and their breakpoints                                                                                        | immutable  |
| `/_media/<sha>/...`          | The site's pictures, resized ([Hosting](hosting.md) "Pictures")                                                                                            | immutable  |
| `/_fonts/<sha>.woff2`        | The Theme's two faces, self-hosted                                                                                                                         | immutable  |
| `/sitemap.xml`               | Every page, canonical addresses                                                                                                                            | revalidate |
| `/robots.txt`                | Allows everything, names the sitemap                                                                                                                       | revalidate |
| `/favicon.svg`               | The favicon of a site without its own: its initial on the Theme's accent                                                                                   | revalidate |
| `/_media/<sha>/icon`         | The site's own favicon, 180 by 180 ([Hosting](hosting.md) "Pictures")                                                                                      | immutable  |
| `/_media/<sha>/card`         | A social picture, 1200 by 630                                                                                                                              | immutable  |

### Pages

- **Semantic HTML.** `<html lang>` from the site's language; the site-wide header section (with the `nav`) as the
  page's `<header>`, the page's own sections inside `<main>`, the footer section as its `<footer>`; each section a
  `<section>` labelled by its first heading. The renderer draws the sections; the build places them in these
  landmarks and adds a **Skip to Content** link first.
- **One `<h1>` per page.** The check counts them: none, and the build makes the page title a visually hidden `<h1>`
  at the top of `<main>`; more than one is a problem the panel names ("/menu has 2 main headings. Make one of them
  a smaller heading."). A skipped heading level is a warning.
- **Every picture has its words:** its alt text, or `alt=""` when the author marked it decorative. A picture with
  neither is drawn with `alt=""` and named as a warning ("A picture on the home page has no description").
- **Links** between pages are relative to the site root (`/menu`), so a page reads the same at every address. A link
  out of the site opens in the same tab and carries `rel="noopener"`; one the author marked "open in a new tab" also
  carries `target="_blank"`.
- **No inline style or script.** Every style is a class in the stylesheet and every script is the one file, so the
  host's Content Security Policy needs no `unsafe-inline` ([Hosting](hosting.md) "Headers"). The one exception is
  the JSON-LD block, which browsers never run.

### SEO and social

Each page's `<head>` has, in this order: charset, viewport, title (the renderer's, `<page title> | <site name>`; the
home page the site's name alone, as search results and tabs show it), description, canonical (the site's primary address, [Custom domains](custom-domains.md) "Primary
address"), Open Graph (`og:title`, `og:description`, `og:url`, `og:type`, `og:site_name`, `og:image` with its size,
`og:locale`), Twitter card (`summary_large_image` with a social picture, else `summary`), the theme colour, the
favicon links, the preloads, the stylesheet, and the JSON-LD (`WebSite` on every page; `Organization` with the
site's name, logo and the footer's links on the home page).

- **The social picture** is the page's own (`page.seo.image`), then the site's (`settings.socialImage`), then none:
  the link shows words only. `og:image` and `twitter:image` are always absolute, on the build's origin, so a free
  address's is `https://www.livesites.app/live/<name>/_media/<sha>/card` and a custom domain's
  `https://<domain>/_media/<sha>/card`.
- **The favicon** is the site's (`settings.favicon`) as `rel="icon"` and `rel="apple-touch-icon"`, else the initial. Its
  address is a root path, which the host puts under `/live/<name>` on a free address as it does every other.
- Both are sent out in the shape they are shown in, cut from the middle and never stretched, whatever shape the
  picture is (the editor offers the crop first, so its owner chooses the part; an agent's may be any shape). One
  smaller than it needs ([The Publish panel](#the-publish-panel) "Site Pictures"), or that could not be fetched, is a
  warning after the publish, never a stop; one that could not be fetched is left out, so the favicon is the initial
  and the next picture in the order above stands in.
- `sitemap.xml` lists every page at its canonical address with the build's date as `lastmod`.
- `robots.txt` allows everything and names the sitemap. A page whose SEO says **noIndex** carries
  `<meta name="robots" content="noindex">` and is left out of the sitemap.
- On a free address the build's origin is the address itself, `https://www.livesites.app/live/<name>`, so the
  canonical links are `…/live/<name>/` and `…/live/<name>/menu`, the paths the host serves without a redirect. A
  crawler reads `robots.txt` only at a host's root, so `/live/<name>/robots.txt` means nothing to it: a free address
  is found through its sitemap and its canonical links (and a custom domain's `robots.txt` works as ever).

### Typography, layout and breakpoints

A page's body and styles are drawn by the site model's **one renderer** (`renderSitePage`,
[The site model](../030-site/site-model.md) "Rendering"), the same that draws the editor's frames, so what the editor
shows is what publishes. The build wraps what it draws in the page around it and never draws a section itself.

- The Theme's tokens are CSS custom properties, so every section names tokens, never raw values.
- Type is fluid through its Phone, Tablet and Desktop sizes ([The site model](../030-site/site-model.md) "Responsive with no work").
- **Breakpoints** apply through container queries on the page's root: Desktop is the base, **Tablet** below 1024
  pixels wide, **Phone** below 640, each holding only what an override changes
  ([The site model](../030-site/site-model.md) "Breakpoints and overrides").
- The renderer's CSS is split by where it is used: the rules every page shares (the build's base, the faces, the
  header, the footer, the Theme) go in the site's stylesheet, cached once for every page; the rest of a page's rules
  go in that page's own small stylesheet, so a page never downloads the others' sections.

### Pictures

- Every picture is served in widths it needs (`srcset` at 480, 768, 1080, 1440 and 1920 pixels, never wider than its
  original) with `sizes` from its column, and modern formats where the visitor's browser takes them
  ([Hosting](hosting.md) "Pictures").
- A livesites picture (`/api/images/<id>`) publishes only when it is the owner's or the site may serve it (its
  placement grants, [Images](../009-elements/images.md) "Placement grants"), exactly what the editor shows: an id
  pasted into a site never copies someone else's picture to the web.
- A picture or video from the web is read only through the platform's SSRF-safe fetch (api-kit `fetchPublicBytes`,
  liveworkspace architecture.md "Fetching a URL someone gave"): https on port 443 to a public address, no
  credentials in the link, every redirect checked the same way (at most 3), 15 s and 25 MB at most.
- Every `<img>` carries `width` and `height` from its original, so nothing shifts as it loads.
- The **first picture of the first section** (the hero) loads eagerly with `fetchpriority="high"` and is preloaded;
  every other picture is `loading="lazy"` and `decoding="async"`.

### Videos

- A background video's link is fetched once at publish, like a picture from the web: an MP4 or WebM (by its first
  bytes), up to 25 MB, kept by its content hash and served from the site's own address
  ([Hosting](hosting.md) "Videos"). One that can't be fetched, or is not a video, publishes as its poster, and the
  progress says so ("1 video couldn't be fetched, so its picture shows instead").
- The video is never the page's largest paint: its poster is the box's picture, sized, preloaded as the hero when
  it is the page's first, and the speed estimate counts it, not the video. A phone page never loads the video
  (its `<source>` asks for 640 px and up), so the phone weight and the estimate leave it out.

- A **video a visitor plays**, and an **embed**, publish as a still under a link, with nothing asked of anyone else until
  a press ([Video and embeds](../030-site/video-and-embeds.md) "What loads, and when"). Each still is copied as a picture
  is. A publish asks again whether each YouTube or Vimeo video is still there, whether each website still lets others
  show it, and that each of our own files' links is this site's own.

### Fonts

- The Theme's heading and body faces are the site's (`SITE_FONTS`, [The site model](../030-site/site-model.md) "The Theme"): the same families,
  served from the site's own address as WOFF2 (`/_fonts/`), never from a third party at visit time. They are fetched
  once at publish from the editor's font source and kept by their content hash.
- Each `@font-face` has `font-display: swap`; the heading face's regular weight is preloaded. Only the weights the
  site uses are listed, and only the Latin and Latin Extended subsets.
- Where the font source cannot be reached at publish, the build falls back to each face's system stack and says so in
  the progress ("Fonts couldn't be fetched, so system fonts stand in").

### Script

A published page carries **no script** unless a connected section needs one. The phone menu is the renderer's
`<details>` element, motion is CSS under `prefers-reduced-motion: no-preference`, and a page transition is a
cross-document View Transition in the site sheet, under the same media query
([Theme Studio](../030-site/theme-studio.md) "Page Transitions")
([The site model](../030-site/site-model.md) "Rendering"). Two features add one small file each, only to the pages
that use them, within the budget below, and work without it: the docs search and a connected form
([Connected content](../050-connected-content/connected-content.md)). A page with an animated node links the motion
script (`_assets/motion.<hash>.js`, under 1 KB), which starts the entrances; without it every node shows where it
is ([Animation](../030-site/animation.md) "The script"). A page with a video or an embed links the media script
(`_assets/media.<hash>.js`), which plays each in place; without it each is a link to a new tab. A site whose header
stays in view links the header script (`_assets/header.<hash>.js`, under 1 KB gzipped), which closes the phone menu on
Escape and on a press outside it ([Section library](../030-site/section-library.md#a-header-that-stays-in-view)).

### Budgets

| Budget                                               | Value                                                       |
| ---------------------------------------------------- | ----------------------------------------------------------- |
| The home page's HTML and CSS, before pictures        | under 60 KB                                                 |
| The script, when there is one                        | under 2 KB gzipped                                          |
| The media script, on a page with a video or an embed | under 3.5 KB gzipped                                        |
| Asked of another company before a press              | nothing, unless its owner set a website to load As It Nears |
| No editor code                                       | none, ever                                                  |

`packages/site-build` tests hold each one: a page-weight test over a full template site, and a test that no output
file names an editor bundle (`/_next/`, React, the editor's packages).

## Speed checks

The Publish panel shows how fast the published site is, honestly: what is **measured** from the build, and what is
**estimated** from it, each named as such.

- **Measured, every publish:** each page's weight (HTML, CSS, script and fonts, and its pictures at a phone's width),
  its number of pictures, which element is its likely **largest paint** (the hero picture, else the `<h1>`), and
  whether any picture is above the fold without a size.
- **Estimated from the measurements:** Largest Paint (LCP), Layout Shift (CLS) and Response (INP), worked out for a
  mid-range phone on a 4G connection from the bytes on the critical path, the number of round trips, and the script
  on the page. Each shows Good, Needs Work or Poor by the Core Web Vitals thresholds (LCP 2.5 s and 4 s, CLS 0.1 and
  0.25, INP 200 ms and 500 ms) and says "Estimated" beside it.
- **What to fix** where one is not Good, in the page's words: "The hero picture on /menu is 2.4 MB at a phone's
  width. Use a smaller picture or crop it."

The estimate is not a lab test. Real visitors' speed is not measured: livesites adds nothing to a published page to
measure it. Visits, and the names of the websites they came from, are counted as the host serves a page, as daily totals
with nothing about the visitor, for the site's people to read in the [Site dashboard](site-dashboard.md).

### Preview before publishing

**Preview**, left of Publish (Thomas, 2026-12-29: "I need a preview button to the left of publish which shows me the
site on /preview so I can interact with it before publishing to test it"), and beside Add Page in the Pages sidebar, opens the unpublished draft at
`/site/<id>/preview`, drawn by the same renderer as the static build, for the people who can open the site in the
editor and no one else. Its links stay inside the preview, and its forms send nothing
([Site editor](../004-interface-design/site-editor.md) "Preview"). It publishes nothing and changes nothing.

## The Publish panel

The **Publish** button sits at the top right of the editor beside Share
([Site editor](../004-interface-design/site-editor.md) "The chrome"). **Its fill says where the site stands**
(Thomas, 2026-12-29: "If nothing is published the Publish Button in the top right has no background, if its published
and up to date, its green, if published but out of date, its orange"): a plain corner action in Share's tone before
the site is live (never published, unpublished, held, kept offline, or a guest's), with the same padding and gaps as
Share and Sign In beside it; **green** (emerald 700, white label) while live and up to date; **amber** (amber 700,
white label) while live with changes not published. Both fills hold 4.5:1 for the label in light and dark. The tone
is the overview chip's (`statusTone`, one source), the fill eases between them (`duration-short`, none under reduced
motion), and its hover card says the state in words first, so colour is never the only sign: "Not published yet.",
"Live, up to date.", "3 changes not published."; its name adds the changes ("Publish, 3 changes to publish"). On a phone it sits at the top beside the brand
pill. Its globe is drawn as Share's glyph is, with no icon slot, and its label is trimmed to the cap band
(`text-optical-centre`), so glyph and label centre in the pill as one chip; where the corner card is compact, and
on a phone, the label is not drawn at all (the button's name still says Publish and the changes waiting), so the globe
alone centres in the square ([Optical alignment](../004-interface-design/optical-alignment.md)). Nothing else in the
editor repeats the state: the Pages sidebar's foot no longer carries a Publish line (Thomas, 2026-12-29: "I don't like
the Not Published bit at the bottom of the left sidebar, remove").

The panel is a sheet from the right on desktop and tablet (460 pixels wide) and a bottom sheet on a phone, titled
**Publish &lt;site name&gt;** (Thomas, 2026-12-29: "publish screen is rubbish and doesn't offer me the pro custom
domain"). It reads top to bottom as one story: where the site is now, where it lives, what goes out, and the one
button that sends it. Each part is a section under a small heading; a section's controls carry their own labels
(the address field's `livesites.app/live/` prefix, the domain field's `www.example.com` placeholder), never a second
label over them. Anything that appears or goes (a form opening, a confirmation, a section a state adds) grows and
fades in and folds away (`row-open` / `row-close`), and simply appears and goes under reduced motion.

1. **The overview**, at the top: the home page's picture beside the site's state, so it is clear at a glance what
   is on the web. The picture is the top of the home page as the frame draws it now (the Pages panel's own
   `TopOfPage`, so it follows every edit with no request), 16 by 10, in a rounded frame. Beside it a state chip and one line:

   | State              | Chip (colour)                     | Line                                                                                                                                                     |
   | ------------------ | --------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
   | Never published    | **Not Published** (slate)         | "Not on the web yet."                                                                                                                                    |
   | Live, up to date   | **Live** (green)                  | "Published 2 hours ago by Thomas" (who, when it is known)                                                                                                |
   | Live, with changes | **Changes Not Published** (amber) | "3 changes since it was published 2 hours ago"                                                                                                           |
   | Unpublished        | **Unpublished** (slate)           | "Off the web. Its address is kept for 30 days."                                                                                                          |
   | Past those 30 days | **Unpublished** (slate)           | "Off the web. Its address is still yours until it is released, and publishing again uses it." (once released: "Its address was released after 30 days.") |
   | On hold            | **On Hold** (amber)               | the held notice's sentence, shortened                                                                                                                    |
   | Taken down         | **Taken Down** (red)              | "It broke the Acceptable Use rules and can't be published"                                                                                               |

2. **Progress** while a publish runs, in place of nothing (it grows in under the overview): a bar and the steps, each
   ticked as it finishes ("7 pages built, no editor code sent to visitors", "23 pictures resized, 1.8 MB down to
   412 KB", "Every link checked, none broken", "Going live"). A failed check lists what to change, each with
   **Show Me** that selects the element on the canvas. **Once it is live** the progress gives way to a success card:
   "Your Site Is Live", the primary address as a link, **Copy Link** and **Open Site**, and anything worth a look
   after it (at most three, then "and 2 more"). While it shows, the Free Address section (3) folds away when the
   card's address is the free one, so the address is shown once; **Done**, or closing the panel, brings it back.
3. **Free Address:** before the first publish, and on an unpublished site whose old address was released, the address field with the suggestion and its verdict under it
   ("Available · Your site goes live at this address.", or why not). After it, the address card: its state dot, `livesites.app/live/<name>`, "Live · free
   address" (or "Sends visitors to www.example.com" while a custom domain is Live), **Copy Link** and **Open Site**
   as icon buttons, and **Change Address**, which opens the field in place.
4. **Custom Domain**, offered to every owner, published or not ([Custom domains](custom-domains.md) "The panel").
   On Free its heading carries the outline Pro badge and **Connect Domain** stays, greyed, with "Part of Pro." and
   **Upgrade** under its sentence.
5. **Site Pictures:** the favicon and the site's social picture, in one card of two rows
   ([Site Pictures](#site-pictures)).
6. **What Gets Published:** the pages that go out ("7 pages: Home, Menu, About and 4 more") and what the editor can
   already see would stop the publish or make the site worse, worked out from the site as it is now (no request but
   the Contact forms' reach check, [Section library](../030-site/section-library.md) "Who chose the plan"):

   | Found                                                             | Kind  | Says                                                                                                                                                                                                                                                |
   | ----------------------------------------------------------------- | ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
   | The site has no pages                                             | Stops | "The site has no pages yet. Add a page to publish it."                                                                                                                                                                                              |
   | A Contact form sending to a plan not fully chosen                 | Worse | "The form on /contact sends answers to your email until its plan, card type and column are chosen."                                                                                                                                                 |
   | A Contact form whose plan its chooser can no longer edit          | Worse | "The plan the form on /contact sends to can't be reached. Its messages go to your email until it is chosen again."                                                                                                                                  |
   | Pictures on links from other websites (not uploaded to livesites) | Worse | "3 pictures are linked from other websites. They are copied as you publish; one that can't be fetched stops the publish." A link's [share picture](../030-site/section-library.md#a-links-share-picture) is left out instead, and the note says so. |
   | Pictures with no description (not a decorative logo)              | Worse | "2 pictures have no description for screen readers."                                                                                                                                                                                                |
   | A connected section with nothing connected yet                    | Worse | "The Diagrams section on /book isn't connected yet, so visitors see "Nothing to show yet". Connect it or remove it."                                                                                                                                |
   | Links still on a social site's placeholder home page              | Worse | "2 links still go to a placeholder, a social site's home page. Point them at your own pages."                                                                                                                                                       |

   Each names its page and has **Show Me** where it is one element: the panel closes, the canvas opens the page,
   selects the element and glides its section into view, as adding a section does. At most three show, the rest behind
   **Show All**; with none, the section says "Nothing to fix" with a tick. The build's own checks still decide
   ([What a publish is](#what-a-publish-is) 3): this is a heads-up, not the gate, so only a site with no pages
   disables Publish here.

7. **Speed, last publish:** Largest Paint, Layout Shift and Response for the home page, each in its rating's colour,
   with **All Pages** listing every page's weight and estimates. Published sites only.
8. **History:** the last three publishes, and the live one when a roll back made it an older one, each with when,
   who and its weight, **Roll Back** on each kept build (not on a held or taken-down site), and **Show All** for the rest.
9. **Built with livesites:** the same setting as the footer's Design panel group, drawn the same way
   ([Section library](../030-site/section-library.md) "Built with livesites"). Shown before the first publish too.
10. **The foot**, pinned under the scrolling body with a hairline over it: the primary button on the right,
    **Publish** before the first publish, **Publish 3 Changes** with changes, **Publish Again** when unpublished, and
    a quiet **Publish Again** when up to date; **Preview** (secondary, an eye beside its label) directly left of it,
    opening the draft at `/site/<id>/preview` in its own tab so the site can be tried before it goes out
    ([Site editor](../004-interface-design/site-editor.md) "Preview"); **Unpublish** on the left while live (the
    owner). Unpublish opens its
    confirmation in the foot, its consequence spelt out ("Unpublish this site? livesites.app/live/harbour-and-hearth
    shows "This site isn't published" within a minute, and its address stays yours for 30 days."; the host
    holds a site's record for up to 30 seconds per isolate and in KV's edge cache, DEFAULTS P9), with
    **Unpublish Site** and **Keep It Live**. A held or taken-down site has no Publish.

A guest who holds an Editor's place sees **Sign In to Publish**.

### What a Participant reads

The same button, in the same place, and the same panel, with nothing in either that publishes or says it will.

- **The button** says where the site stands, in a word or two: **Live**, **Not Published**, **Unpublished**, **On Hold**
  or **Taken Down** (**Status** until that is read). It keeps Share's plain tone in every state, never the green or
  amber fill, with a small dot on its globe in the state's colour. Its hover card is titled **Site Status** and says
  the state in a sentence; its name is "Site Status, Live". The command menu calls it **Site Status…**.
- **The panel** is titled **Site Status** and has no foot. Each part shows its facts or is left out whole, never a
  disabled button or an empty heading:

  | Part                        | A Participant                                                                                           |
  | --------------------------- | ------------------------------------------------------------------------------------------------------- |
  | Overview                    | As everyone. Never published: "Not on the web yet. The site’s owner and Editors can publish it."        |
  | Progress of a publish       | Left out                                                                                                |
  | On hold, taken down         | The overview's chip and line say it. The notice is left out (what to do about it is an Editor's)        |
  | Pages left out              | Left out: only an Editor can fill them                                                                  |
  | Free Address                | The address, its state, **Copy Link** and **Open Site**. Left out before the first publish              |
  | Custom Domain               | Once it is Live: its name, **Active** and **Open**. Before that it is set-up, the owner's, and left out |
  | Site Pictures               | Both rows, with no buttons                                                                              |
  | What Gets Published         | Left out                                                                                                |
  | Updated Since You Published | Left out. The overview's count of changes includes them                                                 |
  | Speed                       | The numbers and **All Pages**, without what to fix                                                      |
  | History                     | Every row and **Show All**, without **Roll Back**                                                       |
  | Built with livesites        | Left out                                                                                                |

- **The api sends no more than that.** Domain set-up (the records, the error's detail, the release date) and what the
  owner's plan includes go to the owner alone; a domain not yet Live is not named to a Participant at all.
- **A role that changes while the panel is open** changes the panel with it, with no reload: the controls go at once
  when a person may no longer publish, arrive once the api confirms they may, and the panel closes when they may no
  longer see it. A refusal for want of the role reads the status again, so a stale control goes after one press.

The panel follows the editor's appearance (light, dark, Steel, Midnight), every control is reachable by keyboard in
order, the progress bar is a `progressbar` with its value, each step's result is announced politely, and the sheet
traps focus and returns it to the Publish pill when closed.

### Site Pictures

The site's **favicon** (its picture in the browser tab) and its **social picture** (the picture on a shared link), set
here because they are what the web shows of the site before anyone opens it (the owner's design A, "Two Rows").

- **Favicon row:** the icon in a tile, "Automatic, the site's initial", "Uploaded" or the picture's name, and
  **Change**.
- **Social Picture row:** a landscape thumbnail (a dashed box with a picture glyph when there is none), "None, links
  show words only", what the picture is, or which pages have their own ("Menu has its own", "2 pages have their
  own"), and **Change** (**Choose** when there is none).

Each button opens a window beside the panel on a desktop, a sheet over it on a phone. It says when the change is seen
("from the next publish"), with Help and close.

- **The Favicon window** previews the icon in two browser tabs with the site's name, Light and Dark. Under them:
  **Automatic**; **From Your Site**, three of the pictures the site draws (its logo first) and **All**, which opens
  the image picker; and **Uploaded**, the file's tile, name and size with **Replace**, or **Upload a Picture**.
- **The Social Picture window** previews the shared link's card at 1.91:1 with the site's domain, the home page's title
  and its description. Under it: **From Your Site**, **All**, **Upload a Picture** and **Use No Picture**. Then
  **Pages With Their Own**, a row for each with **Change**, and how many pages use the site's.
- **A page's own** is set in its Page Settings, under Search Description
  ([Site editor](../004-interface-design/site-editor.md) "Pages sidebar"): **Choose Its Own**, or **Change** and **Use the
  Site's**. The order is the page's own, then the site's, then words only.
- **Too small:** a favicon needs 180 by 180 or more, a social picture 600 by 315 or more. A smaller one is not taken:
  an amber notice at the top names it, its size and what is needed, says nothing changed, and offers **Choose
  Another**.
- **The wrong shape:** more than 2% off square, or off 1.91:1, the window offers a crop of that shape that is dragged
  (or moved with the arrow keys) and zoomed, never past the size needed. **Use This Crop** keeps the cropped copy as
  a new picture in the gallery; the original is untouched. Nothing is ever stretched.
- **Uploads** are the image picker's: PNG, JPEG, WebP or GIF, never SVG ([Images](../009-elements/images.md)), and a refused or
  failed one says why in the window with what was there kept.
- Every change is saved at once as one undo step, as any site setting is, and counts as one change to publish (the
  site's settings, or the page for its own). A picture only a setting names is one the site uses: it is copied at
  publish and never cleaned up as unused.
- **Who:** an Editor changes them. A Participant reads both rows with no buttons, and a Viewer has no Publish panel;
  the room refuses a site change from either. On an Offline site a page's own social picture waits for **Sync Site**,
  since a shared link can only show a picture that has an address.
