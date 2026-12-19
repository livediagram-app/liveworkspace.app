# Brand icons

Full-colour marks for the everyday SaaS tools teams draw in process maps, tool landscapes, integration diagrams,
slides and plans: Atlassian, Jira, Confluence, Trello, Notion, Slack, Microsoft Teams, Google Workspace, Microsoft
365, GitHub, GitLab, Figma, Miro, Asana, Linear, Salesforce, HubSpot, Zoom, Stripe, Zapier, Datadog and the rest.
Before them people pasted screenshots of logos. The category is named **Brands** (owner's decision recorded on Work
Tracker 1835, 2026-12-15; it can be renamed later).

## In the palette

**Brands** is the Icons category's **Brands side** (Work Tracker 1910; a category of its own before it). Every mode and page kind offers it, beside the Icons, Tech and Stickers sides, through the category's side picker (Icons, Tech, Brands, Stickers) ([Canvas and palette](../008-canvas/canvas-and-palette.md) "Icons category"). livedesign
had no drag type for a coloured mark, so it gains one (`TECH_ICON_DND_MIME`), and a Brands id added from a tile,
the strip's Search or the Search panel always becomes a standalone element named for the brand, never an icon
folded into a selected shape.
Its ten groups browse down the side's rail (and, on a strip that shows the category's groups, as openers, each opening its marks); the category's one search and the
toolbar's Search find a mark by name or alias, and a tile drags straight onto the canvas (on the Technology drag
type: it lands as the same element). A placed mark carries the brand's name as its caption.

A Brands tile is named for its mark, "Add Jira Logo", while its caption stays the brand's name ("Jira"). The word
keeps a mark from sharing a name with an element type: Square the payments brand lists beside the Square shape in
Search, and the shape keeps "Add Square".

## Source and licence

- **The marks come from [Simple Icons](https://simpleicons.org) (CC0-1.0)**, pinned to one version
  (`simple-icons-manifest.json` in `../packages/icons`) and vendored: only the marks the catalogue names are copied
  into `../packages/icons/src/simple-icons.generated.ts` by `vendor:simple-icons`, so the Brands chunk carries about
  70 kB of paths rather than the 3,500-mark set (16 MB unpacked). Each mark keeps the **official brand colour Simple
  Icons records** for it. A mark Simple Icons lists under a licence of its own (Jenkins' CC-BY-SA, Webex's custom
  terms) is never vendored: the script refuses it.
- **Full-colour, multi-tone press-kit marks are left out.** Their licences vary per brand and most forbid
  redistribution; a single-colour mark on its brand colour is what Simple Icons publishes for exactly this use.
- **The marks are trademarks of their owners.** Simple Icons' CC0 covers the drawings, not the trademarks; they are
  shown to name the product (nominative use), never recoloured, distorted or used to suggest endorsement. Each
  product's `THIRD_PARTY_NOTICES.md` says so under "Simple Icons".
- **Brands Simple Icons does not carry** (their owners asked for removal) get a **drawn stand-in**: our own generic
  line-art glyph on the brand colour, labelled with the brand's name, never an imitation of the mark. They are Slack
  (a hash), Microsoft Teams (two people), Microsoft 365 (an app grid), Word (a page), Excel (a grid), PowerPoint (a
  screen with a chart), SharePoint (linked sites), OneDrive (a cloud), Outlook (an envelope), Salesforce (a cloud
  with a trend) and Monday.com (three columns). Google Workspace uses Google's own mark from Simple Icons.
- **Wanted but absent from Simple Icons 16.41.0, and not drawn:** Canva, Smartsheet, Wrike, Pipedrive, Freshdesk,
  Adobe, DocuSign, Power BI, Tableau, Segment, Amplitude and OpenAI. A later version that carries one is a
  manifest line and a catalogue entry away.

## The catalogue: `../packages/icons/src/brand-icon-catalog.ts`

```ts
type BrandIconDef = {
  id: string; // 'brand-jira': every Brands id starts with brand-, so none clashes with a Technology id
  label: string; // 'Jira'
  short?: string; // a shorter palette caption ('Teams' for Microsoft Teams)
  group: BrandGroup; // its browse group
  aliases: string; // other names people type: 'jira software', 'g suite', 'ms teams', 'office 365'
  keywords: string; // what it is for: 'issues tickets tracker'
  color: string; // tile fill: the brand colour
  glyph: string; // the mark (or the stand-in) drawn on the tile, in the 0..24 box
  source: 'simple-icons' | 'drawn';
};
```

87 marks in ten groups, in browse order: **Work** (Atlassian, Jira, Trello, Asana, Linear, ClickUp,
Monday.com, Basecamp, Todoist, Airtable), **Docs** (Confluence, Notion, Google Workspace, Docs,
Sheets, Slides, Forms, Microsoft 365, Word, Excel, PowerPoint, SharePoint, Coda, Obsidian, Evernote), **Chat** (Slack, Microsoft Teams, Zoom, Google Meet, Google Chat, Discord, Loom, Mattermost, Gmail, Outlook,
Google Calendar, Calendly, WhatsApp, Telegram), **Code** (GitHub, GitLab, Bitbucket, GitHub Actions, CircleCI,
Postman, Netlify), **Design** (Figma, Miro, Sketch, Framer, Excalidraw, Webflow), **CRM** (Salesforce,
HubSpot, Zendesk, Intercom, Help Scout, Mailchimp, Zoho, Typeform, SurveyMonkey), **Storage** (Google Drive,
Dropbox, Box, OneDrive), **Payments** (Stripe, PayPal, Shopify, Square, Squarespace, WordPress, Wix),
**Automation** (Zapier, Make, n8n, IFTTT) and **Monitoring** (Datadog, Sentry, PagerDuty, Grafana, New Relic,
Splunk, Opsgenie, Statuspage, Google Analytics, Mixpanel, Hotjar). Infrastructure (AWS, Kubernetes, Postgres, ...)
stays in [Technology icons](technology-icons.md). Each group is named in one short word so the name fits one line of a
tile (Work Tracker 1979, owner, 2026-12-19); the longer words they were once named by ("work management", "docs
knowledge", "chat meetings", "crm support", "payments commerce") are still searched, and the group ids never change, so
saved recents and links keep working.

**One mark per product.** GitHub and GitLab were Technology marks drawn with a generic glyph. The Brands mark now
stands for them (`TECH_SUPERSEDED_BY_BRAND` in `brand-icon-ids.ts`): a document holding `github` or `gitlab` still
draws it, but the Tech side, every Search and the MCP and CLI icon search offer only `brand-github` and
`brand-gitlab`, so nobody is shown two GitHubs.

**Adding a mark** is its slug in the manifest (then `vendor:simple-icons`), its entry in the catalogue and its id in
`BRAND_ICON_IDS` (`brand-icon-ids.ts`, the first-load id set); `brand-icon-catalog.test.ts` pins the three together.

## The element: the same icon element as a Technology mark

A Brands mark is the **same `shape: 'icon'` element** a Technology mark is: `iconId` holds `brand-jira`, no new
element type, no schema migration. `isTechIconId` answers true for a Brands id too (from the two first-load id
sets), so every path that treats a Technology mark specially treats a Brands mark the same: it renders through
`TechIconGlyph` at its fixed size preset (32 / 48 / 64 / 96 px, the Icon size control), stays standalone (never
folds into a shape), keeps its brand colours (no stroke swatch), drops unlocked with its name as the caption, its
connectors attach to the mark, and the exports (PNG, SVG, PDF) and the Workers' headless renders draw it through
`techIconArtMarkup` from `@liveworkspace/icons/resolve`, exactly as the canvas does.

**The tile.** Each mark is drawn on a rounded tile in its brand colour, the Technology tile's shape, so the two
catalogues read as one set. The mark fills 13 of the tile's 24 units, centred (every vendored mark's ink sits within
half a unit of the centre, which a test checks), in the ink that keeps it at 3:1 or more against its tile: white,
or near-black (`#18181b`) on a light brand colour (luminance over 0.30: Mailchimp, Sketch, Google Slides, Intercom,
New Relic and the like).

**Legible in dark mode.** The tile carries the brand colour on any canvas, so the mark always sits on its own
colour, never on the canvas. A tile too close to a canvas colour to show its edge gets a hairline ring at 30%: a light
one on a near-black tile (Notion, GitHub, Netlify, Squarespace, Miro: luminance under 0.03), a dark one on a
near-white tile (luminance over 0.70). The ring is part of the mark's markup, so the canvas and every export draw
the same art.

## Loading: a chunk of its own

The marks' paths (about 70 kB) are **not** in any editor's first-load JavaScript, nor in the core icon chunk the
editor fetches on mount. `@liveworkspace/icons/brand-icon-catalog` is dynamic-imported by
`ensureBrandIcons()` (`../packages/workbench/src/lib/icon-registry.ts`) only when something needs it:

- the Icons category shows its **Brands side**, or its one search has a query (`IconsCategoryTab`, through
  `useBrandIcons(true)`);
- a **Search** opens (the Add to canvas search panel) or a query is typed in the toolbar's Search;
- a **document holds a mark** (`TechIconArt` fetches it the first time one draws; until then a known Brands id
  draws the muted skeleton tile, never a blank);
- an **export, a preview or a picture of a page** is made: `ensureIconCatalogs()` awaits the core catalogues and
  the Brands chunk, since it may draw a mark nothing has shown yet. The editor's eager load on mount is
  `ensureCoreIconCatalogs()`, which leaves the Brands chunk out.

A surface that only lists the category (the palette's strip groups) subscribes with `useBrandIcons(false)`: it
re-renders when the marks land and never fetches them itself.

## Search

The Icons category's one search, the toolbar's Search, the Add to canvas search and the MCP and CLI icon search
(`searchIcons` in `../packages/icons/src/search.ts`, set `brand`) find a mark by its name in any case ("JIRA" finds
Jira), by an alias ("g suite", "ms teams", "office 365", "sfdc"), by what it is for ("crm", "kanban") and by its
group's name ("chat") or the longer name it once had ("meetings"). The MCP's `search_icons` names the Brands set in its description, so an agent
drawing a tool landscape finds `brand-slack` as it finds `aws-lambda`.

The Search panel ranks a mark whose name or alias is spelled whole above one whose keywords merely hold the words
scattered: "ms teams" lists Microsoft Teams (its alias) before Basecamp (whose "teams" holds an "ms").

## Upkeep

Brands redraw their marks (Atlassian in 2025, Microsoft 365). Refreshing is deliberate, never a batched Dependabot
bump (`simple-icons` is on Dependabot's ignore list): bump `simple-icons` in `../packages/icons`, run
`vendor:simple-icons --adopt-installed`, and the catalogue test fails on any mark the new version dropped or
relicensed. Such a mark becomes a drawn stand-in rather than leaving the catalogue, because designs hold its id
and an id no catalogue resolves would draw the placeholder.
