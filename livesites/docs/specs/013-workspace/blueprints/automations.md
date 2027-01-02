# Automations blueprint

Derived from [Automations](../automations.md) and the platform's
[Automations](../../../../../liveworkspace/docs/specs/018-automations/automations.md). The engine is the platform's
(`@liveworkspace/automations`, [item-engine.md](../../../../../liveworkspace/docs/specs/018-automations/blueprints/item-engine.md));
so is almost all of the wiring ("Wiring an app" there). This blueprint is livesites's share: its kinds, its kit,
its call sites and its tests. livediagram's ([its blueprint](../../../../../livediagram/docs/specs/013-workspace/blueprints/automations.md))
is the same shape; where this one is silent, livediagram's holds. The MCP tools and the CLI verb are later
stages.

## Naming

| Word          | Means here                                                                                   |
| ------------- | -------------------------------------------------------------------------------------------- |
| **design**    | the item rules belong to (`itemWord: 'design'`); emails say "design" too                     |
| **engine**    | the room's one `ItemEngine` (`room.automations`, `env.AUTOMATIONS` inside the room)          |
| **kit**       | what the room hands the engine (`siteKit(room)`)                                             |
| **put away**  | archived or in the Trash, as the index last said (`room.standing.putAway`)                   |
| **collab**    | the comment and action triggers' watch over each tab's threads (`room.collab`, `env.COLLAB`) |
| **main**      | a main component of the site's library (docs/specs/009-elements/components.md)               |
| **call site** | a place a write queues the event its rules hear                                              |

## Files

```
packages/design/src/automations/            @livesites/design/automations (pure)
  kinds.ts                                    KINDS, AUTOMATIONS_TELEMETRY_CATEGORY
  triggers.ts                                 Agent Made Changes
  website.ts                                  the website's own triggers, steps, conditions, values and references
  site-rules.ts                               the rules the shortcuts write, and how each finds its own again
packages/design/src/site/section-shown.ts     a section shown or hidden on every device; its name in a list
packages/design/src/site-envelope.ts        `design.automations` in the file; copySiteEnvelope answers `tabIds`
packages/api-schema/src/automations.ts        the wire types, filled in with the item engine's rule and run
packages/api-schema/src/telemetry-schema.ts   the `Ran` action

apps/api/src/site-room/
  site-schema.ts                            steps 10 to 20
  site-room.ts                              `standing`, `automations`, `collab`; the alarm; the doors' RPC methods
  site-room-content.ts                      restoreAutomations on wake; the purge
  site-room-doors.ts                        a grant's standing; `joined`, `accessRequested`; a copy's `withRules`
  site-outbox.ts                            the collab diff's call
  site-snapshots.ts                         `kept`, the silent revert, Snapshot Taken
  site-file.ts, site-content.ts           rules in the file and in a copy
  automations/
    site-automations.ts                     the engine, the collab watch, the standing, the doors, wake, alarm, purge
    site-kit.ts                             siteKit
    kit-outline.ts                            siteItemOutline, siteItemUrl, designTabUrl
    kit-snapshots.ts                          kitSnapshots
    kit-text.ts                               siteText
    kit-mail.ts                               kitMail
    site-publish-kit.ts                       what the website's own kinds do when a rule runs
    site-sources.ts                           what the site asks the index to tell it of, and being told
    cross-app-door.ts                         Publish a Site, from another app's rule
    test-automation-world.ts                  tests only: one site's real room on node:sqlite
apps/api/src/routes/
  automation-routes.ts                        /api/sites/:id/automations[/…]
  automation-hook-route.ts                    POST /api/hooks/automations/:siteId/:ruleId
  email-optout-route.ts                       POST /api/email-optout/:siteId/:token
apps/api/src/email/email-shell.ts             the email shell, automationEmailLook
apps/api/src/openapi/manifest.ts              the platform's operations under `sites`
apps/api/test/workerd-automations/            the room on workerd: worker.ts, wrangler.toml, automations.workerd.test.ts
```

## Kinds

`KINDS = defineItemKinds({ itemWord: 'design', collab: true, tabTemplates: false, triggers, unavailableSteps })`, its own package entry so nothing that only reads a site pulls the engine in. livesites has
its own two steps ("The website's own kinds" below), and the engine's `add_tab` is not offered: `unavailableSteps` holds it (`ADD_TAB_UNAVAILABLE`,
`packages/design/src/automations/kinds.ts`) so a rule saved before loads, shows the step as Not Available, skips it
when it runs and is refused when it is saved again (automations.md "Steps of its own").

| Kind            | Fields | Hears                                                                 | Event `data` |
| --------------- | ------ | --------------------------------------------------------------------- | ------------ |
| `agent_changed` | `tab?` | a changeset write by a token, or a token's write to a main (`tabbed`) | none         |

The website's own kinds, values and references are below. No `component_changed`: a site's components live in `site.components` and
change with its tab, so the fork's Component Changed (which hears the library's mains) would never fire for a site
(automations.md "Triggers of its own").

- **Agent Made Changes** is the platform's `agentChangedTrigger` (shared with livediagram and livedocuments). A
  token's write to a main carries no tab, so only a rule with no tab pick hears it.
- No Add a Tab from a Template: the editor's kit hands in no `tabTemplates`, and the room's kit no `addTab`.

## The website's own kinds

`website.ts`, pure; `KINDS` is given them with `dateEnds: true` (its On a Date may have an end, as Show or Hide a
Section has an opposite), `approvals: true` and `ownRefs: WEBSITE_REFS` (`section`, `source`: the kit's `owns` reads
both from the saved site, so the Rules list says when one is gone).

| Kind                                     | Fields                                                                           | Starts, does or asks                                                            |
| ---------------------------------------- | -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| `site_published`                         | none                                                                             | `runPublish` once live (`fromRules`: a rule's publish too)                      |
| `publish_failed`                         | none                                                                             | `runPublish` stopped after it began (`failedOnceBegun`)                         |
| `connected_changed`                      | `source?`, `name?`                                                               | settles 5 minutes after the last `source_edited`                                |
| `changes_waiting`                        | `days`, `at`                                                                     | a time trigger counted from `waiting_since`; its event id is that moment        |
| `publish_site`                           | none                                                                             | `publishByRule`; `writes: false`, so no writer's window is held while it builds |
| `show_section`                           | `section`, `show`, `name?`, `except?`                                            | `setSectionShown` on the one tab's site; at a date's end, the opposite          |
| `show_notice`, `change_part`, `put_back` | [timed-changes.md](../../040-publishing/blueprints/timed-changes.md) "The steps" | laid over the published copy, never the draft                                   |
| `site_unpublished`                       | `not?`                                                                           | `#waiting`: `siteParts` and `sourceParts` against the live build                |
| `site_problems`                          | `not?`                                                                           | `#problems`: `siteProblems`, the checks alone (nothing uploaded)                |

- **`except`** keeps the devices a section is off on by itself. The model can't: hidden on Desktop, a phone's own
  "off" is redundant and dropped, so showing it again would show it there.
- **One read a run.** `RuleSite` (`publish/rule-publish.ts`) is made for the run and gone with it: the index's answer
  on the author, the saved site and each source are read at most once, so what a condition compared is what the
  publish sends. A value or condition no rule names reads nothing. Every source it reads passes the source check first
  (050-connected-content/blueprints/reads-and-publish.md "Publishing"), so no value, condition or test reads one the
  publish would refuse.
- **Free runs.** `kit.before` answers `free` for a rule whose only steps are Publish Site when `publishIdle` finds
  nothing new, before the owner's run is spent. It answers `later` for one due within 10 minutes of the last publish
  from connected content (`CONNECTED_PUBLISH_EVERY_MS`), and the settle is put off, not lost.
- **The chain.** A publish's events carry the rule's chain. A content save that lands while a rule from another app
  writes the site keeps that chain for 2 minutes in the index (`noteSiteChain`), so a page a site's rule wrote into
  something the site shows can't set it publishing again.

### What the index tells it

[site-sources.md](../../../../../liveworkspace/docs/specs/004-index/site-sources.md). `site-sources.ts` pushes the
whole set of (item, author) pairs when it differs from the last the index took, on the room's alarm, after a rule or
the content changed; none while no rule hears `connected_changed`, `changes_waiting` or names `site_unpublished`. The
index's word (`/shown-changed`) queues `source_edited`.

## Schema

Appended to `site-schema.ts` `STEPS` after step 9 (the tab folder colour, which shipped first), never edited once shipped: steps 10 to 18 are
`itemAutomationSchemaSteps({ links: 'site_tabs' })`, one entry each (the item step a function, so the migrate loop
runs a function step with the transaction's `exec`); step 19 is `COLLAB_SEEN_SCHEMA_STEP`; step 20 is
`automationSchemaStep('wake')`: `automation_wake`, the engine's failed wakes in a row and the next try's hold-off. `SITE_SCHEMA_VERSION` is 20. The snapshot store keeps making its own tables on first use (`@liveworkspace/snapshots`).

## The engine in the room

As livediagram's, through the platform's holders (`ItemEngine`, `CollabWatch`, `ItemStandingKeeper`, `watchRules`):

- **Made** in the constructor (`site-automations.ts` `newSiteAutomations`): `sql` the object's SQLite, `ready`
  `room.schemaReady`, `arm` `room.armAlarm()`, `kit` `siteKit(room)`, `putAway` `room.standing.putAway`.
  `env.AUTOMATIONS` and `env.COLLAB` are the same objects, for the content modules' call sites. The standing is read
  in the constructor's `blockConcurrencyWhile`, under the storage key `siteStanding`.
- **Restored** on wake once the schema stands (`restoreContentState` → `restoreAutomations`).
- **The alarm.** `armAlarm`'s due list gains `room.automations.schedule.wakeAt` and `room.collab.at`; `alarm` runs
  `room.collab.baseline(now)` before the outbox's drain and `runSiteAutomations` after the upkeep.
- **Put away.** The index's standing push (`routes/internal-items.ts` `standing`) reaches `room.takeStanding`, and
  `route` hands every grant to `takeGrantStanding`.
  Back, the room owes the index every tab's Inbox rows again ([archive.md](../../../../../liveworkspace/docs/specs/004-index/blueprints/archive.md) "What comes back").
- **Purged.** After `deleteAll`: `forgetAutomations` (standing, engine, settlers, collab).

## The kit

| Binding     | Bound to                                                                                                            |
| ----------- | ------------------------------------------------------------------------------------------------------------------- |
| `outline`   | `readSiteItemOutline`: name, `${APP_BASE_URL}/site/<id>`, owner, tabs, last save; people through `readParticipants` |
| `tabUrl`    | the site's link with the editor's tab pin, `#t=<tabId>`                                                             |
| `snapshots` | the platform's `kitSnapshots` over `@liveworkspace/snapshots` and the site's snapshot door                          |
| `text`      | the `pages` view (`renderView`): each page (frame) with its elements and their text; header, note, layouts dropped  |
| `mail`      | the platform's `kitMail` over `automationEmailLook`                                                                 |
| `sends`     | `kitSends(indexAppClient(env))`                                                                                     |
| `ai`        | `aiClient(env)` and `env.AI_GATEWAY`                                                                                |
| `run`       | `site-publish-kit.ts`: Publish Site, Show or Hide a Section                                                         |
| `before`    | which runs are free, and which wait ("The website's own kinds")                                                     |
| `since`     | `waiting_since` in `publish_meta`, for Changes Waiting                                                              |
| `values`    | `site.address`, `site.changes`, `site.problems` and the two conditions' counts, only those the rule names           |
| `owns`      | `savedSiteRefs`: the sections, and the sources its written pages show                                               |
| `telemetry` | `reportServerEvents(env, events)`                                                                                   |

- **`text`** reads one tab, or every tab under `# <name>` a tab at a time, stopped once `AI_SUMMARISE_TEXT_MAX`
  characters are held. An instance reads as the view lists it without its main's library (no library read per tab).

## Routes

As livediagram's, the bodies the platform's (`itemAutomationPath`, `itemCallerOf`, `serveItemAutomations`,
`serveItemHook`, `serveItemOptOut`): `handleAutomationRoutes` first in `handleSiteSubresources`, refusing any path
the engine does not serve before it reads the site; `editor` is `!ctx.workbench && gateEdit(ctx, id)` with no tab;
`signedIn` `ctx.verifiedUserId !== null && !ctx.workbench`; `reader` `grantOn(ctx, id) !== null`. `index.ts` answers
`segments[1] === 'hooks'` and `'email-optout'` before identity. `ROUTE_MANIFEST` spreads
`itemAutomationOperations({ collection: 'sites', itemWord: 'design' })`, its `auth` words mapped to this api's
(`clerk` → `account`, `guest-or-clerk` → `guest-or-account`); the generator roots the fifteen bodies; the manifest
test adds the two segments.

## Event call sites

Each through `queueEvent(env, event)` (one Set lookup unless a rule that is on hears the kind), in the same
synchronous stretch as its write.

| Trigger            | Where                                                                               | Carries                                        |
| ------------------ | ----------------------------------------------------------------------------------- | ---------------------------------------------- |
| Tab Added          | SQL trigger; who from `asTabWriter` in `tab-put-route.ts` and `changesets/write.ts` | `by`, `role`, `data['tab.name']`               |
| Tab Removed        | SQL trigger; who from `asTabWriter` round the tab delete                            | `by`, `role` (`agent` for a token)             |
| Edited, Then Quiet | SQL trigger                                                                         |                                                |
| Snapshot Taken     | `serveSiteSnapshots`, after a person's take answers 201                             | `by`, `role: 'editor'`                         |
| Someone Joined     | `site-room-doors.ts` `joined`                                                       | `by`, `role` from the link's level             |
| Access Requested   | `accessRequested` (the index's notice, by RPC)                                      | `by` the requester                             |
| The comment and    | `CollabWatch.note`, from `drainOutbox`'s `collab` read: the only source, since an   | the comment's text and author; a resolve or an |
| action triggers    | action's change rides a tab save                                                    | action names nobody (the drain keeps no saver) |
| Agent Made Changes | `writeChangeset` with a token (`queueAgentChanged`), and a token's write to a main  | `tab` (a changeset's), `by` the token's name,  |
|                    | (no tab)                                                                            | `role: 'agent'`                                |

- A person's revert is silent (`silently`), as a rule's: its library rewrite and its tab writes queue nothing. The
  snapshots door's `kept` is `keptSnapshots(env)`.
- A token's write to a main is keyed `component:<id>:<updatedAt>`, one per stored write.

## Files and copies

As livediagram's: the file export passes `automations: hostRulesForFile(env)`; `readSiteFile` (not `keepIds`)
hands `copy.automations = { rules, tabs }`; `exportCopy` sets `withRules` unless the copy is made through a share
link or a Community post's link; the copy's import appends `landedRuleStatements` (every rule off; tabs remapped;
snapshots and connections left to pick). A revert reads no rules.

## AI and telemetry

`[ai] binding = "AI"` in `wrangler.toml` and `[env.staging.ai]`; `Env.AI`, `Env.AI_GATEWAY`. `TELEMETRY_ACTIONS`
gains `Ran`; the engine's types go out under the shared `Document` category (`Document·Ran`), one batch a wake: the
dashboard's categories are every product's, and livesites's item events already report there.

## Share roles

Held by `routes/automation-routes.test.ts`, through the real gates: an Editor of the whole site, signed in, does
everything; an Editor through a one-tab link, a Participant, a Viewer and a guest on an Editor link get 403
`automations_need_editor` and change nothing; a read-only token reads and is refused every write (403
`read_only_token`, the Worker's); a token cannot make a secret or save a rule holding Revert to Snapshot (403
`automation_needs_a_person`); the summary answers any reader with no address, connection or AI ask.

## Cost

As livediagram's (its blueprint "Cost" and item-engine.md "Cost"): with no rule on, a tab save pays the triggers'
probe of an empty table, every call site one Set lookup, the drain five Set lookups, `armAlarm` two field reads. A
token's write to a main adds one Set lookup (Agent Made Changes) and reads nothing more; only when a rule hears it
does it read the writer's name. Bounds: the engine's, 200 people an outline, 10 tabs
a baseline pass.

## Tests

| File                                            | Holds                                                                                                 |
| ----------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `packages/design/src/automations/kinds.test.ts` | the kinds, their words and refusals; no kind undescribed; no Component Changed; Add a Tab unavailable |
| `packages/design/src/site-envelope.test.ts`     | rules in the file; `tabIds`                                                                           |
| `apps/api/src/routes/automation-routes.test.ts` | the share roles                                                                                       |
| `apps/api/src/routes/automation-doors.test.ts`  | the two public doors through the Worker                                                               |
| `…/automations/automation-events.test.ts`       | every call site; a token's write to a main; nothing queued with no rule                               |
| `…/automations/automation-runs.test.ts`         | Scheduled, revert, a saved Add a Tab loaded, skipped and refused, email, Summarise, a hook            |
| `…/automations/rules-file.test.ts`              | the file, an import, Make a Copy                                                                      |
| `…/automations/kit.test.ts`                     | the outline, the text, no `owns`, no `addTab`, email to a person                                      |
| `…/automations/site-templates.test.ts`          | every template from its answers to what it did, in the real room; who may turn one on                 |
| `apps/api/test/workerd-automations/`            | the real room on workerd                                                                              |

The workerd test runs the real `SiteRoom` through the platform's harness
(`@liveworkspace/automations/testing/workerd`): the schema applies, a save with no rule queues nothing, a Scheduled
rule runs, Take Snapshot and Revert to Snapshot by rule, and an
Incoming Webhook call with a good and a bad signature.

## Editor

The platform's screen mounted in the editor, as livediagram's is (its blueprint "Editor", which holds where this one
is silent), item by item of
[ui.md](../../../../../liveworkspace/docs/specs/018-automations/blueprints/ui.md) "Mounting the screen in an editor"
and [item-ui.md](../../../../../liveworkspace/docs/specs/018-automations/blueprints/item-ui.md) "Mounting Automations
in an item editor".

### Files

```
packages/design/src/automations/templates.ts   SITE_TEMPLATES, TEMPLATE_CATEGORIES
packages/api-schema/src/telemetry-schema.ts    the `Tested` action
packages/api-schema/src/page-views.ts          `email-optout` among LIVE_ROUTE_SEGMENTS
apps/live/components/automations/
  site-plumbing.ts           SITE_AUTOMATIONS_CLIENT, SITE_AUTOMATIONS_PLUMBING, trackSiteAutomations
  site-item.ts               SiteItemContext, useSiteItem, useSiteItemView, peopleOf
  use-site-automations.ts    useSiteAutomations: the scope, the gate, signedIn, the ItemView
  SiteAutomationsHost.tsx    AutomationsHost with the plumbing, the lazy screen and gate; provides the ItemView
  SiteAutomationsScreen.tsx  lazy: AutomationsKitProvider + AutomationsDialog over the kit
  SiteAutomationsGate.tsx    lazy: AutomationsSyncGate with the workbench's SyncGateDialog over SyncSitePrompt
  site-kit.tsx               SITE_AUTOMATIONS_KIT (defineItemAutomationsKit), the describe examples
  site-guided.tsx            SITE_GUIDED: what makes the gallery suggest, "Templates" below
  site-picture-kinds.ts      sitePicture: a rule as a row of icons, in the site's words
  site-scenes.tsx            the own triggers' and steps' vignettes
  site-refs.ts               the open site's sections and sources, held while neither changes
  website-panels.tsx         the panels of Connected Content Changed, Changes Waiting, Show or Hide a Section
apps/live/components/shortcuts/   "Shortcuts" below
apps/live/components/offers/      "Offers" below
apps/live/components/dialogs/SyncSitePrompt.tsx  `title` and `signInHref` (Sign In in place of Sync Site)
apps/live/components/dialogs/ShareOfflineGate.tsx  the workbench's SyncGateDialog over SyncSitePrompt
apps/live/components/chrome/ChromeControls.tsx     the Tools row (useAutomationsToolsItem), after Search
apps/live/app/site/[id]/EditorView.tsx           useSiteAutomations, the host round the view
apps/live/app/globals.css                          the package's `@source`, automation-scenes.css
apps/live/app/email-optout/                        page.tsx and EmailOptOutView.tsx: EmailOptOutPage of automations-ui
apps/live/lib/help-articles.ts                     `automations`: `tools/automations`
liveworkspace/apps/site/app/telemetry/livesites/  the Automations charts, sentences and template values
```

The gate's dialog is the workbench's (`@liveworkspace/workbench/components/dialogs/SyncGateDialog`), as livediagram's
and livedocuments' are: the header, the app's Sync prompt handed in as `Prompt`, and Cancel held while the sync runs.
Share's offline gate draws the same one.

### The plumbing

`createItemAutomationsClient` over `lib/api/core` (`${API_BASE}/sites/<id>/automations`, `apiHeaders(ownerId,
{ share, body })`), then `defineItemPlumbing({ itemWord: 'design', examples, client, track })`, examples "Publish
every Friday, republish when an article changes, or tell Slack when someone comments." `track` is livediagram's table,
event for event, through this editor's `track`, under the shared `Document` category.

### The item

As livediagram's: `useSiteItemView` memoised on the tabs' ids and names and the people's (the account, then the
design team's joined members from `commentMentions.candidates`), so an edit that gives `tabs` a new identity answers
the same view; `name` falls back to "Untitled site".

### The kit

| Input          | Bound to                                                                                  |
| -------------- | ----------------------------------------------------------------------------------------- |
| `kinds`, `app` | `KINDS`; `livesites`                                                                      |
| `snapshots`    | `snapshotsApi({ apiFetch, apiHeaders: apiHeaders('', …), itemUrl }).list()`'s `snapshots` |
| `tabTemplates` | none: a site has one tab, so no rule adds one (`KINDS.tabTemplates` is false)             |
| `own.triggers` | `agent_changed`: picture and `TabTriggerPanel`; the website's four                        |
| `own.actions`  | Publish Site (a note: what goes, as whom, never a first publish); Show or Hide a Section  |
| `useOwned`     | `useSiteRefs`, so a rule naming a section or source now gone says so before the api does  |
| `templates`    | `SITE_TEMPLATES`, `TEMPLATE_CATEGORIES`; `guided`: `SITE_GUIDED`                          |
| `describe`     | four of the templates in a person's words, each naming its `template`                     |
| `helpButton`   | `HelpArticleLink article="automations" variant="button" label="How Rules Work"`           |
| the rest       | as livediagram's: `indexClient`, `useAuthHrefs().signInHref`, `WEBHOOK_SIGNATURE_HEADER`  |

- Pictures from `scene-parts` and the item scene bits (`PANEL`, `Fire`, `Cursor`, `SparklesGlyph`), fixed sizes,
  transitions on transform and opacity alone through `at`, resting before and playing on hover or focus, still under
  reduced motion. Agent Made Changes: the agent's cursor dragging a block into a frame, a sparkle where it lands.

### Templates

`SITE_TEMPLATES` (`packages/design/src/automations/templates.ts`) is the spec's table in its order, each an `ItemTemplate`
building a fresh body in the person's time zone, with the `words` it is searched by, its `questions` and its `needs`. An
id is its telemetry type, so each stays short. Dates start at the next Christmas, the next June or tomorrow
(`nextDayOfYear`, `addDays`).

| Category                | Ids                                                                                                                                            |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `publishing` Publishing | `publish-friday`, `publish-approved`, `tell-me-live`, `changes-waiting`, `publish-tell`, `publish-webhook`                                     |
| `enquiries` Enquiries   | `enquiry-email`, `enquiry-card`, `enquiry-slack`, `enquiry-person`, `enquiry-follow`                                                           |
| `dates` Dates           | `holidays`, `sale`, `event-finished`, `summer-hours`                                                                                           |
| `fresh` Fresh Content   | `republish-content`, `update-from-plan`, `share-news`, `month-record`, `still-current`                                                         |
| `watching` Watching     | `problem-found`, `publish-failed`, `weekly-summary`, `snapshot-friday`, `snapshot-quiet`, `reset-practice`                                     |
| `teamwork` Teamwork     | `feedback-slack`, `feedback-done`, `thread-sorted`, `jobs-plan`, `job-done`, `welcome-editors`, `access-slack`, `agent-edits`, `version-notes` |

- **Which come first** (`suggest.ts`): `FIRST_FOR`, three a kind of site; `suggestedFor(kind, { on, form, offered })`
  gives the place of one that is on to the next in its group. The kind is `siteKindOf(settings.template)`, a table of two
  words a template in `@livesites/templates/site/kinds` (held to the templates by `site-kinds.test.ts`), as the templates
  themselves are far too heavy to load for it.
- **The gallery's own half** (`components/automations/site-guided.tsx`, `SITE_GUIDED`): the suggestion, the groups' icons,
  the search's words, the needs `form` and `connected` (each goes to the add bar's flyout, `requestBarFlyout`), and the
  questions only a site asks: `part` (the page to press, `PickWindow`), `answer_plan`, `source`. `useGuess` starts Event
  Finished on the button that books (`bookingButton`) and Update From a Plan on the one plan shown.
- **The picture** (`site-picture-kinds.ts`): `sitePicture(body)`, the site's kinds in a word or two each over the
  platform's `rulePicture`. The gallery, the offers and the dashboard draw the same one.
- **The three with dates** open in the timed changes' window: `timed/open-with-dates.ts`, from the gallery's `open` and
  from the offers.
- **Not a site's**: `NOT_A_SITES` (`tab_added`, `tab_removed`, `site_publish`), the registry's `hidden`.

### Offers

`apps/live/components/offers/` (automations.md "Offered where it helps"), each place one line over `lazy.ts`.

| File                  | Holds                                                                                                        |
| --------------------- | ------------------------------------------------------------------------------------------------------------ |
| `lazy.ts`             | the four doors, a chunk each; nothing else (`offers-lazy.test.ts`)                                           |
| `use-offers.ts`       | the site's rules (the list the shortcuts share), which templates are on (`templatesOn`), what may be offered |
| `OfferRows.tsx`       | a template a row: icon, name, sentence                                                                       |
| `PublishOffers.tsx`   | the Publish panel's, only while `allQuiet`; the holidays first from October (`holidaysAhead`)                |
| `PlaceOffers.tsx`     | under Where Answers Go, and in Connect Content                                                               |
| `DashboardOffers.tsx` | the card, and `nextRuleWords` once all are on                                                                |

`useOffers` is null without `AutomationsAccess`, and while the rules are loading or refused. It asks for nothing of its
own: the list is the one read the shortcuts make, and a form's state is what the Publish panel has read already
(`useKnownForms`). One opened from a place is the template's window alone (`{ view: 'templates', start, alone: true }`).

### The door

As livediagram's, with `badges` `Sign In`, `Sync Site`, and the gate's `item` "Design".

| Who                                          | Row                      | Opens               |
| -------------------------------------------- | ------------------------ | ------------------- |
| An Editor of the whole site, signed in       | Automations…             | the screen          |
| A guest Editor                               | Automations… `Sign In`   | the gate, Sign In   |
| An Editor on a site kept Offline             | Automations… `Sync Site` | the gate, Sync Site |
| An Editor through a one-tab link             | none                     |                     |
| A Participant, a Viewer, an embed, workbench | none                     |                     |

### Shortcuts

`apps/live/components/shortcuts/` (automations.md "Shortcuts"), over the one list the screen shares
(`useAutomations`) and the ordinary routes. `useShortcutRules` is null without `AutomationsAccess`, so none draws for
anyone but a signed-in Editor of the whole site.

| File                                      | Holds                                                                                                                           |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `use-shortcut-rules.ts`                   | the rules, `set` (a new rule or the one it made, on afterwards), `turn`, `takeOver`, `remove`; the last run when it did nothing |
| `shortcut-words.ts`                       | every sentence and `shortcutState`: access, paused, off, stopped, spent, skipped, on, in that order. Pure                       |
| `RuleState.tsx`, `ShortcutCard.tsx`       | the card every place draws: icon, words, one thing to press, Open Rule; the switch                                              |
| `PublishRules.tsx`, `PublishTimeForm.tsx` | the foot's lines, the arrow and its menu; Publish Later and Publish on a Schedule                                               |
| `publish-rules.ts`                        | which rules the foot speaks for; a day that has gone is set again, not added to                                                 |
| `RepublishSwitch.tsx`, `republish.ts`     | the switch in From and in Connect Content; what Connect does with it (`republishPlan`)                                          |
| `StoppedPublishes.tsx`                    | the stops the foot's own lines don't say: one line, or a fold of several                                                        |
| `SectionDates.tsx`                        | Show Between Dates: the window, its bar, the card                                                                               |
| `section-tags.ts`                         | "Shows 14 January" on the canvas's faded tag; first load, plain data, no engine                                                 |
| `rule-edit.ts`                            | a changed rule keeps a name the person gave it, and its Let This Rule's Changes setting                                         |
| `lazy.ts`, `publish-form-panel.ts`        | the chunks' doors (`shortcuts-lazy.test.ts` holds them)                                                                         |

- **`shortcutState`'s `lapsed`** comes first for a rule that is not on: an On a Date with no moment to come
  (`nextMoment` null; for a section's dates, also a start gone by with the section still hidden). `takeOver` and
  `turn(on)` refuse such a rule too (`TIME_PASSED`), as the time can pass between the draw and the press.
- **`publishRulesOf`** prefers a rule with no stop, so a coming Publish Later is never hidden by one that stopped.
  `otherStops` is every stop the two lines don't say, less those answered (rule gone, off, or an On a Date saved since
  the stop with a day to come).
- **`useRulesKeepUp`** (mounted by `PublishHost`) reads the list again on the room's `publish-changed` with `rules`,
  once it has been read at all.
- **Which breakpoints.** The dates' switch shows for a whole section only, at every breakpoint; hiding is on all.
- **Setting a day still to come** hides the section in the same press, one undo step of its own; the rule is written
  first, so a refused save changes nothing.
- **Connect Content** writes the section first, then the rule. A rule about the source the section showed before moves
  with it once nothing else on the site shows that source.
- **On a phone** the Publish forms open in the foot of the sheet, the dates in a sheet over the section's
  (`SitePanel opensDialogs`), and Publish with its arrow takes a row of its own.

### Unsubscribing

`app/email-optout/page.tsx` draws `EmailOptOutPage` with `app` `livesites`, `item` `design`, `param` `d`, and
`send` `sendEmailOptOut(API_BASE, …)`. `email-optout` joins `LIVE_ROUTE_SEGMENTS`.

### Performance

- **First load.** `EditorView` and `ChromeControls` reach the host, the plumbing, `site-item.ts` and the hook, and
  of the package only the door's entry, `automations-gate`, `use-automations-gate`, `automations-tools-item` and
  `item/plumbing` (`site-automations-lazy.test.ts`). Of the shortcuts, `lazy.ts` and `section-tags.ts` alone. The screen, the kit, the pictures and the templates
  load with the screen's chunk; the gate with its own.
- **Renders.** The `ItemView` and the scope keep their identity through an edit (`site-item.test.tsx`,
  `site-automations-roles.test.tsx`).

### Editor tests

| File                                                       | Holds                                                                                                               |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `packages/design/src/automations/templates.test.ts`        | the thirty-five; every trigger and step used; each reads once answered                                              |
| `packages/design/src/automations/suggest.test.ts`          | which come first, for each kind of site                                                                             |
| `components/automations/site-guided.test.tsx`              | every template opened over the site's kit, each question asked; what is missing; the examples build their templates |
| `components/offers/offers.test.tsx`, `offers-lazy.test.ts` | each place, when and to whom; what the first load reaches                                                           |
| `components/automations/site-automations-lazy.test.ts`     | the editor's first load reaches the door and `…/item/plumbing` alone                                                |
| `components/automations/site-item.test.tsx`                | the view, its people, its identity through an edit                                                                  |
| `components/automations/site-plumbing.test.ts`             | every event's call; the routes' address                                                                             |
| `components/automations/site-automations-roles.test.tsx`   | the row by share role, each gate's dialog, the scope's identity                                                     |
| `components/automations/site-scenes.test.tsx`              | each own trigger's picture; the kit builds; the describe examples                                                   |
| `lib/telemetry-coverage.test.ts`                           | the new pairs in the manifest                                                                                       |

## Agents

The shared rule tools ([item-engine.md "Agents"](../../../../../liveworkspace/docs/specs/018-automations/blueprints/item-engine.md#agents))
bound in this product's agent-verbs package:

| File                                         | Holds                                                                                                                                                                                                                                                                             |
| -------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/agent-verbs/src/rules/index.ts`    | `RULE_PRODUCT` (`AGENT_PRODUCT`, `KINDS` from `@livesites/design/automations`, `TEMPLATES`'s kinds and titles, and `SITE_TEMPLATES` as `starters`, which gives `list_rules` its `templates`, `change_rules` its `start` and the CLI `rule templates` and `rule start`), `ruleRun` |
| `packages/agent-verbs/src/mcp/rule-tools.ts` | `mcpListRules`, `mcpChangeRules` (`createRuleTools`), in `MCP_TOOL_VERBS`                                                                                                                                                                                                         |
| `packages/agent-verbs/src/rules/index.ts`    | also `ruleVerbs`, the `rule` verbs (`createRuleVerbs` over its addressing), in `VERBS`; `guide rules`                                                                                                                                                                             |

`apps/mcp/src/rule-tools.ts` registers the two tools; `apps/cli` maps them to `rule ls` and `rule set` in its tool
names and names `rule` on the top help's last line. Tests: `packages/agent-verbs/src/verbs/rule.test.ts` (catalogue, format, listing, a
change round trip over the routes, the refusals, 100 rules within a CPU budget) and `apps/mcp/src/rule-tools.test.ts`.
