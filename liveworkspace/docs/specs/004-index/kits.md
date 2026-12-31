# Project kits

A **kit** starts a project across the apps in one go: a plan, a kick-off deck, a diagram and a Space, say, each made
from one of its app's templates, filed together in a new folder and joined by [connected tabs](connected-tabs.md), so
from any one of them a person reaches the others. Templates are per app; a kit is the suite's own starter, the way
Notion's and ClickUp's project templates make linked pages, boards and docs at once (Work Tracker #941).

A kit is ready-made: people pick one from the catalogue, never save their own (saving your own team template was
cancelled).

## Names

- A **kit**: an entry of the catalogue (`KITS`, `packages/index-client` `kits.ts`), with a title, a line saying what
  it is for, and its **parts**.
- A **part**: one item the kit makes: its app, the app's template it starts from, its name ("Plan",
  "Kick-off Deck") and a line saying what it is for ("Every task of the build, by stage."). Each part has a **slot**,
  its key within the kit (`plan`, `deck`), so a retry knows which parts are made.
- A **piece**: a part as the person sees it on the page, with its switch. The **pieces** of a run are the parts the
  person left on.
- A **link**: a part that shows another part's content (`KitPart.links`): today a livesites Site whose connected
  section reads another part of the kit ([livesites connected content](../../../../livesites/docs/specs/050-connected-content/connected-content.md)),
  such as Product Launch's Site showing its Launch Keynote as a slideshow.
- A **run**: one person starting one kit, from the first item to the last connection.

## The catalogue

The catalogue is data in `packages/index-client`, read by the site (to show the kits) and by the index (to make
them), so both always agree on what a kit holds. Each kit has two to five parts, each in a different app. A kit names a
template by its kind, the same `?template=` kind each app's `/new` takes; every kind a kit names is a template its app
has, checked by a test in each app (below), so a renamed or retired template breaks the build, never a run.

| Kit                 | Who it is for                        | Parts                                                                                                                                                                                                                                    |
| ------------------- | ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Software Project    | Product and engineering teams        | Plan (liveplanner `project-planner`), Architecture (livediagram `system-architecture`), Design Doc (livedocuments `design-doc`), Team Space (livehuddle `team-pod`)                                                                      |
| Product Launch      | Product teams, start-ups             | Launch Plan (liveplanner `product-launch`), Launch Keynote (livedocuments `launch-keynote`), Roadmap (livediagram `roadmap`), Launch Room (livehuddle `all-hands-hall`), Launch Site (livesites `product-launch`)                        |
| Team Workshop       | Any team                             | Kick-off Deck (livedocuments `workshop-kickoff`), Affinity Map (livediagram `affinity-map`), Retro Board (liveplanner `team-retro`), Workshop Room (livehuddle `training-room`)                                                          |
| Website Build       | Agencies, small businesses           | Build Board (liveplanner `kanban`), Wireframes (livedesign `wireframe-website`), Site (livesites `saas`), Site Brief (livedocuments `article`)                                                                                           |
| Business Launch     | Small businesses, sole traders       | Launch Plan (liveplanner `project-planner`), Business Model (livediagram `business-model-canvas`), Brand Board (livedesign `logo-brand-board`), Business Proposal (livedocuments `business-proposal`), Website (livesites `consultancy`) |
| Event               | Organisers of events and conferences | Event Plan (liveplanner `event-planner`), Event Poster (livedocuments `event-poster`), Event Space (livehuddle `conference-venue`), Event Site (livesites `event`)                                                                       |
| Freelance Portfolio | Freelancers, studios, agencies       | Portfolio Site (livesites `designer`), Case Study (livedocuments `case-study`), Client Pipeline (liveplanner `sales-pipeline`), Brand Board (livedesign `logo-brand-board`)                                                              |
| Job Search          | Job seekers, graduates               | Applications (liveplanner `kanban`), Résumé (livedocuments `resume`), Personal SWOT (livediagram `swot`), CV Site (livesites `cv`)                                                                                                       |
| Course              | Teachers, tutors, schools            | Lesson Plans (liveknowledge `lesson-plan`), Class Slides (livedocuments `class-lesson`), Grade Book (liveplanner `grade-book`), Classroom (livehuddle `classroom`), Course Site (livesites `tutor`)                                      |
| Club or Community   | Clubs, societies, charities          | Members (liveplanner `contact-list`), Newsletter (livedocuments `newsletter`), Meeting Space (livehuddle `networking-mixer`), Club Site (livesites `club`)                                                                               |
| Study Project       | Students                             | Study Planner (liveplanner `study-planner`), Research Report (livedocuments `research-report`), Concept Map (livediagram `concept-map`), Study Room (livehuddle `focus-library`)                                                         |
| Hiring              | Small businesses, growing teams      | Hiring Pipeline (liveplanner `hiring-pipeline`), Onboarding Handbook (liveknowledge `onboarding-handbook`), 30-60-90 Plan (livediagram `onboarding-plan`), Interview Suite (livehuddle `interview-suite`)                                |

The page sorts the kits into four categories (`KIT_CATEGORIES`, each kit's `category`): **Teams** (Software Project,
Product Launch, Team Workshop, Hiring), **Business** (Website Build, Business Launch, Freelance Portfolio), **Events &
Groups** (Event, Club or Community) and **Learning & Careers** (Course, Study Project, Job Search).

Thomas, 2026-12-29: "I also want the kits updated to incorporate livesites. Please also review whether we are
missing any key kits and add them as needed". The first four kits were all for teams at work; the eight after them
cover the rest of who uses liveworkspace: a small business opening its doors (Business Launch), an organiser
(Event), a freelancer winning work (Freelance Portfolio), a job seeker (Job Search), a teacher or tutor (Course), a
club, society or charity (Club or Community), a student (Study Project) and a team taking on its first people
(Hiring). Every part starts from a template full of real starting content (its app's own), never a blank file.

A kit makes a livesites **Site** wherever a website is part of the work: a launch, a business, an event, a portfolio,
a CV, a course and a club. Each starts from the livesites site template nearest the kit
([site templates](../../../../livesites/docs/specs/030-site/site-templates.md)), so it opens as a whole site ready to
change, never on Start a Site. Website Build's Site joins its Wireframes rather than replacing them: the Wireframes are
where the pages are sketched, in livedesign, and the Site is the website they become.

### Links between parts

A Site shows the kit's other parts where livesites can connect them as they are made (a connected section's link
needs only the item):

| Kit                 | Site's section                                                    | Reads          |
| ------------------- | ----------------------------------------------------------------- | -------------- |
| Product Launch      | Slides (`deck.connected`, Slideshow)                              | Launch Keynote |
| Event               | Infographics (`infographic.framed`, Framed)                       | Event Poster   |
| Freelance Portfolio | Articles (`articles.connected`, Latest 3), posts under `/journal` | Case Study     |
| Course              | Docs (`docs.connected`, Sidebar), under `/docs`                   | Lesson Plans   |
| Course              | Slides (`deck.connected`, Slideshow)                              | Class Slides   |
| Club or Community   | Articles (`articles.connected`, Latest 3), posts under `/journal` | Newsletter     |

The Site's template already holds a section of that kind, or the link adds one, on Home, before its closing call to
action or contact section (else at its end), in the kind's sample words; either way the section is connected to the
part, so the Site opens showing the part's own content. A Forms section needs a plan's published form, and a Diagrams
or Designs section a chosen tab, which no part has the moment it is made, so a kit links none of those; the person
connects them in the Site's Connect Content.

A link never dangles: a Site is made after the parts it reads, and it is told only of those that were made, so a link
to a part turned off, or one that could not be made, is left out and the Site keeps the template's own section there.
A Retry that makes the Site again links it to every part the run has by then.

### Held apps

A part in an app held in this environment
([hidden in some places](../002-architecture/integrating-an-app.md#hidden-in-some-places), `@liveworkspace/sites`
`isListedApp(app, 'elsewhere')`: none today, so livesites's parts show everywhere) is not part of any kit there: the page never shows it or
names its app, and the index never makes it. A kit's other parts stand as the kit. Locally every part shows.

## Starting a kit

Signed in only: a kit makes items, folders and share links, which a guest cannot keep. A guest (or anyone signed out)
sees the kits with a prompt to sign in, which brings them back to the same page. An app acting for a person (an API
token's, the Drive mirror, the data export) cannot start one: agents make items through their own apps.

The person picks a kit, chooses its **pieces** (every part, each with a switch, all on to start; at least one stays
on), names the project (the kit's title until they type, at most `KIT_NAME_MAX`, 60 characters,
so a part's name, the project's and the part's together, stays short enough for any app's title), and picks the
**role** the kit's connections give: Editor first and chosen, then Participant and Viewer, as Connect File offers them
(owner's choice, 2026-11-15). Their words for a screen reader: "Anyone who can open one of these files can edit the
others." (Participant: "take part in", Viewer: "view"). Then one press, **Create Project**, makes the run of the
pieces left on, and nothing of the parts turned off. A
refusal shows under the button, as wide as it on a phone (Work Tracker 1235), and kept to the button's column beside
the fields from `md`:

1. **The folder.** A new folder at the top of the person's own space, named for the project.
2. **The items.** Each piece, through its app's internal door (below): a new item of the person's own, in
   that folder, made from the part's template, named "<project> <part>" (capped as every title is), its source
   `template`. The pieces that link to no other are made at once; then each that links (a Site), told of the items it
   reads (the door's `connect`, below).
3. **The connections.** Every piece connected to every other, both ways: in each item, a connected tab for each of the
   others, at the end of its tab bar, in the kit's order, each with its pass at the chosen role. Three pieces make six
   connections, four make twelve, five make twenty. A part whose app does not offer the role (livehuddle has no Viewer) gets its app's
   nearest offered role below it, Participant for a Viewer kit, and the screen says so before Create ("livehuddle
   has no Viewer role, so its Space opens to Participants.").

The items are the person's own, made as they would make them one by one: anything they could do to an item made in
its app, they can do to these, and a kit gives nobody else any access. The passes widen who reaches each item exactly
as connected tabs do (anyone who can open one item gets the chosen role on the others) and, like every pass, are
listed in each item's Share dialog as "Connected from <item>", where they can be deleted.

When the run is done the page shows the folder's items, each with its app's logo and an Open link, and **Open
Folder**, which opens the folder in the Explorer.

## When part of it fails

A run is not one transaction: it reaches up to five Workers. Each step either lands or is reported, and nothing is left
half made inside one item:

- **An item that could not be made** (its app unreachable, a timeout, a refusal) is reported by name; the others
  stand. No connection is made to or from it.
- **A connection that could not be made** (its tab not written) is taken back with its pass, as a connected tab's
  failed reverse is; the rest stand.

The page then shows what was made and what was not, with two ways on:

- **Retry**: runs the kit again into the same folder, at the same role, making only what is missing: the parts not
  made and the connections not made. What was made is named in the request, and the index checks each is the
  person's own, in that folder, of the part's app, and live; anything that does not check is made again. A part not
  named, but there in the folder under its own name (its app answered too late), is kept as that part.
- **Remove Files**: deletes every item the run made for good (not to the Trash: they are empty starters, made a
  moment ago), with their connections and passes, and the folder when nothing else is in it.

A run that made nothing at all leaves nothing behind: the page takes its empty folder back at once (Remove Files with
nothing named), so a failed start never leaves an empty "<project>" folder in their own space, and **Try Again** is a new run,
with a new folder, not a Retry into the old one.

Leaving the page keeps what was made, in its folder, as any items are kept.

## Limits

- One run makes at most `KIT_PARTS_MAX` (5) items and `KIT_PARTS_MAX × (KIT_PARTS_MAX − 1)` (20) connections, so
  each item gains at most four connected tabs and four passes, within `CONNECTIONS_PER_ITEM` and
  `SHARE_LINKS_PER_ITEM`.
- An unknown kit, a role that is not a role, a project name that is empty or too long, or a folder that is not the
  person's own is refused before anything is made.
- `pieces`, when given, is the slots of the parts to make: at least one, each a slot of the kit, none twice, else
  `400 invalid_body`. A slot of a part held in this environment is `400 piece_unavailable`. Left out, every part the
  environment offers is made. A Retry names the same pieces, and its `made` only slots among them.
- A person starts at most 10 runs a minute, a Retry counting as one (`POST /kits`, per person, the
  index's `KIT_RUN_LIMITER`). Past it the index answers `429 rate_limited` with `Retry-After: 60` before anything is read or made, and the
  page says "You've started a lot of projects in the last minute. Wait a minute, then try again." Ten leaves room to
  retry a run that failed several times over; a tight loop makes at most forty items a minute. Remove Files
  is not limited: it only deletes the person's own run.

## The apps' door

Each app (livediagram, liveplanner, livedocuments, livedesign, livehuddle, liveknowledge, livesites) answers
`POST /api/internal/items/from-template` on its index key: `{ owner, folderId, name, template }` makes a new item for
`owner` (an account) in `folderId`, from `template` as its own `/new?template=` would start it, and answers its id.
As /new does, its first tab is named by the template (the template's own name for it, else its title, a board
template's board title in liveplanner), never a blank tab's "Tab 1", and a presented livediagram template brings its
slides. livesites's door also takes a site template's id (`saas`), which makes one tab holding that whole site, named
after it, as its `/new?template=<site id>` does. It is the Drive import's path with the file built from the template: the index makes the item as the owner's (source
`template`), the item's object writes it, and a write that fails takes the index's item away again. An unknown
template is a 404 (`unknown_template`), so a catalogue that drifted fails loudly. The index alone calls it.

An optional `bare: true` asks for the template's first tab alone, with no example cards (and so none of their
sample people), and none of its other tabs, forms or dashboards: Send to Plan's New Plan
([send-to-plan.md](send-to-plan.md) "The picker") asks for `kanban` that way, an empty Kanban board. An app whose
templates have no example content may ignore it.

An optional `connect` (livesites's alone) names the kit's parts a Site shows ("Links between parts"): up to
`KIT_PARTS_MAX` entries `{kind, app, itemId, name}`, `kind` one of `articles`, `docs`, `deck`, `infographic` and `app`
its source app (`livedocuments`, `liveknowledge`), `name` at most 200 characters, else `400`. The Site's first
section of that kind with no link, or a new one on Home, is connected to the item, as Connect Content would connect
it. Nothing is checked about the item: like every connected section's link, it opens nothing by itself, and each
reader sees it with their own access. Other apps ignore it.

An optional `newId` is the new item's id, minted by the index for one attempt of a send: a repeat answers the item the
first try made ([Trying again](send-to.md#trying-again)).

An optional `screen: {app, itemId, name}` (livehuddle's alone, Work Tracker 1427) names a file for the new Space's
Screens: every Screen in it keeps that file as its source (`liveItem`, `liveName`), so a call's Document Room opens
with the call's item on the wall ([item-calls.md](item-calls.md) "Starting"). `app` is one of `LIVE_EMBED_APPS`,
`itemId` an id and `name` at most 200 characters, else `400`. Nothing is checked about the file: it is a link that
opens nothing by itself, and each reader sees it with their own access. Other apps ignore it.

An optional `opensAs: 'meeting'` (livehuddle's alone, Work Tracker 1937) makes every tab of the new Space open as a
Meeting (`Tab.opensAs: 'meeting'`), so a [new-Meeting call](item-calls.md) "Starting" opens in the Meeting view. Any
other value is a `400`. Other apps ignore it.

## Telemetry

A run is every app's at once, so its events are liveworkspace.app's own (`PLATFORM_TELEMETRY_APP`), sent by the kits
page with the Explorer's emitter and its consent rules, never in an app's name. Each carries the kit as its type
(`SoftwareProject`, `ProductLaunch`, `TeamWorkshop`, `WebsiteBuild`, `BusinessLaunch`, `Event`, `FreelancePortfolio`,
`JobSearch`, `Course`, `ClubOrCommunity`, `StudyProject`, `Hiring`):

| Event           | When                                                                   |
| --------------- | ---------------------------------------------------------------------- |
| `Kit·Started`   | Create Project pressed                                                 |
| `Kit·Retried`   | Retry (or Try Again) pressed                                           |
| `Kit·Completed` | an answer, first or after a Retry, with every part and connection made |
| `Kit·Removed`   | Remove Files confirmed and done                                        |

A refused request (the network, a 429) sends nothing beyond its Started or Retried. The closed list is
`PLATFORM_OWN_TELEMETRY_EVENTS` (`packages/telemetry`), the only events the service takes in liveworkspace.app's own
name besides the Explorer's and the shared switches'. The dashboard's All apps view charts them as **Project Kits**
([008-telemetry](../008-telemetry/telemetry.md) "The dashboard").

## Security

- The person must be signed in, by their own token; the index refuses a guest (`403 sign_in_required`) and an app
  acting for a person (`403 forbidden`).
- Everything a run makes is the person's own: items in their own folder, passes on their own items. A retry or a
  removal names items, and the index acts only on items the person owns in the run's folder.
- The cross-app writes are the two narrow doors the index already has the right to: the template door (a new item,
  nothing else) and the connected tab's reverse write (one tab at the end of a tab bar). Both carry the app's own
  `INDEX_KEY`.
- The role defaults to Editor because the person chose it on the kit's screen, where it is named in words.
