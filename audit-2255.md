# Audit: what is counted about spaces (2255)

Read at `main` commit `63a93bdfc8f53055ef237cc2412000d9823375e0`. Read only: no code was changed and nothing was run.
The guard tests were read, not run (this checkout has no installed packages). "Space" means an Explorer space (a team in
much of the code, and a person's own first space). livehuddle's canvas spaces are not in it.

Short paths used below:

| Short      | Path                                                    |
| ---------- | ------------------------------------------------------- |
| `acc/`     | `liveworkspace/apps/accounts/src/`                      |
| `idx/`     | `liveworkspace/apps/index/src/`                         |
| `site/`    | `liveworkspace/apps/site/`                              |
| `dash/`    | `liveworkspace/apps/site/app/telemetry/`                |
| `tel/`     | `packages/telemetry/src/`                               |
| `exp/`     | `packages/explorer/src/`                                |
| `both`     | `acc/account-api/both-doors.ts`                         |
| `siteTrack`| `site/lib/explorer/telemetry.ts`                        |

## The short answer

- **People and the space itself** are mostly counted, by accounts, after the change succeeds. They are split across eight
  app dashboards by the app each person signed up through. Someone with no sign-up app is **not counted at all**.
- **Files** are counted by the browser only, and only for some ways of doing it. Agents, the API, the CLI, copies, folder
  moves, default spaces and the Archive are missed.
- **Nothing counts** where a space was started from, one started and given up, a failure, a tab opened, or how many exist.
- **All Apps has no chart of any space event.** They show there only if they reach Busiest Events.
- **A person's opt-out does not reach any server sender today.** The privacy policy says so in words: team changes are
  "counted by our servers and can't be turned off" (`site/app/privacy/sections-data.tsx`, "Anonymous product analytics").
  The card asks for the opposite. It can be met for nearly every proposed event without a migration (section 4).
- **A whole space can't be archived or restored.** Only files can. No space has an owner either: it has admins.
- The build needs **no migration, no new secret and no new binding** if the index reports through accounts (section 3).

## 1. Every space action

"Chart" is each app's Team Activity stack or its own card, in `dash/<app>/catalogue/collaboration.ts` (livemanage:
`metric-catalogue.ts`). None is on All Apps. "Home app" means the event is sent in the name of the app the person signed
up through (`acc/lifecycle.ts:299`), so it is dropped when they have none (`acc/telemetry.ts`, `flushServerEvents`).

### The space

| Action | Can be started from | Sent today | Chart | Verdict | Why |
| --- | --- | --- | --- | --- | --- |
| Created by a person | Sidebar (`exp/explorer/Sidebar.tsx:451`), an organisation's heading (`:482`), its page (`exp/organisations/OrganisationPage.tsx:621`), Invites (`exp/explorer/InvitesPane.tsx:85`), the Move dialog's New Team (`exp/explorer/OpenDialog.tsx:91`), pricing (`site/components/subscription/PricingNewSpace.tsx`), the Organisations page (`site/components/organisations/OrganisationNewTeam.tsx`), the welcome (`site/components/welcome/TeamStep.tsx:498`) | `Team·Created`, home app, `both:177` | Teams Created | **Counted wrongly** | Right once, after success. No place, no source, lost with no home app. The welcome adds `Onboarding·Selected·Team.Created` (`TeamStep.tsx:519`) |
| Created through an app's api | `POST /api/teams` in each app (`livediagram/apps/api/src/routes/team-create.ts:15` and its copies), then accounts `POST internal/teams` | Nothing (`acc/account-api/internal.ts:207`) | None | **Missing** | The same `createTeam`, with no report. No browser, MCP or CLI caller was found in the repo |
| Created by Import From CSV | Organisation page | Nothing (`acc/organisations/import.ts:416`, route `acc/organisations/routes.ts:76`) | None | **Missing** | One import can make several spaces |
| Own space made at sign-up | Automatic | Nothing (`acc/new-account.ts:18`) | None | **Missing** | |
| Own space made later for one missed | Automatic, cron | Nothing (`acc/index.ts:454`, `acc/teams/own-space.ts:390`) | None | **Missing** | |
| Own space made after losing the last one | Automatic, on leave, removal or deletion | Nothing (`acc/teams/own-space.ts:139`, `:188`; index asks at `acc/account-api/index-door.ts:102`, `:126`) | None | **Missing** | |
| A guest's own space | Automatic | Nothing (`acc/guest-sweep.ts:33`) | None | **Missing** | Behind a switch (`own_space_switch`) |
| A My Work converted to a space | Automatic job | Nothing (`acc/own-spaces/job.ts:157`) | None | Leave out | Not a new space: the same work under a new form |
| A My Work shared | People tab | `Team·Shared·MyWork`, `both:158` | Invite Links Shared (any type) | **Counted wrongly** | Sent again when it is already shared or already an ordinary space: `shareMyWork` answers ok for both (`acc/teams/my-work.ts`, `held` and `own`). The spec says "for the first time" |
| Create failed | All of the above | Nothing | None | **Missing** | Limits, a taken organisation name and outages are never counted |
| Create started, finished or given up | The places above | Nothing | None | **Missing** | |
| Renamed | Space page, sidebar menu | `Team·Changed` (no type), `both:187` | Team Changes | **Counted wrongly** | `updateTeam` answers ok when the name did not change (`acc/teams/manage.ts:242`), and it is counted |
| Archived, restored | Nowhere | Nothing | None | Does not exist | No archived state on a space in accounts. Files have an Archive |
| Deleted by an admin | Space page, sidebar menu | `Team·Deleted`, `both:197` | Teams Deleted | Counted | Home app only |
| Deleted by the last person leaving | Space page | `Team·Removed·Self` only, `both:308` | Team Removals | **Counted wrongly** | `teamDeleted` is known (`both:305`) and not reported, so Teams Deleted reads low |
| Deleted with an account | Account closing | Nothing (`acc/teams/closing.ts:70`) | None | **Missing** | |
| Left | Space page, sidebar menu | `Team·Removed·Self`, `both:308` | Team Removals | Counted | Mixed in one chart with removals |
| Ownership passed on | Role change to admin | `Team·Changed·Role`, `both:283` | Team Changes | **Counted wrongly** | No owner exists. Up and down are one event |
| Moved into or out of an organisation | Space page, organisation page | Out: `Workspace·Selected·Organisation.TeamRemoved` (`exp/organisations/ChangeOrganisationDialog.tsx:121`). Others: nothing (`both:204`, `:210`; `acc/organisations/routes.ts:128`) | Explorer Controls | **Missing** | Only one of four ways, and only from the browser |
| Logo changed | Space page | Nothing (`both:222`) | None | **Missing** | The audit log has it (`team_logo_changed`) |
| AI key, AI off, brand kit changed | Space page | Nothing (`acc/ai-keys/routes.ts`, `acc/brand-kit.ts`) | None | **Missing** | |
| Google Drive connected, paused, stopped | Space page | Nothing (`idx/team-audit.ts:191` keeps the audit row) | None | **Missing** | |
| Default space chosen | Settings | Nothing (`both:152`) | None | **Missing** | |
| Plan changed | Checkout, billing | `Workspace·Selected·Pro.Upgrade`, `Pro.Badge` (a press, not a change) | Explorer Controls | **Missing** | The subscription service sends no telemetry |

### People

| Action | Can be started from | Sent today | Chart | Verdict | Why |
| --- | --- | --- | --- | --- | --- |
| Invited by email | People tab, welcome | `Team·Added·Member`, `both:268` | Invites Sent | Counted | Home app only. The welcome adds `Onboarding·Selected·Team.Invited` once for all |
| Invited by CSV | Organisation page | Nothing (`acc/organisations/import.ts:447`) | None | **Missing** | Up to hundreds at once |
| Invitation sent again | People tab | `Team·Changed·Invite`, `both:243` | Team Changes | Counted | Mixed with renames and roles |
| Join link on, off | People tab, welcome | `Team·Shared·Link` `both:230`, `Team·Removed·Link` `both:235` | Invite Links Shared, Team Removals | Counted | Off is counted even when it was already off (`acc/teams/join-link.ts:105`) |
| Accepted | Inbox, Invites, welcome | `Team·Joined`, `both:348` | Invites Accepted | Counted | The Inbox adds `Workspace·Selected·Invitation.Joined` (`exp/explorer/TeamInvitationsInbox.tsx:41`), the welcome adds `Team.Joined` (`WelcomeFlow.tsx:480`) |
| Joined by link | `/join` | `Team·Joined`, `acc/account-api/signed-in.ts:177` | Invites Accepted | **Counted wrongly** | Same event as an invitation accepted. The code knows which (`acceptedInvite`, `acc/teams/join-link.ts:232`) |
| Joined as an organisation's admin, or by an accepted request | Organisation page | Nothing (`acc/organisations/writes.ts:541`, `:599`) | None | **Missing** | |
| Declined in the app | Inbox, Invites | `Team·Declined·Invite`, `both:349` | Invites Declined | Counted | The Inbox adds `Invitation.Declined` |
| Declined from the email | `/join/decline` | `Team·Declined·Email`, `signed-in.ts:108` | Invites Declined From Email | Counted | In the inviter's app |
| Invitation expired unanswered | Automatic, cron | Nothing (`acc/teams/reminders.ts:39`) | None | **Missing** | |
| Role changed | People tab | `Team·Changed·Role`, `both:283` | Team Changes | **Counted wrongly** | Also sent when the role was already that (`acc/teams/members.ts:298`) |
| Removed | People tab | `Team·Removed·Member`, `both:308` | Team Removals | Counted | |
| Invitation withdrawn | People tab | `Team·Removed·Invite`, `both:308` | Team Removals | **Counted wrongly** | Clearing an invitation already declined counts the same (`members.ts:379`, `:393`) |
| Gone with a closed account | Account closing | Nothing (`acc/teams/closing.ts:100`) | None | **Missing** | |

### Files

| Action | Can be started from | Sent today | Chart | Verdict | Why |
| --- | --- | --- | --- | --- | --- |
| Created in a space, chosen on `/new` | Explorer New, `/new?team=` in seven apps | `Team·Added·<Noun>`, `app/new/page.tsx` (livediagram `:347`, liveplanner `:346`, livedocuments `:324`, livedesign `:307`, livehuddle `:334`, liveknowledge `:330`, livesites `:283`) | Documents Shared to a Team | **Counted wrongly** | The same event as a move in |
| Created in a space by default | `/new` with no place, when the default space is a shared one | Nothing | None | **Missing** | The server picks it (`idx/items/create.ts:94`); the page checks only `settings.teamId` |
| Created in livemanage | `/new` | Nothing for the space (`livemanage/apps/editor/components/new/NewPerson.tsx:139`) | None | **Missing** | |
| Created by an agent, the API or the CLI | MCP `create_item`, each app's create tool, `POST` in each api | Nothing for the space | None | **Missing** | `Mcp·Used` and `Cli·Used` name the tool, never the place |
| Created by a copy, a kit, Send to, a template beside, an import | Explorer, editors | Nothing for the space (`idx/items/item-routes.ts:519`, `idx/kits.ts`, `idx/beside.ts:70`, `idx/plan-sends.ts`) | None | **Missing** | |
| Moved in | Explorer, editor panels, Workbench | `Team·Added·<Noun>` (`siteTrack:269`; each app's `lib/explorer-organise.ts:32`) | Documents Shared to a Team | **Counted wrongly** | See livesites and livemanage in section 2 |
| Moved within or between spaces | Same | `Team·Moved·<Noun>` (`siteTrack:273`, `explorer-organise.ts:34`) | Team Documents Moved | **Counted wrongly** | One event for a folder change and a change of space |
| Moved out | Same | `Team·Removed·<Noun>` (`siteTrack:277`, `explorer-organise.ts:36`) | Team Removals | Counted | Same chart as people removed |
| Moved with its folder | Explorer | `Folder·Moved` once (`exp/data/useFolders.ts:259`) | Folders | **Missing** | The index knows every file moved (`idx/folder-moves.ts:391`) |
| Moved by an agent, the API or the CLI | MCP `move_item` (`liveworkspace/apps/mcp/src/folder-tools.ts`), each api's move door | Nothing | None | **Missing** | That folder sends no telemetry at all |
| Shared from a space | Share dialog | `Document·Shared` / `Project·Shared` by level (`siteTrack:326`) | Share link charts | **Missing** | Never says whether it was in a space |
| Archived | Explorer, api, CLI, MCP | Nothing (`exp/data/useItemActions.ts:214`) | None | **Missing** | |
| Brought back from the Archive | Same | `Team·Moved` in a shared space, nothing in one's own (`useItemActions.ts:213`, `:183`) | Team Documents Moved | **Counted wrongly** | It is a restore, not a move |
| Put in the Trash | Same | Nothing from the Explorer (`useItemActions.ts:239`) | None | **Missing** | |
| Restored, deleted for good, Trash emptied | Trash tab | `Trash·Restored`, `Deleted`, `Cleared`, `Personal` or `Team` (`useItemActions.ts:279`, `:295`, `:330`) | Trash charts | Counted | Browser only. The daily purge is not a person's act |
| Folder made in a space | Explorer | `Folder·Created·Team` (`useFolders.ts:158`) | Folders | Counted | Agents missed |
| Folder renamed | Explorer | `Folder·Renamed` from liveworkspace.app only | Folders | **Counted wrongly** | Each editor's `explorer-organise.ts` has no case for it, so a rename in a panel is dropped |

### Tabs and functions

The tabs are Files, Dashboard, Courses, Assets, Archive, Trash, People, Usage and Audit Log
(`exp/explorer/space-tabs/space.ts:14`).

| Action | Sent today | Chart | Verdict |
| --- | --- | --- | --- |
| Any tab opened | Nothing (`SpaceTabs.tsx:145` only navigates) | None | **Missing** |
| A Dashboard card followed | `Home·Selected·Dashboard.*` (`tel/explorer-events.ts`, `HOME_FRAME_PICKS`) | Opened from Home, each app | Counted |
| Layout edited, widget added or removed | `Workspace·Selected·Dashboard.Edited`, `Widget.Added`, `Widget.Removed` (`exp/explorer/space-dash/SpaceDashboard.tsx:676`, `:624`, `:367`) | Explorer Controls | **Counted wrongly**: Home's dashboard sends the same three (`HomeDashboard.tsx:440`, `:734`, `:427`) |
| Courses tab used | `Workspace·Selected·Courses.*` | Explorer Controls | Counted |
| Assets: image, shape, walkthrough, brand | Nothing from the Explorer's library | None | **Missing** |
| Audit Log filtered, exported | Nothing (`exp/explorer/audit/`) | None | **Missing** |
| Usage read | Nothing | None | **Missing** |

## 2. What is counted wrongly

**Two events for one action.** None is the same event sent twice. Each pair has two names, so All Apps' total counts the
action twice:

| Action | First | Second |
| --- | --- | --- |
| Invitation answered in the Inbox | `Team·Joined` or `Team·Declined·Invite` (accounts) | `Workspace·Selected·Invitation.Joined` or `.Declined` (browser) |
| Space made, joined or invited to in the welcome | `Team·Created`, `Team·Joined`, `Team·Added·Member` | `Onboarding·Selected·Team.Created`, `.Joined`, `.Invited` |

**Counted when nothing changed.** An unchanged rename, an unchanged role, a My Work shared again, a join link turned off
twice, a declined invitation cleared (section 1 has the lines). Whether the page ever sends an unchanged rename or role can
only be told by trying it. The server would count it.

**Sent before it succeeded.** None for spaces. Every accounts sender sits behind the result's `ok`, and the browser's move
events wait for the index (`useItemActions.ts:177` to `:189`). Two are sent before the email goes (`both:243`, `:268`). That
is right: the invitation stands even if the email fails.

**Missed from agents, the API and the CLI.** Every file action. Space and people actions can't be done by an agent: no MCP
tool, CLI command or API token makes, renames, deletes or invites. Agents can only list spaces and put files in them
(`packages/agent-verbs/src/spaces.ts`, `folder-tools.ts`).

**Lost for people with no home app.** Every accounts event about a team. `signupAppOf` answers null for someone who joined
on liveworkspace.app and opened no app, and `flushServerEvents` skips it. This matters most for new people, whom the card is about.

**Charts that read wrong because of the sender:**

| Where | What happens |
| --- | --- |
| livesites | The one Explorer sends a livesites move as `Document` (`siteTrack:269` names only liveplanner and livedesign). The chart Sites Shared to a Team reads `Design`. Moves in from liveworkspace.app reach no chart. The guard test can't see it, because it drops another app's noun (`dash/platform-emitters.ts`, `ownNoun`) |
| livemanage | Its own panel passes the type through, which is null (`livemanage/apps/editor/lib/explorer-host.ts:69`), while the one Explorer sends `Document`. Its chart takes every type, so the count is right and invitations are mixed in |
| livediagram | The blurb of Teams Created says "in the app or on liveworkspace.app". The in-app route is not counted |

**A chart with no sender.** None found for spaces by reading. The guard tests already fail on one.

**Only by trying it:**

- Whether a file made from `/new?team=<your own space's id>` counts as `Team·Added`. The check is only that an id is there.
  livemanage's page shows own ids do arrive this way (`NewPerson.tsx:91`).
- How many waiting events are lost when a Worker's isolate ends before its `waitUntil` send.

## 3. Where each event should be sent from

**One rule: the server that makes the change reports it, after it lands. The browser reports only what a server can't see.**

| Events | Made in | Reported by |
| --- | --- | --- |
| The space, people, settings on accounts | accounts | accounts, in `createTeam`'s callers and beside them (`both`, `internal.ts`, `organisations/routes.ts`, `new-account.ts`, `teams/closing.ts`, `teams/reminders.ts`) |
| Files, folders' files, archive, Drive | the index | accounts, told by the index |
| Plan changes | the subscription service | accounts, told by it. It already calls accounts for `organisations/event` (`internal.ts:508`) |
| Where Create was pressed, given up, tabs, layout | the browser | the browser |

**Why the index goes through accounts.** The index has no telemetry binding, key or sender today. Its own would be a new
secret, which needs the owner. It already calls accounts with the key they share (`idx/accounts-access.ts:27`), and
accounts has the telemetry binding, a key, and the person's opt-out. One new door, `POST /api/account/index/space-events`,
beside the others in `acc/account-api/index-door.ts`, covers all of it. The call runs in `waitUntil`, so no request waits.
A folder's move is one call with a count for each app.

**Where the index can see a change once, whoever made it:** the same batch that writes its event log. `idx/events.ts:59`
and `:110` are already passed by every create, move, archive, trash and restore.

**How the source is known:**

| Source | Accounts knows by | The index knows by |
| --- | --- | --- |
| liveworkspace.app | the session door (`signed-in.ts`) | the person's own token, no `person.app` |
| An app's page or panel | the bearer door (`bearer-door.ts`) | the same as above: the index keeps no note of which page it was, so **not told apart from liveworkspace.app** |
| An agent (MCP, CLI, API) | can't happen today | `person.app` is set (`idx/auth.ts:214`). On a create, `agent.via` says `mcp`, `cli` or `api` (`idx/items/create.ts:64`) |
| An agent's move, archive, trash | | `person.app` is set, **the door is not sent**. The call needs `agent` as a create has it (`packages/index-app/src/item-agent.ts`) |
| Automatic | the code path itself | `actorId` null, or the cron |
| A workbench session | | accounts acts with the merge key, so it looks like an agent. Tell it apart by which key matched |

**What only the browser knows:** the button pressed, a dialog closed without making anything, a tab opened, a layout edited.
A page closed mid-way says nothing, so Started will be a little more than Finished plus Abandoned. The chart should say so.

## 4. The opt-out

**Today.** In the browser it is honoured before anything is sent (`siteTrack:186`, `packages/telemetry-client/src/index.ts:43`).
It is `telemetryEnabled` in the account's `all` settings, kept by **accounts** (`settings` table, migration `0003`). No server
sender reads it. `acc/telemetry.ts` never looks. The privacy policy and the help page say server counts can't be turned off.

**The fix is small.** Accounts holds the setting beside the events. At flush, one query reads it for the people in the
batch (`settings`, scope `all`, by `json_each`), and each opted-out person's events are dropped. It runs after the response,
where the home app lookup runs today. A browser that asks not to be tracked also sends `Sec-GPC: 1` or `DNT: 1` on its
requests, which `livedocuments/apps/api/src/routes/reader-insights.ts:85` already reads.

| Proposed event | Can the choice be known? | Design |
| --- | --- | --- |
| A space or people action by a signed-in person | Yes | Their setting, and the two headers |
| File actions told by the index | Yes, by the person id it sends accounts | Accounts drops it. The index should pass on the two headers as one yes or no |
| An agent's action | Yes | The setting of the account the token belongs to |
| Own space made at sign-up | In part | A new account has no setting, so it reads as on. The headers hold where they reach accounts |
| Declined from the email, no account | **No** | Hold to the headers of that request, and to the inviter's setting. Nothing else can be known |
| Invitation expired | Nobody acted | The inviter's setting (`team_member.invitedBy`) |
| Spaces closed with an account | Yes, if read **before** the close deletes settings | Read it inside `closeAccount` (`acc/delete-account.ts`), which both ways of closing use. The app's way does not send its waiting events today (`acc/index.ts`, `DELETE_ACCOUNT_PATH`), so add that |
| A guest's own space | **No** on the server | A guest's choice lives in browser storage. Leave guests out of the events |
| Plan changed by a payment | Yes, for the payer | No person behind it (a card that lapsed): the space's payer |
| Browser events | Yes | As today |
| Totals read from the tables (section 5) | Not an event | See below |

**If the setting can't be read, send nothing.** That is the honest way round for a hard requirement.

**Totals of what exists** are counts of rows accounts already holds, not something a person's device or account sends. The
team table has no "made by" column, so leaving out opted-out people means finding the first admin of each space. Proposal:
count every space in the plain totals and say so on the page. In the "what happens next" figures, leave out spaces whose
first admin has telemetry off. Choice 2 in section 11.

**Words to change in the same build:** the privacy policy's list, the help page `what-we-collect`, and `telemetry.md`.

**To try:** whether the two headers survive an app's router on the way to the index and accounts.

## 5. Questions answered from totals

| Question | From | New? |
| --- | --- | --- |
| How many exist | `COUNT` on accounts' `team` where `deletedAt IS NULL`, split by `madeForPerson` | No migration. Deleted spaces keep their row |
| Made and deleted each day | `team.createdAt`, `team.deletedAt` | No migration. It also gives **days before the events begin** |
| First person invited | `team_member` rows with `invitedBy` set. Refused and expired invitations are deleted 90 days on (`acc/expired-sweep.ts`) | No migration |
| First file | The index's `items` by the space's scope | The index knows the space's id but not when it was made |
| Still active a week later | The index's `events` on the space's items, days 7 to 13 after it was made. Events are kept 30 days (`EVENT_RETENTION_MS`) | Same |

**What exists like it already.** `GET /forum/checks` is a public count kept by the service that owns the data, read by the
dashboard when its tab opens (`liveworkspace/apps/community/src/forum/routes.ts:102`, `dash/_all/ForumChecks.tsx`).
`acc/own-spaces/control.ts:108` counts spaces for the owner's own conversion run.

**The cheapest way, with no migration and nothing new to deploy:**

1. Accounts gets a public `GET /api/account/spaces/totals`. It answers numbers only, cached at the edge for an hour.
2. It counts what exists and each of the last 30 days' made and deleted from its own table.
3. For spaces made 14 to 30 days ago, it asks the index once, server to server: of these ids, how many have a file, and how
   many were active in their second week. The index answers **two numbers, never which**. Ids already pass between the two
   this way (`teams-deleted`). None reaches telemetry, the page or a log.
4. Nothing is stored, so there is no table. The price is no trend line for those figures. A daily table would give one, and
   would need a migration.

**Limits.**

- A file deleted for good leaves no item row. Counting `deleted` rows in `team_audit_events` (kept a year) closes most of it.
- "Active" means created, edited, moved or commented. Opening a file is not an event. Say so beside the number.
- There is no index on `team.createdAt`, so it is a full read of the table. Measure it before choosing an hour.
- An own space's files may still be in the old form (`idx/my-work.ts`), so count by both scopes.

## 6. Small numbers

**Today there is no floor.** The dashboard and the public `GET /api/telemetry/summary` give exact counts, ones included. The
only minimum is for timings: fewer than 20 shows no percentile (`TIMING_MIN_SAMPLES`, `dash/_shared/TimingCard.tsx:58`).

**For Spaces:**

- Plain counts stay exact, as everywhere else. They name nobody.
- **A share is shown only for 20 spaces or more.** Below that: "Fewer than 20 spaces, too few to read a share." It is the
  rule timings use.
- **The floor goes in the totals route, not only in the page.** The route is public too, so the page hiding it hides nothing.
- No chart crosses two small splits (app by source by kind). The finest split is one app by one source.
- Failure reasons are broad words (Limit, Invalid, Not Allowed, Unavailable), never an error's own text.

## 7. The proposed events

A new category, **`Space`**, in liveworkspace.app's name. `Team` stays what it is in history. The new one avoids reading two
meanings in one chart, and matches the word people see. Types fit the service's pattern (40 characters, letters, digits, dot).

**Sources** (`<Source>`): `Site`, `App`, `Import`, `Mcp`, `Cli`, `Api`, `Automatic`. Each event lists only those that can
send it, because every token needs a sender. Add `Mcp`, `Cli` and `Api` to space actions the day an agent can do them.

### From accounts

| Category · Action | Type | Chart |
| --- | --- | --- |
| `Space·Created` | `Chosen.Site`, `Chosen.App`, `Chosen.Api`, `Chosen.Import`, `Automatic.SignUp`, `Automatic.Missed`, `Automatic.Replacement` | Made and Deleted; How They Were Made |
| `Space·Renamed` | `Site`, `App` | The Space |
| `Space·Deleted` | `Chosen`, `LastLeft`, `AccountClosed` | Made and Deleted |
| `Space·Left` | `Site`, `App` | People |
| `Space·Refused` | `<What>.<Why>`: what is `Create`, `Rename`, `Delete`, `Leave`, `Invite`, `Join`, `Role`, `Remove`; why is `Limit`, `Invalid`, `NotAllowed`, `Unavailable` | What Failed |
| `Space·Invited` | `Email`, `Import` | Invitations |
| `Space·InviteResent` | none | Invitations |
| `Space·InviteWithdrawn` | none | Invitations |
| `Space·InviteExpired` | none | Invitations |
| `Space·Joined` | `Invite`, `Link`, `Organisation` | Invitations |
| `Space·Declined` | `App`, `Email` | Invitations |
| `Space·JoinLink` | `On`, `Off` | Invitations |
| `Space·RoleChanged` | `ToAdmin`, `ToMember` | People |
| `Space·MemberRemoved` | none | People |
| `Space·OwnShared` | none | People |
| `Space·SettingChanged` | `Logo`, `Brand`, `AiKey`, `AiOn`, `AiOff`, `Organisation`, `DefaultSpace`, `Drive` | Settings |
| `Space·PlanChanged` | `ToPro`, `ToFree` | Settings |

### From the index, through accounts

`<app>` is the app's name without `.app`. These count spaces that are **not the person's own**, as the browser's do today
(choice 4). `<Door>` is `Web`, `Mcp`, `Cli`, `Api` or `Automatic`.

| Category · Action | Type | Chart |
| --- | --- | --- |
| `Space·FileCreated` | `<app>.<Door>` | Files by App; Files by Source |
| `Space·FileMovedIn` | `<app>.<Door>` | Files by App; Files by Source |
| `Space·FileMovedOut` | `<app>.<Door>` | Files by App; Files by Source |
| `Space·FileMovedBetween` | `<app>.<Door>` | Files by App; Files by Source |
| `Space·FileShared` | `<app>` | Files by App |
| `Space·FileArchived`, `Space·FileBroughtBack` | `<app>` | Files by App |

A move inside one space is not here: it changes nothing about the space. A copy, a kit's files and an import are creates. A
failed copy's row is purged again (`item-routes.ts:540`), so report after the app answers, not with the row.

### From the browser

| Category · Action | Type | Chart |
| --- | --- | --- |
| `Space·Started`, `Space·Finished`, `Space·Abandoned` | `Sidebar`, `OrganisationHeading`, `OrganisationPage`, `OrganisationsPage`, `Invites`, `MoveDialog`, `Pricing`, `Welcome` | Where People Start |
| `Space·Opened` | `<Kind>.<Tab>`: kind is `Own` or `Shared`; tab is `Files`, `Dashboard`, `Courses`, `Assets`, `Archive`, `Trash`, `People`, `Usage`, `AuditLog` | Tabs |
| `Space·Used` | `Dashboard.LayoutEdited`, `Dashboard.WidgetAdded`, `Dashboard.WidgetRemoved`, `Assets.Images`, `Assets.Shapes`, `Assets.Walkthroughs`, `Assets.Brand`, `AuditLog.Filtered`, `AuditLog.Exported` | What People Use |

`Finished` and `Created` are both sent for one space. They answer different questions and sit in different charts. Only
`Created` is ever added up as spaces made. `Opened` is sent once per tab shown, not on a reload of its data.

### What the contract has to change

- A new closed list, `tel/space-events.ts`, as `tel/account-methods.ts` is: server events apart from browser events, each
  with its tokens and its start day (section 9). Types for files are made from the app list, so a new app joins by itself.
- The ingest (`liveworkspace/apps/telemetry/src/ingest.ts:60` to `:75`) takes two events from a Worker in
  liveworkspace.app's name today. It needs the space server events added there, and refused from a browser.
- **An editor's page can't speak for liveworkspace.app** (`ingest.ts:111`). The panel in an editor can start a space too. So
  the browser's space events are taken in the page's own name, app or platform. The All Apps summary already adds the same
  event across senders (`tel/summary.ts`, `buildTelemetrySummary`), so the section reads one number with no more work.
- No app's own vocabulary changes, just as the method events are in none.
- Each app's dashboard drops `Space·*`, by the way `dash/_shared/retired-agent-sign-in-tokens.ts` does it, so no app needs a chart.

### What happens to the old events

Replace, don't add. When `Space·*` ships, accounts stops sending `Team·*`, the browsers stop sending
`Team·Added`, `·Moved` and `·Removed`, and `Workspace·Selected` loses `Invitation.*`. Each app's Team Activity charts go with
them, since a chart must have a sender. `Widget.*` and `Dashboard.Edited` stay for Home only. `Onboarding·Selected·Team.*`
stays: it answers what people did in the welcome. Say on its chart that it is part of the Spaces numbers, not beside them.

## 8. The Spaces section

One more Detail tab on All Apps, **Spaces**, after Visitors & Accounts. It loads on its own like the others
(`dash/AllApps.tsx`, `LOADERS` and `VIEWS`).

| # | Block | Shows | Component |
| --- | --- | --- | --- |
| 1 | Tiles | Spaces Now, Made, Deleted, People Joined, Files Added, each against the span before | `Tile` (`_all/VisitorsAndAccounts.tsx:275`) in `CARD` |
| 2 | Made and Deleted per Day | 30 days, chosen ones apart from automatic ones | `ChartBlock` with `SECOND` |
| 3 | How They Were Made | Each `Space·Created` type | `PickTable` with `pickFigures` |
| 4 | Where People Start | Each place: started, finished, given up | The steps table of `_all/Onboarding.tsx`, made shared |
| 5 | What Happens Next | Of spaces made 14 to 30 days ago: a file, a person invited, active a week later | Three `Tile`s, with the 20 floor |
| 6 | Invitations | Sent, joined, declined, expired, and a day chart of sent against joined | `PickTable`, `ChartBlock` |
| 7 | People | Roles, removals, leaving | `PickTable` |
| 8 | Files by App | Created, moved in, moved out for each app | `PickTable`, its names as `AppBrand` |
| 9 | Files by Source | The same by door | `PickTable` |
| 10 | Tabs | Each tab, own and shared spaces apart, most to least, with unused ones shown at 0 | `PickTable` |
| 11 | What People Use | `Space·Used`, settings, plan | `PickTable` |
| 12 | What Failed | `Space·Refused` | `PickTable` |
| 13 | What These Count | Plain words, and each start day | The `details` of `_all/ProjectKits.tsx` |

Blocks 1 (Spaces Now) and 5 read the totals route when the tab opens, as `ForumChecks` does, with its loading and failed
states. The rest read the summary already on the page. An empty block uses `CompactEmptyState`. `PickTable` needs a small change to
take a node for a name. Draft the charts with the order above and check them on a phone.

**Guard tests.** The All Apps tabs have none today: `metric-emitters.test.ts` is one file an app, over that app's catalogue.
Add one for `Space`: every event in `space-events.ts` has a sender the scan finds and a block that reads it, and every
block reads only events in the list. Keep the scan's rule: the category, action and type are written out at the call, or a
lookup table in the same file (`dash/emitter-scan.ts`, `acc/telemetry.ts:75`). The `<app>.<Door>` types are computed, so
they need an entry with their values, as `platformComputedEmitters` has.

## 9. When counting began

**One place does it.** Sign-Ups by Method works out the first day a method was seen and says "Counted this way since ..."
(`dash/_shared/methods-began.ts`, `methods-counted.ts`). It is guessed from the 30 days of data, built around that one
change, and its note goes once the 30 days have passed.

**That way fails for a rare event.** One nobody has done yet looks the same as one not counted yet. Rows are also deleted
after 60 days, so the first day is lost.

**Proposal.** Each entry in `space-events.ts` carries `since: 'YYYY-MM-DD'`, and a test fails without one. The section shows
it beside each block: "Counted since 14 Jan 2027". A window that reaches further back shows a dash for the change, not a
rise from nothing. Production ships by a manual gate, so the date can be a little early. Where the first counted day is
later than `since` and still in the data, show that day.

## 10. The files the build would change

Lists are of files seen in this audit. Tests beside each file change with it.

### (a) Contract, client and telemetry service

- `packages/telemetry/src/space-events.ts` (new), `packages/telemetry/src/index.ts`, `packages/telemetry/src/platform-events.ts`
- `liveworkspace/apps/telemetry/src/ingest.ts`, `liveworkspace/apps/telemetry/src/vocabularies.ts`
- `liveworkspace/docs/specs/008-telemetry/telemetry.md`, `blueprints/telemetry.md`, `blueprints/DEFAULTS.md`
- `packages/telemetry-client`: no change expected

### (b) The site's dashboard, help and words

- `dash/AllApps.tsx`; new `dash/_all/Spaces.tsx`, `space-figures.ts`, `space-emitters.test.ts`; `dash/_all/PickTable.tsx`,
  `_all/Onboarding.tsx` (its table shared), `_all/WorkspaceControls.tsx`
- `dash/platform-emitters.ts`, new `dash/_shared/platform-space-events.ts` (each app drops them), each app's `retired-events.ts`
- Each app's `catalogue/collaboration.ts`, `config.ts` and `event-explanations.ts`, and livemanage's `metric-catalogue.ts` and
  `event-explanations.ts` (the `Team` charts go)
- `site/lib/explorer/telemetry.ts`, `site/components/explorer/ExplorerShell.tsx`
- `site/components/subscription/PricingNewSpace.tsx`, `site/components/organisations/OrganisationNewTeam.tsx`,
  `site/components/welcome/TeamStep.tsx`
- `site/app/privacy/sections-data.tsx`
- `liveworkspace/apps/help/app/privacy-and-security/what-we-collect/page.mdx` and its `telemetry-dashboard/page.mdx`

### (c) Accounts

- `acc/telemetry.ts` (the opt-out, liveworkspace.app's name), new `acc/space-telemetry.ts`, new `acc/space-totals.ts`
- `acc/account-api/both-doors.ts`, `signed-in.ts`, `bearer-door.ts`, `internal.ts`, `index-door.ts`, `acc/account-api.ts`,
  `acc/index.ts` (the new route's words)
- `acc/teams/manage.ts`, `members.ts`, `my-work.ts`, `join-link.ts`, `reminders.ts`, `closing.ts`, `own-space.ts` (each says
  whether it changed anything)
- `acc/organisations/routes.ts`, `import.ts`, `writes.ts`; `acc/new-account.ts`; `acc/ai-keys/routes.ts`; `acc/brand-kit.ts`
- `liveworkspace/docs/specs/003-accounts/accounts.md`, `blueprints/teams.md`

### (d) The index

- New `idx/space-telemetry.ts` (tells accounts), new `idx/space-use.ts` (the two numbers), `idx/index.ts`
- `idx/items/create.ts`, `idx/items/item-routes.ts`, `idx/folder-moves.ts`, `idx/archive.ts`, `idx/beside.ts`,
  `idx/sharing.ts`, `idx/migration-handoff.ts`, `idx/drive.ts`
- `packages/index-client/src/client.ts` and `types.ts`, `packages/index-app/src/move-doors.ts`, `archive-doors.ts` (an
  agent's door on a move and an archive)
- `liveworkspace/docs/specs/004-index/one-explorer-contracts.md`, `blueprints/index.md`

### (e) `packages/explorer`

- `exp/types.ts`, `exp/explorer/explorer-props.ts`, `context.tsx`, `Explorer.tsx`, `exp/panel/ExplorerPanel.tsx`, `exp/index.ts`
- `exp/teams/NewTeamDialog.tsx`, `exp/explorer/Sidebar.tsx`, `InvitesPane.tsx`, `OpenDialog.tsx`, `TeamInvitationsInbox.tsx`,
  `exp/organisations/OrganisationPage.tsx`
- `exp/explorer/space-tabs/SpacePage.tsx`, `exp/explorer/TeamPane.tsx`, `exp/teams/page/TeamView.tsx`
- `exp/explorer/space-dash/SpaceDashboard.tsx`, `exp/explorer/audit/AuditToolbar.tsx`
- `exp/data/useItemActions.ts` (its three `Team` reports go)
- `liveworkspace/docs/specs/004-index/one-explorer.md` ("Telemetry")

### (f) Each app

- `lib/explorer-organise.ts` in livediagram, liveplanner and livehuddle (`apps/editor`), livedesign and livesites
  (`apps/live`), `packages/document-editor/src/lib/explorer-organise.ts`, `livemanage/apps/editor/lib/explorer-host.ts`
- `app/new/page.tsx` in the seven apps with the line (section 1, Files)
- Each app's `components/panels/Explorer.tsx` and, where there is one, `app/embed/workbench/ExplorerHost.tsx` (pass the new report on)

The subscription service changes for `PlanChanged` alone, and could follow later.

### What can be built without touching (c), (d) or (e)

| Part | On its own? |
| --- | --- |
| (a) contract and ingest | **Yes.** It takes events nobody sends yet |
| (b) the Spaces tab and its figures | **Yes**, against made-up data, but it would ship empty and its own guard test would fail with no sender. Keep it on the branch |
| (b) privacy and help words | Write them now. **Ship only with (c)**, or they would say what isn't true |
| (f) livemanage's missing noun, the missing `Folder·Renamed` case | **Yes**, small fixes to today's counts |
| (b) livesites' noun in `siteTrack` | **Yes**, one line for each of three cases |
| (f) taking the old `Team` lines out | No. With (c) and (d), or a gap opens |
| The rest | Waits for the open space work |

AGENTS.md asks for one PR for one piece of work, so this table is for the order of commits. With no migration, secret or
new infrastructure, the PR would not need the owner's `not-ready`.

## 11. Open choices

| # | Choice | Recommendation | Why |
| --- | --- | --- | --- |
| 1 | Does the opt-out now cover server counts of spaces? | **Yes, for `Space` events only** | The card says it is required. Sign-ups and the rest stay as the policy says. The words must name the difference |
| 2 | Are opted-out people's spaces in the totals? | **In the plain totals, out of What Happens Next** | A total with holes answers "how many exist" wrongly. The other follows a space over time, which is closer to watching someone |
| 3 | Replace `Team·*` or keep both? | **Replace** | Both would count each action twice and keep the split the card wants gone. The cost is the old charts' last 60 days |
| 4 | Do file events cover a person's own space? | **No** | Nearly every file starts there, so it would drown the shared ones. Tabs and totals still cover own spaces |
| 5 | Does the index report through accounts, or itself? | **Through accounts** | No new secret or binding, and the opt-out is read in one place. The cost is one background call for each file action in a shared space |
| 6 | Archive and restore of a space | **Leave out** | The feature doesn't exist, and a chart with no sender fails the tests. Add both events with the feature |
| 7 | Ownership passed on | **`RoleChanged·ToAdmin`** | There is no owner. Calling it ownership would be untrue |
| 8 | Store the What Happens Next figures daily? | **Not at first** | It needs a migration. Start with today's answer and add the table if people ask for the trend |
| 9 | The totals route: public, or given to the telemetry service? | **Public on accounts, cached** | The Forum's count does it. The telemetry service holds only events, and keeping it so is simpler |
| 10 | Count the converted My Works as made? | **No** | It would show a jump that no person made. Say on the page that Spaces Now includes them |
| 11 | Is the floor 20? | **Yes** | It is the one number already used here |
| 12 | Count a guest's own space? | **Not as an event** | The server can't know a guest's choice. Keep guests' spaces apart in the totals too: their ids start `my_guest_` |
| 13 | Fix the small wrong counts first? | **Only the livesites noun and the editors' folder rename** | The rest go away with the old events |
