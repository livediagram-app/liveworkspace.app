# Subscription

Status: being built, local only (owner's direction, 2026-11-20). Billing is the mock, with Stripe (Managed Payments) built and not yet tried against Stripe.

## What

liveworkspace's hosted service has two tiers, **Free** and **Pro**, and **every space is one or the other** (Thomas,
Work Tracker 2069). Everything a person makes lives in a space: **My Work**, the space each account has from sign-up,
and every space they make or join. A tier sets the limits of a handful of features across the apps, and how many people
a space holds. Almost everything works on Free, with smaller limits; a few features are Pro's alone (Publish to the
Web, Public Roadmaps, Subscribe to Calendar, Custom Domains, Google Drive Sync and Diagrams Kept in GitHub: "Pro's features" below).

- **Free** holds up to **5 members**. **Pro** is **£6 a member a month**, with no minimum and no most.
- **Each space pays for its own members.** Someone in two Pro spaces is paid for in both, unless an
  [organisation](#organisations) pays for them, which pays for each person once.
- Every limit is the space's, over everything it owns in every app: none is per item (owner, 2026-11-22).

**My Work** is what this page calls a person's own space until their account is converted. From then on it is an ordinary
space, made for them, and every rule here for "another space" is its rule
([A person's own space](../003-accounts/own-space.md), and [below](#a-persons-own-space)).

In code and in this spec a **team** is a space other than My Work; the word is never shown. A row or an answer from
before the two tiers may still hold the tier `team`: it is read as `pro` everywhere, and never written.

The settings category and every label say **Subscription**, never "Pro plan": a plan is a liveplanner item.

## The flag

Pro is **off by default**. A self-hoster who sets nothing gets no Pro badge, no Subscription settings, no pricing
page, no upgrade prompts and no tier limits: every app behaves exactly as it did before Pro existed, and no app
calls the subscription Worker, which need not be deployed.

- Workers read the var `PRO_ENABLED`. `true`, `1` or `on` (any case) is on; anything else, or unset, is off.
- Browser builds read `NEXT_PUBLIC_PRO_ENABLED` with the same rule, so a page built with it off renders no Pro UI and
  makes no subscription request.
- The Worker var is the one that counts. A browser build with the flag on against Workers with it off shows Free
  everywhere and limits nothing.
- Each Worker reads its own flag, so the subscription Worker can be on while the apps are off: it answers, and no
  app asks it.
- Our own deploys switch it per environment, every Worker and every page together (`PRO_ON` in
  `.github/scripts/deploy-group.mjs`): on for staging and production (production since 2026-11-30, billing through the live Stripe account). Every
  `wrangler.toml` and `.env.example` keeps it off, so a fork that deploys its own way stays off.

With the flag off the limits that existed before Pro stay as they were (1,000 automation runs a day, 50 rules,
10 MB images, 10 minute walkthroughs, five snapshots and so on). They are safety caps, not tiers. They are the
**legacy** values below.

## Who pays for an item

Usage is charged to the item's **owner**, never to the person acting.

- An item in My Work is its owner's, whoever made it there. It gets My Work's tier: Pro if that person subscribes it,
  otherwise Free.
- An item in another space is that space's, at its tier. Being on Pro in one space never applies to another's items.
- A collaborator on a shared item spends the owner's limits at the owner's tier. Nothing counts against the
  collaborator's own account.
- Only the owner (for a space other than My Work, one of its admins) is offered an upgrade. Anyone else who meets a limit is told the
  limit was reached and nothing more. A member who is not an admin sees **Ask an Admin**. My Work's
  only payer is its owner, so a member of someone's My Work asks them.

Whether a person or a team subscribes is shown only to that person or that team's members. A collaborator is told
the limits they meet by the item's own app, and never the owner's tier.

An owner is written as a scope. An item names **the space it is in**: `t:<teamId>`, or `t:my_<accountId>` for one that
names no team. `p:<accountId>` is a **person**, and means whichever space is their own now (AI with no file open, their
own calendar feed). An answer names the owner by whichever it was asked for.

**A guest's item.** An item whose owner has no account (someone who has not signed in yet), or that is in a guest's space
(`my_guest_…`), whatever team it names, has nobody to charge. The service refuses a guest's scope by either name. One
rule holds in every app, from one helper (`itemPayer` in `@liveworkspace/subscription`):

- It gets **Free's limits**, held to that one item, since there is no account to count them against: Public Roadmaps and Public Knowledgebases, which Free
  does not include, are refused there. The monthly counts (Automation Runs, Email to Board, Form
  Responses) are not counted for it: the fixed per-item bounds (1,000 runs a day, the hourly form and email caps)
  are all it has.
- It is **never sent to the subscription service**: no entitlement is read for it, nothing is spent, no gauge is
  added and no count is reported. A guest id is made by a browser, so a scope built from one would give every fresh
  guest an allowance and a meter of its own.
- **Call Minutes** for a guest's Space are counted by the Space's own room, against Free's monthly figure for that
  one Space.
- **AI Credits** are not counted for it: the caps that existed before Pro (livediagram's reads a day, liveplanner's
  AI steps a day per plan) are all it has.
- **A person without an account is never charged to an owner for AI** either: a signed-out visitor's photo read in
  livediagram spends nobody's credit, whatever they read into, and a Space counts at most ten people without an
  account in any one minute ([call-minutes.md](../../../../livehuddle/docs/specs/012-collaboration/call-minutes.md)
  "What counts"). A share link is never a way to spend its owner's month unbounded.
- **Nobody is offered an upgrade** there. Where a limit is met the notice says to sign in to keep the item, which
  makes it the person's own.
- An item whose head names no owner at all is not counted anywhere.

**What a collaborator is told.** An owner's scope is their account or team id, and their numbers are their usage:

- The **owner's scope** is sent only to a signed-in caller, who needs it to ask which action they may take (Upgrade,
  Ask an Admin, or nothing). A signed-out visitor is never sent it.
- The **owner's numbers** (what is used of a limit that is theirs over everything they own, and that limit: every
  limit in "Tiers and limits") are sent only to the owner or a member of the owning team.
- Everyone else, a signed-out visitor included, gets the **state** alone: what is paused and until when. Nothing
  that goes to everyone at once (a room's broadcast) carries an owner or a number.
- Anyone else who meets a limit inside an item (a rule refused, a run skipped, a form closed for the month) is told
  what happened and when it starts again, never what the owner has used. The fixed per-item bounds (1,000 runs a
  day, 50 rules, the hourly caps) are the item's own and told to anyone who may use that part of it.

**Pictures and walkthroughs are the uploader's.** A picture lives in the gallery of whoever uploaded it, and a
walkthrough belongs to whoever recorded it, in every app, so their storage counts against that person, not the item.

- **What they keep is their own tier's, always.** File Storage and Walkthroughs Stored follow the uploader's own
  tier, whatever item the upload is for. A guest is Free. A grant on someone else's item never makes a person's own
  gallery bigger: it would be theirs to fill in every app, charged to nobody.
- **What one upload may be is the better of two tiers.** Walkthrough Length is the larger of the uploader's own and,
  when the upload is for an item, that item's owner's: a Free person working in a Pro space's item records thirty
  minutes there, and a Pro person keeps their own in a Free owner's item. A picture's own 25 MB ceiling is weighed the
  same way, but it is the same on every tier (owner, 2026-11-23: no point gating Pro on it), so nothing is lent.
- **Only someone who may add to the item is lent its owner's limit:** an Editor or a Participant, by the owner's or
  team's own grant or by a share link the owner made at that level. A Viewer is lent nothing, and so is anyone who
  came by a Community post's public link, which only ever views. An item in the Trash lends nothing.
- The offer at File Storage or Walkthroughs Stored is for the uploader's own account. The offer at Walkthrough
  Length is for whichever tier set it. Largest File and a picture's own ceiling make no offer: no tier takes more.
- **Walkthrough Length is also weighed.** The service cannot time a recording, so it holds the media to the bytes
  that length makes ([walkthroughs.md](../006-media/walkthroughs.md) "Length, checked by size").

## Tiers and limits

A limit of "none" means unlimited. Days are UTC days and months are UTC calendar months.

| Limit                              | Legacy (flag off)  | Free         | Pro                    |
| ---------------------------------- | ------------------ | ------------ | ---------------------- |
| Members in a Space                 | 200                | 5            | none                   |
| Automation Runs, a month           | not counted        | 250          | 2,000 a member, pooled |
| Email to Board, a month            | not counted        | 100          | none                   |
| Form Responses, a month            | not counted        | 100          | 500 a member, pooled   |
| Public Roadmaps                    | not counted        | not included | none                   |
| Public Knowledgebases              | not counted        | not included | none                   |
| Subscribe to Calendar              | included           | not included | included               |
| Reader Insights                    | 180 days           | last 7 days  | 180 days               |
| Google Drive Sync                  | included           | not included | included               |
| Diagrams Kept in GitHub            | included           | not included | included               |
| Custom Domains                     | included           | not included | included               |
| AI Credits, a month                | not counted        | 50           | 300 a member, pooled   |
| File Storage                       | 1 GiB              | 500 MB       | 5 GB a member, pooled  |
| Largest File                       | 50 MB              | 50 MB        | 50 MB                  |
| Version History and Snapshots kept | 30 days, five kept | 7 days       | none                   |
| Trash                              | 30 days            | 7 days       | 30 days                |
| Walkthrough Length                 | 10 minutes         | 5 min        | 30 min                 |
| Walkthroughs Stored                | 50                 | 5            | 250 a person           |
| Call Minutes, a month              | not counted        | 1,000        | 2,000 a member, pooled |
| AI Knowledge History               | 90 days            | 30 days      | 1 year                 |
| Bring Your Own AI                  | free               | free         | free                   |

- **Members in a Space** (Thomas, Work Tracker 2069): a Free space holds 5, its joined members and the invitations
  waiting for an answer together, so five invited people can all join. Accounts enforces it, asking this service for the
  space's tier ([accounts.md](../003-accounts/accounts.md#how-many-people-a-space-holds)). A Free space already over 5
  keeps everyone and their work, and can add nobody until it is Pro or has fewer than 5; so does a Pro space that goes
  back to Free.
- **Account-wide** (owner, 2026-11-22): every count is the owner's over everything they own in every app, never an
  item's. **Automation Runs** counts each run that does something (a No Match costs nothing) and each message a run
  sends through a connection (Slack, Teams, Send to Webhook), so Free's 250 cover what Webhook Deliveries counted
  before.
- **What Pro changes:** Pro makes room for more people and raises the limits on what costs us to run (AI credits, runs,
  responses, storage, recording, calls). Email to Board and the public pages it opens (Public Roadmaps and Public
  Knowledgebases, which Free does not include) are unlimited on Pro. A space's pages over all its knowledgebases are
  not limited on any tier; one knowledgebase's 500 pages is a fixed bound, as before Pro.
- **Automation rules are not limited on any tier** (Thomas, Work Tracker 2069): the runs are the gate. The 50 rules one
  item holds is a fixed bound, below.
- **Fixed per-item bounds** stay on every tier, beside the account's counts and never on the pricing page: 1,000 runs
  a day and 50 rules an item (the legacy caps), the pages one knowledgebase holds, and the hourly form and email
  caps. They are abuse bounds, and their refusals carry no upgrade.
- **Per member, pooled:** the space's limit is the per-member figure times its seats, shared by everyone in it. Seats are
  its joined members, never fewer than 1 and with no most: a Pro My Work nobody else is in has one, and a space of 300
  has 300. **File Storage** pools too: one seat keeps 5 GB, three 15 GB, ten 50 GB. Storage is bytes only, never a
  count of files. A space that holds more than its pool (fewer seats, or a larger figure it had before) keeps every
  file and picture; only new uploads wait until it is under.
- **File Storage** is one pool for the files uploaded to the Explorer and the pictures added in every app. Its key is
  `imageStorageBytes`, the name it is stored under, sent as and read by every deployed Worker and page, so the key keeps
  that name while every screen says File Storage.
- **Largest File** (`fileMaxBytes`) is the most one uploaded file may be: 50 MB (50 x 1,024 x 1,024 bytes) on every tier.
  Settings, Subscription lists it as "50 MB" with nothing about Pro beside it, since Pro gives no more. An answer
  from a service deployed before it had the limit has none, and the reader fills in its own 50 MB.
- **A picture's own ceiling** (`imageMaxBytes`) is 25 MB on every tier, and 10 MB with Pro off. A picture put straight on
  a canvas goes through a Worker that holds it in memory, so it stays below Largest File. It is a technical limit: no
  list of limits shows it, and the notice at it speaks of images alone ("This Image Is Over 25 MB").
- **Bring Your Own AI** is free on every tier (owner, 2026-11-22): a space's own Claude or OpenAI key, set in My Work
  or another space, runs the AI that takes one, in every app, and spends no AI credits. An automation rule's AI steps
  always use the built-in AI and spend credits (018-automations "Which AI"), and the row's note says so.
- **An AI operation costs what its work does** ("What an AI operation costs" below): most cost one credit, the
  heavier ones more, and every screen says the cost before anyone starts the operation.
- **liveknowledge's built-in AI** (owner, 2026-11-22) stays on every tier: with Pro on, each built-in question,
  conflict check, page draft or setup suggestion spends the owner's AI credits, and a space's own key spends none
  (liveknowledge/docs/specs/030-knowledgebase/tiers.md).
- **Public Roadmaps and Public Knowledgebases are Pro's** (owner, 2026-12-06): Free publishes none, Pro any
  number. Each is still counted as a gauge, so a Free owner's Publish is refused with the offer; one
  published while it was Free's 1 keeps answering ("An owner over a new limit keeps what they have"). The comparison
  reads "Not included" for Free (liveknowledge/docs/specs/030-knowledgebase/publishing.md "Tiers",
  liveplanner/docs/specs/026-plan/public-roadmap.md "Tiers").
- **Subscribe to Calendar is Pro's** (owner, 2026-12-10, Work Tracker 1666: "Subscribe to Calendar should be a Pro
  Tier option, not available for free accounts"): liveplanner's calendar feeds, a plan's and My Work's, are
  `calendarFeeds` in the limits, a yes or no rather than a count: Free has none, Pro has them. A plan's
  feed follows the plan's owner (its space's tier, as Publish to the Web does), the My Work feed My Work's own. The server decides it from the entitlement, never the browser: making a feed on Free is
  refused, and a feed made earlier is **paused** while its owner is on Free: its link answers a valid, empty calendar
  (its name kept, no events), so a calendar app polling it shows nothing and raises no error. Nothing is deleted: the
  feed, its link and its options are kept, and it answers in full again as soon as the owner has Pro. A guest's plan
  has Free's none. The comparison reads "Not included" for Free and "Included" for Pro
  ([calendar-feed.md](../../../../liveplanner/docs/specs/026-plan/calendar-feed.md) "Tiers").
- **Reader Insights: the last 7 days on every tier, longer on Pro** (Thomas, 2026-12-18, Work Tracker 1933; 2026-12-19,
  Work Tracker 1971: "Maybe reader insights is free for 7 days but longer requires pro"): livedocuments' Reader
  Insights, who opened a shared document and how far they read, records and shows the last 7 days on every tier, and
  Free keeps an open only those 7 days. Its longer history, the 30 Days and All Time ranges and 180 days of keeping,
  is `readerInsights` in the limits, a yes or no: Free has none, Pro has it. It follows the
  document's owner (its space's tier) for the owner and every Editor alike, decided on the
  server from the entitlement: the api refuses a longer range on Free. Upgrading starts 180 days of keeping from then
  on (nothing older to reveal); downgrading deletes nothing, and opens recorded on Pro keep to their 180 days, hidden
  past the last 7 days until Pro is back. The comparison reads "Last 7 days" for Free and "180 days" for Pro, the row's own words for a yes or no that Free has part of (`tierWords`)
  ([reader-insights.md](../../../../livedocuments/docs/specs/012-collaboration/reader-insights.md) "Tiers").
- **Google Drive Sync is Pro's, for every space** (Thomas, Work Tracker 2069): copying a space's work to Google Drive
  ([drive.md](../005-drive/drive.md#pro)), My Work's included, is `driveSync` in the limits, a yes or no as Subscribe to
  Calendar is. The server decides it from the space's entitlement, which the index reads for the Drive service:
  connecting is refused on Free, and a sync connected before is **paused** while its space is on Free: nothing more is
  written to Drive, nothing in the folder is deleted or binned, the connection and folder are kept, and it catches up as
  soon as the space has Pro. A My Work that was syncing on Free before this pauses the same way and says why.
- **Diagrams Kept in GitHub are Pro's** (Thomas, 2026-12-31): a repository in charge of a livediagram diagram, which then
  locks and changes by pull request ([github-diagrams.md](../../../../livediagram/docs/specs/027-repositories/github-diagrams.md#pro)),
  is `githubDiagrams` in the limits, a yes or no as Google Drive Sync is. It follows the diagram's owner (its space's tier),
  never who connected GitHub. Connecting a repository is refused from a space on Free, with Upgrade to Pro in Connect's place
  (Work Tracker 2163); linking one and syncing copies one way stays free. A diagram in a Free space doesn't lock, and one that was locked unlocks and stays as it is when
  its space moves to Free: the connection is kept, and it locks again once the space has Pro. A service that can't say changes nothing.
- **Custom Domains are Pro's** (livesites, build plan step 10): a published site served at the owner's own domain
  (Cloudflare for SaaS custom hostnames) is `customDomains` in the limits, a yes or no as Subscribe to Calendar is:
  Free has none, Pro has them. It follows the site's owner (its space's tier),
  decided on the server from the entitlement: adding a domain is refused on Free. A domain added while the owner had
  Pro keeps serving when they move to Free (nothing is deleted because a tier changed); only adding one is refused.
  The free `<name>.livesites.app` address is every tier's. With Pro off a deployment that has custom domains set up has
  them for every site ([custom-domains.md](../../../../livesites/docs/specs/040-publishing/custom-domains.md)).
- **Performance Reviews in livemanage**: Free holds 2 performance reviews in one person's file (`personReviews`), which the
  comparison says as "2 for each person"; Pro has any number. It follows the file's owner (its space's tier), decided on the
  server. A downgrade deletes nothing: reviews past the limit stay, and only starting another waits
  ([limits.md](../../../../livemanage/docs/specs/013-workspace/limits.md)).
- **A rating scale of your own in livemanage is free on every tier** (owner, 2027-01-02) and is no limit. It was Pro's, as
  `ownRatingScale`: the service still answers that key as `true` on every tier, so an app deployed or a page opened before
  then allows it too. Nothing built since reads it, and a request for Pro naming it is taken as naming no limit.
- **Pro's features**, the ones Free has none of: Public Roadmaps, Public Knowledgebases (Publish to the Web),
  Subscribe to Calendar, Custom Domains, Google Drive Sync and Diagrams Kept in GitHub. Everything else works on every tier, with the limits
  above (Reader Insights with its last 7 days).
- **With Pro on, AI credits are the limit people meet** (Work Tracker 1588): a built-in AI operation that spends
  credits meets its month's credits first, never a fixed daily cap. Its daily caps become abuse ceilings, set so a
  Pro month of credits can be spent ("Credits first, ceilings behind" below). The hourly caps, and the caps that
  hold on every path (a key's too), stay as they are. With Pro off the daily caps and their words are as they were.
- **A call minute** is one person in a call for one minute. Nobody limits how many people join a call.
- **Largest File**, a picture's own ceiling and the hourly form and email caps stay in force beside the tier limits.
- A space over a new limit keeps what it has: nothing is ever deleted because a tier changed, except history older than
  the tier keeps. What it can't do is add more until it is under.
- **Snapshots** keep the latest five for 7 days each on Free and the latest 50 with no age limit on Pro
  ([snapshots.md](../014-snapshots/snapshots.md)). While an item's owner's tier cannot be learnt, five are kept
  and nothing is dropped for its age. **Version History** (livedocuments) keeps automatic versions
  for 7 days on Free and with no age limit on Pro, where a tab still keeps at most 500 versions and
  64 MiB as a safety cap; named versions are never pruned. Both follow the item's owner's tier.
- **Trash** (owner, Work Tracker 1582) keeps a deleted item 7 days on Free and 30 on Pro, by the
  tier of the space it was deleted from. Its date is set when
  it goes in and is only ever moved later: an upgrade moves what is already in the Trash out to 30 days, a downgrade
  shortens nothing already there, and a tier that cannot be learnt keeps 30 days
  ([one-explorer-contracts.md](../004-index/one-explorer-contracts.md) "How long the Trash keeps an item").
- **Walkthrough Length** on Pro is recorded at a lower video bit rate, so thirty minutes fits one upload
  ([walkthroughs.md](../006-media/walkthroughs.md) "Thirty minutes in one upload"). **Walkthroughs Stored** counts a
  person's own, in every app (250 on Pro, owner 2026-12-06, with no size cap beside it); an item still takes at
  most 50.
- GitHub in automations is free on every tier. Automation runs are the gate.

### What an AI operation costs

Owner, 2026-11-22: an operation that asks more of the model costs more credits, and the person sees the cost before
they start it, so they can choose. A cost is fixed by the most work the operation can do (what the model may be
handed and write), never by what one run happened to use, so it is known before the model is called. The servers
spend these amounts and the screens say them from one table (`AI_CREDIT_COSTS` in `@liveworkspace/subscription`).

| Operation                                              | Credits              | Its work, at most                                   |
| ------------------------------------------------------ | -------------------- | --------------------------------------------------- |
| liveknowledge: Ask a question, Draft a Page (built-in) | 1                    | 8,000 tokens of passages read, 2,000 written        |
| liveknowledge: a conflict check after an edit          | 1                    | five pairs of passages, 2,000 tokens written        |
| liveknowledge: Describe to Set Up (built-in)           | 2                    | 4,000 tokens written; a second ask, if needed, free |
| liveknowledge: Describe Structure (built-in)           | 1                    | 2,000 tokens written; a second ask, if needed, free |
| liveknowledge: Send to Diagram (built-in)              | 1                    | 3,000 tokens written; a second ask, if needed, free |
| Automations: one run of a Summarise step               | 1                    | 300 tokens written                                  |
| Automations: Describe a Rule                           | 1                    | 1,500 tokens written                                |
| liveplanner: Describe a Plan, Describe a Form          | 1                    | 2,000 tokens written                                |
| livediagram: read a photo's notes                      | 1 for every 24 notes | six notes a request, 2,000 tokens written a request |
| Ask AI in any app's Tools (built-in)                   | 1                    | 24,000 characters of passages read, 2,000 written   |
| Send to Knowledge Base: a selection's summary          | 1                    | 12,000 characters of items read, 1,500 written      |
| livedocuments: Describe a Page (built-in)              | 1                    | three asks at most, 2,000 tokens written each       |
| livedocuments: Describe a Document (built-in)          | 1 a step             | a step: the outline, a row again, or one page       |
| livedocuments: AI on selected text (built-in)          | 1                    | two asks at most, 4,000 tokens written each         |
| livediagram: Draw with AI (built-in)                   | 2                    | three asks at most, 2,000 tokens written each       |
| livediagram: Diagram Check's Write with AI (built-in)  | 1                    | one picture or the tab's outline, 300 written       |
| livemanage: a draft or Generate With AI (built-in)     | 1                    | 12,000 characters of notes or records read          |

- **Said before, in the words the operation's own screen uses:** "Uses 2 AI credits" beside the button that starts
  it, "Each run of this step uses 1 AI credit." in a step's panel, and for a photo, "Read 60 notes with AI · Uses 3
  AI credits" beside reading them on this device, which uses none.
- **An operation that starts itself** (a conflict check, an automation's run) says its cost where it is set up, and
  is never more than the table says.
- **A refused spend costs nothing**, and an operation the model then fails is not given back (each app's own
  caps bound retries).
  Send to Knowledge Base's summary is an exception (Work Tracker 1425: "charge only on a successful summary"):
  its credit is spent after the model answers, so a failed summary costs nothing, and a month used up meanwhile
  refuses the summary rather than lend it ([send-to-knowledge.md](../004-index/send-to-knowledge.md#the-summary)).
  livedocuments' Describe a Page is paid the same way, after its words are in hand
  ([describe-a-page.md](../../../../livedocuments/docs/specs/007-editor/describe-a-page.md#which-ai-makes-it)), and so is
  each step of Describe a Document
  ([describe-a-document.md](../../../../livedocuments/docs/specs/007-editor/describe-a-document.md#which-ai-makes-it-and-what-it-costs))
  and livediagram's Draw with AI, once a draft has passed its quality gate
  ([ai-drawing.md](../../../../livediagram/docs/specs/024-agents/ai-drawing.md#which-ai-draws-it-and-what-it-costs)).
- **Ask AI** (owner's open choice, decided 2026-11-23 in Work Tracker 1391; the owner may overturn it) costs 1
  credit, as liveknowledge's Ask does: on built-in AI the model writes at most 2,000 tokens (`BUILT_IN_MAX_TOKENS`
  caps Ask's 8,000, which is room for a key's model, and a key spends no credits), and it reads at most 24,000
  characters of passages and the earlier turns. The **item's owner pays** (the team for a team's item) for an Editor
  or a Participant, as every other limit does; a **Viewer is lent nothing** and spends their own; a guest's item
  spends nobody's. People who are not the owner or the owning team charge at most 20 questions a day to one item.
  Ask's 30 built-in questions a person a day hold only with Pro off; with it on they are an abuse ceiling
  ([Ask AI](../020-ask/ask.md) "AI credits").

### Credits first, ceilings behind

Owner, 2026-12-05 (Work Tracker 1588): with Pro on, a person on Free or Pro meets their month's AI credits, never
"today's 10". Every built-in operation in the table above spends its credits, and the fixed daily caps that came
before Pro become **abuse ceilings**: bounds no one meets in normal use, there so a fault (the subscription service
out of reach, which lets a spend through unmetered) or a script cannot run built-in AI without end.

- **The ceilings** (`BUILT_IN_CEILING_PER_PERSON_PER_DAY` and `BUILT_IN_CEILING_PER_ITEM_PER_DAY` in
  `@liveworkspace/subscription`): a cap per person a day is lifted to 1,500, a whole month of credits for a space of
  five, and a cap per item a day (a knowledgebase's built-in questions, a plan's or a huddle's AI steps and rule
  drafts) to 3,000, a month for a space of ten. Neither follows a space's seats: they bound a fault, not a plan. A cap
  already higher stays.
- **Only where credits are spent.** A ceiling replaces a cap only when the operation spends someone's credits: Pro
  on, built-in AI, and an item with a payer. A guest's item, which spends nobody's, keeps the daily cap, and with
  Pro off every cap is as it was.
- **A key spends nothing and meets no built-in cap**, as before: the caps and ceilings count built-in AI alone.
- **The words.** The month used is said as it always is ("This month's AI credits are used."). A ceiling met says
  so without a figure ("Built-in AI has done all it can for you today. Try again tomorrow, or add an AI key to this space."),
  so nobody with credits left is told of today's 10. The quiet line before an operation says its cost in credits
  with Pro on, and the daily allowance with it off.
- **Public copy says credits** (Work Tracker 1954). Every marketing site, help article and comparison that states a
  built-in AI limit says monthly AI credits with the Free and Pro allowances (50, and 300 a member, read from `tiers.ts`, never
  retyped: marketing sites take them from `@liveworkspace/marketing-site` `lib/ai-credits-words.ts`). A daily cap is
  named, where at all, as an abuse ceiling or as what a deployment with Pro off keeps. Each marketing site's
  `ai-credits-copy.test.ts` fails on "daily limits", "daily allowance" or "N questions a day" in its landing copy
  and FAQ while Pro is on.

## Price

Monthly only, no annual price. Pro is £6 a member a month. There is no minimum: a space of 1 is charged for 1, and a
space of 2 for 2, at the checkout and on every bill after it.

Every price shown comes from the subscription Worker, in the visitor's currency:

- The Worker maps the visitor's country (Cloudflare's `cf.country`) to a currency and falls back to GBP.
- Each currency has its own set amount, a round local figure, never a live conversion.
- A subscriber is shown the currency their subscription was taken in, wherever they are.
- The browser formats the amount for the visitor's locale with `Intl.NumberFormat`.

| Currency | Pro, a member |
| -------- | ------------- |
| GBP      | 6             |
| USD      | 8             |
| EUR      | 7             |
| CAD      | 11            |
| AUD      | 12            |

At Stripe, Pro is one Price holding these per-currency amounts, so the page and the charge match.

## The subscription Worker

`apps/subscription` is the one place a subscription is read or written. It has its own D1 database. No app keeps
its own copy of who is subscribed.

- **A person's browser** (the site and every app) reads its own subscription, usage and teams, and starts a checkout
  or opens the billing portal, with the account's access token. That token is the one the page already holds: on
  liveworkspace.app the site's, and on an app's address (the Explorer each app serves at `/explorer`, an editor's
  Settings) that app's, addressed to that app's API. So the Worker takes a token addressed to **every registered
  app's API**, the same list the index, Drive and the Community keep, in each environment. An app missing from it
  reads as signed out there: no Pro badge, plan or meter shows on that app's address while every other shows them. A
  guard test reads the deployed lists. What a page holds is one person's: when someone else signs in under a page that
  is still open (from another tab, or without a reload), their first answer drops the teams, plans and entered teams
  read for the last person, and what the page still shows is asked again.
- **An app's Worker** asks for an owner's entitlement, spends from a meter and reports gauges, with that app's own
  key, over a service binding. A browser can never call these routes.
- With `PRO_ENABLED` off every route answers 404.

### Entitlement

What an app's Worker gets for an owner: the tier and that tier's limits as numbers, with the pooled limits already
multiplied by the space's seats.

- Every gated feature is checked **on the server**, from the entitlement the app's Worker fetched. No request from a
  browser carries a tier, and no limit is enforced in the browser alone. The browser's meters and prompts only show
  what the server decided.
- An app caches an entitlement for 60 seconds. If the subscription Worker cannot be reached it uses the last answer
  it had, for up to a day, and otherwise Free.
- **Out of reach is not refused.** When the subscription Worker cannot be reached (no answer in time, a failure on the
  way, an error of its own), a spend or a gauge add is allowed and nothing is counted: an outage never stops
  anyone's work. When it answers and **refuses the request** (a wrong or rotated key, a request it will not take),
  nothing is allowed: the spend or add is refused, the owner is treated as Free and the last answer is not used, and
  the refusal is logged. Nothing that deletes (snapshot and version history) acts on either: it waits for an answer.
  A person is then told the thing could not be checked, never that a limit was reached, and is offered no upgrade.
- **An app with Pro on and no key** asks nothing: every owner is Free, and everything is allowed at Free's numbers
  without being counted.

### States

| State        | Meaning                                                                                              | Tier while in it |
| ------------ | ---------------------------------------------------------------------------------------------------- | ---------------- |
| `active`     | Paid and renewing. Stays Pro for up to **3 days** past the period's end while the renewal is settled | Pro              |
| `cancelling` | Cancelled. Pro until the period ends, exactly                                                        | Pro              |
| `past_due`   | A renewal failed. Pro until the **later** of the paid period's end and 7 days from the failure       | Pro              |
| `ended`      | The period ended after a cancel, grace ran out, or no renewal came                                   | Free             |

- **"Renews" means renews.** A subscription shown as renewing on a date never quietly ends on it. The billing
  provider says, within hours of the period ending, that the renewal was paid (the period moves on a month) or
  failed (grace starts). Until it says, and for no more than 3 days, the subscription stays `active` and Pro. If
  nothing is heard in that time it ends.
- **A renewal keeps its day of the month.** A subscription taken on the 31st renews on the 28th of February and the
  31st of March: a short month never moves the day for good.
- **A renewal is only taken near the period's end** (from 3 days before it), so months never stack.
- **Grace never ends Pro early.** Grace is 7 days from the failed renewal, and Pro lasts until the later of that and
  the end of the period already paid for. The day shown, in Settings and on the billing page, is that later day.
- **Cancel works while past due.** Pro then ends on the day it would have ended anyway (the later of the two above),
  nothing more is charged, and Resume goes back to past due, never to paid.

**Messages a rule sends** to Slack, Teams or a webhook are Automation Runs too (owner, 2026-11-22): each message a
run sends through a connection costs one run beside the run's own, spent by the item's room before it hands the
message to the index, which sends what rules tell it and nothing by itself
([webhooks.md](../004-index/webhooks.md)). A connection's Test send costs nothing: the index, which sends it, holds no subscription client, and a test is one
message to the person's own connection. There is no
Webhook Deliveries limit any more: a counter of it left in the service is read by nothing.

Going back to Free deletes nothing at once. Limits apply from then on, and history older than Free keeps is pruned
on its usual sweep.

### Meters

- **Spend meters** live in the Worker, per owner and month: Automation Runs (each run, and each message it sends, spent
  by the item's room), Email to Board, Form Responses, AI Credits and
  Call Minutes. An app's Worker spends before it does the work; the Worker refuses, atomically, once the owner's limit is
  reached.
- **Gauges** are counts the Worker holds per owner: Public Roadmaps (one entry per published roadmap) and Public
  Knowledgebases (one entry per knowledgebase published to the web, keyed by its document id).
- **File Storage and Walkthroughs Stored** are counted by media, live, from the same rows it enforces them on. The
  Worker keeps no copy: when a person reads their usage it asks media for every owner in one call, so the figure
  shown can never drift from the one enforced, whatever changed it (an upload, a delete, a release, a sweep, a
  copy, a guest signing up, an account deleted). If media cannot answer, those two figures are left out.
- **Nothing counts rules.** Automation Rules was a count each item told the Worker until Work Tracker 2069. The Worker
  still answers a `rules` or `pages` count from an api deployed before then with a yes, counting nothing.
- Walkthrough Length is weighed where the media is.

## Billing

Billing sits behind one provider interface, chosen by `BILLING_PROVIDER`: **stripe** in production and on staging
(staging against a Stripe sandbox, which takes test cards), **mock** in development.

**The mock provider never exists in production**, whatever the Worker is configured with: it would give Pro away.
A provider that is named but not fully configured (Stripe without its key, its webhook secret or its Price)
does not exist either: checkout and the portal answer that billing is unavailable, the page says so plainly, and the
mock's own pages are not there.

- **Subscribe** opens the mock checkout: a page that names the tier, the owner, the price and the seats, with
  **Pay and Subscribe** and **Cancel**. Paying makes the subscription `active` for a month.
- **Manage Billing** opens the mock portal: cancel, resume, and test controls that simulate a failed renewal, a
  recovered payment, grace running out, the period ending, a renewal and a change of seats.
- Both pages say **Test Mode** and exist only with the mock provider.
- Starting a checkout closes the space's older one, as Stripe's does, and one paid for a space somebody else has just
  added a card to says so, never that the connection failed.
- The mock behaves as a real provider does: a subscription renews by itself when its period ends (the hourly sweep
  moves it on a month), and the controls are bounded by the same rules (a renewal only near the period's end, seats
  1 or more).

Only its owner may subscribe a My Work not converted yet, or manage its billing, whoever else is in it. Only its admins may subscribe
another space, and only the person whose card pays opens Stripe's billing page. Its other admins have
[our own](#what-the-other-admins-may-do). Who is an admin is asked of accounts **at that
moment**, for the checkout, for the portal and for every change made in the mock portal: a sign-in's word on it can
be fifteen minutes old, and a billing page stays open longer than a role may last. If accounts cannot answer, the
request is refused to be tried again, never let through. Stripe's portal is Stripe's page: it is opened only for
whoever pays and is in the space at that moment, and what it allows (below) is done there without asking again.

### Stripe

There are never card forms of our own: Subscribe opens **Stripe Checkout** and Manage Billing opens **Stripe's
billing portal**, both hosted by Stripe.

**Stripe is the seller.** Checkout runs with Stripe's **Managed Payments**, so Stripe is the merchant of record: it
works out, collects and files VAT and sales tax in every country it covers, handles disputes and fraud, and sends the
receipts and invoices. Every price **includes tax**: £6 is what a member costs, wherever they are. Card statements
read `LINK.COM* LIVEWORKSPACE`.

**Products and Prices.** Pro is one Product with an eligible software tax code, and one monthly Price, charged per
member, whose per-currency amounts are the table in "Price", tax included (`STRIPE_PRICE_PRO`). The amounts stay in the
contract (`PRICES`), so the pricing page never waits on Stripe; a check compares them with Stripe's and fails on any
difference, so the page and the charge always match. Checkout is given the currency the page showed.

**Prices no longer sold.** `STRIPE_PRICE_LEGACY` names Prices (comma separated) that subscriptions may still be on: the
£8 Pro for one person. Such a subscription is Pro like any other and shows what Stripe charges for it, but no checkout
ever sells it. Moving one to the £6 Price is done by hand in Stripe, which this service reads back, amount and all.

**Complimentary Pro.** A row whose provider is `complimentary` is Pro at nothing a member, has no Stripe subscription,
and is never billed, whatever its seats become.

**Checkout.**

- One Stripe customer per space **and person who pays for it**. It is made by their first checkout and kept, so someone
  who subscribes the same space again has its invoices in one place, and nobody ever pays as somebody else's customer
  ([Whose card pays](#whose-card-pays)).
- A first checkout fills in the email of the person starting it, from their sign-in, so they don't type it; someone
  who paid for the space before pays as that customer, with the email it holds.
- An owner has at most one checkout open: starting another expires the last, so paying twice in two tabs can't make
  two subscriptions. Two started at the same moment leave one: the second to be written down expires the other.
- A checkout is for the space's joined members now: 1 for a My Work with nobody else in it.
- Coming back from a paid checkout lands on the page it left with `?subscribed=1`; a cancelled one lands on the page
  without it.
- Stripe Checkout carries no words of ours by its button: Managed Payments refuses `custom_text[submit][message]`.
  So the Terms of Use and Privacy Policy are said on our page, by the button that opens it ("What people see", The
  terms before payment).

**The portal** lets a subscriber cancel (at the period's end), resume, change their card and read their invoices.
It never changes the plan or the seats: seats follow the space's joined members.

**Stripe's word is the truth.** Its webhooks (`checkout.session.completed`, `customer.subscription.created`,
`.updated` and `.deleted`, `invoice.paid`, `invoice.payment_failed`) only say that something changed. For each, the
Worker checks the event's signature, reads the subscription fresh from Stripe and writes the owner's row from it, so
an event that comes twice, late or out of order writes the same thing. Two events handled at once can't leave the older
answer behind: Stripe is read after the owner's row, and the write lands only on that row as it was read, or both are
read again (three times, then `500`, so Stripe sends the event again). The hourly sweep also reads a few subscriptions
it has not heard of in a day, so a missed webhook is put right within a day.

| Stripe says                                    | The state  |
| ---------------------------------------------- | ---------- |
| `active` (or `trialing`)                       | active     |
| `past_due`                                     | past_due   |
| either of those, cancelled at the period's end | cancelling |
| `canceled` or `unpaid`                         | ended      |
| `incomplete`, `incomplete_expired`, `paused`   | not used   |

- Grace is ours: 7 days from the first failed renewal, Pro until the later of that and the period's end, whatever
  Stripe's retries do. Stripe's retries are set to give up after 7 days and cancel. Stripe moves a subscription's
  period on as it bills the renewal, so while it is `past_due` the period it reports is the month not yet paid for:
  the paid period's end is that period's start, and Pro never runs on through the unpaid month.
- A subscription for an owner who already holds a live one (which the one-open-checkout rule makes nearly
  impossible) is cancelled at once and logged, for the owner of the service to refund.
- Seats: when the sweep finds a space's joined members changed, My Work's included, it sets the Stripe subscription's quantity, and
  the change is charged for the rest of the month on the next invoice. The row changes once Stripe has taken it.
- **A subscription set to end bills nothing more**, whoever ended it and why. Stripe would still collect the seat changes
  waiting for the next invoice at the period's end, so they are deleted there; its seats stay as they were paid for until
  it ends; and while a renewal has failed, Stripe's retries of it are switched off. Resume starts seats following members
  again and the retries with them.

**To confirm in Stripe's test mode before going live**, as Stripe's Managed Payments pages do not say: that a
Price's own per-currency amounts are charged as they are rather than converted (Adaptive Pricing is always on with
Managed Payments), that a subscription's quantity can be changed with proration, and that the billing portal works
for these subscriptions.

**Setting up a Stripe account** (staging's sandbox first, then the live account for production): `corepack pnpm --filter
@liveworkspace/subscription-service stripe:setup` makes what is missing and checks the rest, and prints the ids the
Worker's vars take. It makes the Product and its Price (found again by its lookup key), the portal's
configuration and, given `--webhook-url`, the webhook endpoint for the events above. With `--check` it only checks,
failing on any amount or tax setting that differs from "Price". In Stripe's dashboard, by hand: accept the Managed
Payments terms, set the statement descriptor to LIVEWORKSPACE, and set failed-payment retries to end after 7 days by
cancelling the subscription.

### Trying a limit locally

Free's real limits take hours to meet by hand. In development only, the subscription Worker's var `DEV_FREE_LIMITS`
(JSON, for example `{"automationRunsPerMonth":5,"formResponsesPerMonth":3}`) lowers Free's numeric limits, so every limit's
notice can be met in a minute. It is off unless set: `.dev.vars.example` carries it commented out, so a local run
shows Free's real figures (owner, 2026-11-22). Staging and production ignore it. The comparison still shows the real figures; the
meters and notices show what the server enforced.

### A person's own space

What this service keeps for a My Work is kept under `p:<accountId>`. Converting the account
([own-space.md](../003-accounts/own-space.md#converting-the-ones-from-before)) puts all of it under `t:my_<accountId>`: the
subscription, its customers and payers, the month's use, what is published and the requests for Pro.

- **Nobody is charged again and nothing stops.** The subscription is the same one, on the same card, renewing on the same
  day. The rows move in one batch, and every read finds them under one name or the other within its own statement, so
  there is no moment at which the space reads as Free or its use as 0.
- **Whose card pays is written down as it converts**: its owner's. So another admin doesn't find a billing page open to
  them that was hers alone. From then on the rules are [any space's](#whose-card-pays): any admin may subscribe it, only
  whoever pays opens Stripe's billing page, and a payer who leaves is not charged again.
- **Stripe is told after.** The subscription's `metadata.owner`, and its description where that says My Work, are set
  once the rows have moved. One Stripe didn't take is told again by a repeat of the call and by the hourly sweep. Nothing
  waits on it: `p:<accountId>` at Stripe, in an old event or from a checkout opened before, is read as that space.
- **Both names holding something** should not happen, and loses nothing: counts are added, and of two subscriptions the
  one that is live is kept, else the one a card pays for, else the one that lasts longest. If both are paid for, the
  other is set to take no new month, and the log says so for a refund.
- **It can be put back**, use since included. Counts that were added are taken apart again. One paid for by another admin
  is still theirs to leave: their card stops as in any space ([Whose card pays](#whose-card-pays)), and its person pays as a
  customer of their own.
- **What was paid for stays with the space it was paid for.** Someone an admin takes out of the space made for them has a
  new space, on Free; the old one keeps its Pro to the end of the month they paid for.

## When the owner is deleted

When an account is closed, or a team or an organisation is deleted, what it paid for is **cancelled at once** (owner,
2026-12-25): not at the period's end, and deleting is never held up by it, or refused because of it. However it went:
Delete Account (with the teams that close with it), Delete Team, the last member leaving, Delete Organisation, or an
organisation's last team leaving it.

- **At Stripe** the subscription is deleted, with Stripe's defaults: no last invoice and no proration. Nothing is
  refunded by itself; a refund is made by hand in Stripe's dashboard. One in grace (`past_due`) or already set to end
  (`cancelling`) is cancelled too. One already cancelled, or that Stripe no longer has, is done. The row is then
  written from what Stripe holds, as every change is, so it reads `ended`.
- **A covered team's row** only mirrors its organisation's: it ends here and Stripe is not asked. An organisation's
  own going ends its teams' rows with it.
- **Asked, never assumed.** The hourly sweep asks accounts about the owner of every subscription not ended
  (`POST /api/account/internal/owners/gone`), and cancels only on the word `gone`. No answer, an error, an answer that
  makes no sense, or `unknown` cancels nothing, and the owner is asked about again next time.
- **A closed account leaves nothing behind to say so**, so accounts says `gone` of an account whose id is an account's
  and that it no longer has. In case its database is ever the wrong one, or half restored, more than 5 accounts gone at
  once, when they are half or more of the accounts asked about, is not believed: none of them is cancelled and an error
  is logged. Teams and organisations keep the date they were deleted, so theirs go ahead.
- **At once.** Accounts nudges this service right after a deletion (`POST /api/subscription/owners-gone`), so the
  cancel doesn't wait for the hour. The nudge only names owners and is never believed: this service asks accounts about
  each first, so a forged one does nothing. One that is lost costs nothing but the wait for the sweep.
- **Stripe failing** leaves the row as it was and is tried again by the next sweep, until it is done.
- **A person's own space** goes as any space does, by what accounts says of the space. One that closes with its account is
  cancelled, whether or not it was converted. One with other people in it outlives the account: its subscription is not
  cancelled, and the card of whoever left is stopped at the end of the month. A My Work not converted yet that outlives
  its account is converted then. While accounts can't say whether the space is still here, nothing is done.
- **A checkout paid after its owner went** is cancelled the same way, by the next sweep (an organisation's at once,
  when Stripe reports it).

## Whose card pays

A space's subscription is paid by one person's card: whoever took it at the checkout, its **payer** (Thomas, 2026-12-30,
Work Tracker 2083). A My Work's is its owner. The service keeps who that is for each subscription, with the Stripe
customer their card is under (`subscription_payers`).

**Stripe's billing page is the payer's.** Only they open Stripe's portal, where the card, the address and the invoices are,
and only while they are in the space, an admin or not. Its other admins see who pays, by name, and never the card, its
digits, an address or an invoice. A member who neither pays nor is an admin is told nothing of who pays.

### What the other admins may do

Any admin of a space may end what it pays for, or pay for it instead (owner, 2027-01-01, Work Tracker 2079). **Manage
Billing** opens our own page for them, a dialog: the plan, how many people it pays for, what it costs, the day it renews or
ends, and who pays. An organisation's other admins have the same for its subscription.

- **Cancel Pro** sets it to end with the month paid for, as the payer's own cancel does, after asking. The payer's card is not
  charged again, and they may resume in Stripe's page until that day. Another admin can't resume it on the payer's card: they
  pay with their own. Accounts is asked that they are an admin at that moment (`POST /cancel`).
- **Add a Card** while it is still renewing takes over from the payer's card: a checkout of their own, first charged on the day
  the month already paid for ends. The payer's subscription goes on untouched unless that checkout is paid, and is then
  stopped at once, or by the next sweep where Stripe can't be reached. It isn't offered in the 3 hours before a renewal, when
  both cards could be charged for one month. If a renewal slips through all the same, an error is logged for a refund.
- While a payment has failed they may cancel, and add a card once it is set to end.

**The payer is told first.** Every button that starts a checkout says, by it, that any admin can see what it costs, cancel it
or pay instead, and never sees the card (`told_admins` in the metadata). Someone who paid before that was said is emailed by
the hourly sweep, once their space has another admin (or its organisation has), and it takes effect **7 days after**
(`admins_from`). Until then, and whenever the email can't be sent, nothing changes for that subscription: it is asked about
again a day later. A person's own My Work not converted yet is theirs alone to pay for, and none of this applies.

**The payer is told when another admin cancels** (owner, 2027-01-01), a space's or an organisation's: who did, the day Pro ends,
that their card won't be charged again unless it is resumed, and how to resume. Where an organisation takes the space on
next, nothing is said of resuming.

- **Once for each cancel.** Who cancelled is noted before Stripe is asked (`cancelled_by`, `cancelled_at`), and the email is
  claimed and sent once the subscription is set to end. Two admins at once, a repeated request and Stripe's webhooks send
  no second one. Resumed and cancelled again is another cancel.
- **It never holds the cancel up.** It is sent after the answer. When accounts says nobody was sent it, the hourly sweep asks
  again; when no answer came, it may have gone, and is not repeated.
- **Dropped** when there is nothing left to say: resumed, ended, paid by another card, the payer has left (they are sent
  "your card won't be charged again"), or not set to end an hour after it was asked for.
- As every billing email, it goes only to a verified address and can't be turned off.
- Not sent when the payer cancels themselves, or when another admin pays instead.

**When the payer leaves**, their card is not charged again. Leaving is: they leave the space, are removed, or close
their account, **whether or not they are an admin of its organisation** (the owner's decision: whoever leaves or is removed
from the space they pay for is not charged again, for every space). They have left when they had joined it while they
were paying and are not in it now:

| In the space now | Their place in it ended                              | Its organisation's admin | The payer                                   |
| ---------------- | ---------------------------------------------------- | ------------------------ | ------------------------------------------- |
| Joined           | any time, and they came back                         | either                   | is here, and goes on paying                 |
| Not joined       | at or after their payment began                      | either                   | **has left**                                |
| Not joined       | never joined, or it ended before they paid           | yes                      | goes on paying, until they stop being that  |
| Not joined       | never joined, or it ended before they paid           | no                       | **has left**                                |
| Not joined       | there is a record, but not of when they began paying | yes                      | goes on paying, and is listed for the owner |

Someone invited again who hasn't joined yet is not in it. An organisation's own payer leaves when they stop being one of
its admins, as only its admins reach its billing.

**When a payment began** is kept with the payer (`paying_since`): the moment their checkout was opened, which the checkout
writes on the subscription at Stripe (`paying_since` in its metadata), or for one from before that, when Stripe made the
subscription, if the payer is who started it. Both are Stripe's own and stay through a sync, a renewal, a resume and a
replaced card. It is never the day this service first wrote the payer down. Where neither says (a payer set by hand who
didn't start the checkout, one matched by their address), it is kept as not known, and that person is never taken to have
left while they are an admin of the space's organisation.

- **Losing admin while staying a member is not leaving.** They go on paying, still have Manage Billing, and are told on
  the space's row that cancelling there is how to stop.
- **Pro runs to the end of the month already paid for**, exactly as a cancel does. Then the space is on Free, by the usual
  rules, unless another card has been added: it keeps its members and files.
- **Nothing is left that could bill the old card:** no renewal, no proration, no retry, no draft or open invoice.
- **It holds.** The service checks each such subscription again daily until Stripe says it is over. One found renewing (a
  billing page left open, a change made by hand) is stopped again.
- **Coming back does not start it again.** Someone who returns pays only by adding a card, as any admin does. As an
  admin they read that their card paid and won't be charged again.

| The subscription when the payer leaves             | At Stripe                                                                              | Pro                                       |
| -------------------------------------------------- | -------------------------------------------------------------------------------------- | ----------------------------------------- |
| `active`                                           | Set to end with its period; seat changes waiting for an invoice are deleted            | To the end of the month paid for          |
| `cancelling`                                       | The same, already set to end                                                           | The same day as before                    |
| `past_due`                                         | Cancelled now, and the unpaid invoice voided: the month it would pay for is not theirs | To the end of grace, as it would have had |
| Renewing at that moment (its invoice not yet paid) | Cancelled now, and that invoice voided                                                 | 7 days, as after a failed renewal         |
| Seats changed in the last month                    | What was waiting to be charged is deleted. Seats stay as paid for                      | As above                                  |
| `ended`                                            | Nothing                                                                                | Free already                              |
| A checkout of theirs still open                    | Expired. One paid in that moment is stopped like any other, at the end of its month    | As the row says                           |
| The mock's                                         | The mock's own cancel                                                                  | As above                                  |
| Paid for by an organisation                        | Nothing: a member leaving never touches it. Its own payer leaving is the rows above    | As the organisation's                     |

**How it is noticed**, as a gone owner is. Accounts nudges this service right after someone leaves, is removed, loses
admin, stops being an organisation's admin or closes their account (`POST /owners-gone` `{ people }`). The nudge is never
believed: accounts is asked how each payer stands (`POST /api/account/internal/payers/standing`), and only its word
`gone` stops a card. The hourly sweep asks about every payer, so a lost nudge costs an hour. No answer, an error or
`unknown` stops nothing. A space that moves to another organisation, or out of one, is nudged about too, as whoever paid
for it as that organisation's admin may no longer be one of its people. Stripe failing is tried again every hour, and
nobody is told they won't be charged until Stripe has confirmed it.

**The safety stop.** More than 5 people gone at once, when they are half or more of those accounts could answer for, may
be a broken accounts database rather than people leaving, so an error is logged and they are not all believed. But real
leavers must not wait behind it for ever (the first sweep may find many who left long ago). So accounts says of each
whether it holds a **record of the leaving**: their own row in the space, ended after the payment began, or for a closed
account the row it left behind. A database that has lost its people shows no such rows. While the stop is on, those with a
record go through 5 a run, the soonest to renew first, and the rest are held (`held_at`), asked about again each hour, and
listed by `payers:unknown`. A nudge asks about its own people alone, so somebody leaving today is not held up.

**Adding a card.** An admin's Add a Card is a checkout of their own, for the space's members now.

- Pro carries on with no gap, and their **first charge is on the day the month already paid for ends**, never before. In
  that month's last hour it is just over an hour from when the checkout opens, since a checkout stays open for an hour.
  In grace there is no paid month left, so it is charged at once.
- The space's row moves to the new subscription as it is paid for, and the old one runs out unseen. Two admins at once
  make one subscription: starting a checkout expires the one before, and a second paid anyway is cancelled before its
  first charge.
- Seat changes before that first charge are not billed: the charge is for the seats there are on the day.
- They get a **Stripe customer of their own**. The last payer's card, invoices and address are never reachable by them.
  The old customer is kept on record, for refunds and the law, and shown to nobody.
- A space an organisation is about to take on (it paid for itself until now) needs no card, and nobody is asked for one.

**Who is told**, by email through accounts ([accounts.md](../003-accounts/accounts.md#telling-people-about-billing)), each once:

- **The person who left:** what stops, the day the space's Pro ends, and that nothing more will be taken. Someone closing
  their account is told as it closes, as there is no address afterwards.
- **The admins left:** who paid, the day Pro ends, and one button, Add a Card.
- **The admins, once more,** a week before that day. With less than a week left when the payer goes, the first email is
  the only one. None goes once a card is added.

A send whose answer is lost is not repeated: the notice in the app says the same. One accounts **refuses** (this Worker's
OAuth client belongs to an app, or isn't known) was sent to nobody: it is tried again every hour, and the log says which
setting is wrong, as an error.

**Subscriptions from before this was kept.** The sweep works out each one's payer, 20 a run, from what is already held. It
is safe to run again, and never a guess:

1. My Work's is its owner.
2. Otherwise it is whoever started its checkout (`by`, in Stripe's metadata and the row), unless Stripe shows that the
   card was changed after that checkout, since any admin could then change it.
3. With nobody named, it is the one joined member whose address is the Stripe customer's.

One that can't be worked out, or whose likely payer had already left with nothing at Stripe to confirm the card, **keeps
working as before**: any admin opens its billing page. `corepack pnpm --filter @liveworkspace/subscription-service
payers:unknown` lists them, reading only. Setting `payer` to the account's id in that subscription's metadata at Stripe
settles one. The list also has a payer whose start isn't known, settled by setting `paying_since` there too (a day,
`2026-11-03`), and anyone the safety stop holds.

## Organisations

An [organisation](../003-accounts/organisations.md) pays for Pro once, for the spaces it chooses (owner,
2026-12-11, Work Tracker 1540). It sits behind `PRO_ENABLED` like the rest of Pro: with it off the routes below
answer 404, and the organisation's page shows no Billing tab and no Pro switches.

- **One subscription.** The organisation is an owner of its own, `o:<organisationId>`, on Pro at the
  per-member price, paid by one admin's card ([Whose card pays](#whose-card-pays)). Only its admins, as accounts
  has them **at that moment**, subscribe, change which teams get Pro or merge billing, and only the one who pays opens
  the billing portal.
- **Which teams get Pro.** **All teams** (every team in it now and every team made or moved in later) or **Chosen
  teams** (a switch on each row of its Teams table). Kept here (`organisation_billing`, `organisation_teams`).
- **Before it subscribes, nothing is Pro** (Work Tracker 1754). The choice can be made before subscribing, and
  applies once the organisation does: until then, and again once its subscription has ended, `GET /organisation`
  reports every team `covered: false`, with `chosen` saying whether the choice includes it. A team is `covered` only
  while the organisation's own subscription is live (`active`, `past_due` or `cancelling`), which is also when its
  team rows exist, so the billing read never says Pro where the limits don't give it. The Teams tab shows each
  team "Free" (or "Pays itself", for one on its own subscription) with no switch, no "Pro for", and the line "No
  subscription yet. Choose Billing to cover your teams."; the Billing tab shows "Pro for, once you subscribe" and,
  under Chosen teams, every team with a switch to include it, so the checkout is for the teams chosen.
- **Seats are people, counted once.** The organisation's seats are the joined people of the teams it covers, each
  person once however many of those teams they are in, with no minimum. Accounts counts them
  (`POST /api/account/internal/organisations/read`). The Billing tab shows, per team, its members and the seats it
  adds (each person counted under the first covered team by name they are in), each at the seat price, and the total.
- **A covered team is Pro.** The service keeps a row for each covered team (`t:<teamId>`, provider
  `organisation`, its reference `o:<organisationId>`), mirroring the organisation's state and period, with the
  team's own members as its seats for pooled limits. So every entitlement, spend, meter and `/me` reads a covered team
  exactly as a team that pays itself, and its page says "Pro, paid by <organisation>". Its admins are offered no
  checkout and no portal (`409 paid_by_organisation`).
- **A team the organisation doesn't cover** keeps Free or pays for Pro itself, as before. **My Work is never an
  organisation's**: it is always its owner's to pay for.
- **A team covered while it pays itself** loses no paid time and is never charged twice: its own subscription is set
  to end at its period's end (nothing more is charged for it), it stays Pro through what it paid for, and the
  organisation covers it, and counts its people, only from then on.
- **Coverage taken away** (its switch off, Chosen teams after All teams, the team moved to another organisation or
  deleted): the team's organisation row ends at once and it is Free, unless it subscribes itself.
- **The organisation's subscription ending** ends every row it holds for its teams, and the organisation being deleted
  ends its subscription ([When the owner is deleted](#when-the-owner-is-deleted)).
- **Kept in step.** The organisation's teams and seats are read again, and its team rows and its Stripe quantity
  written, after every checkout, coverage change and provider report, and by the hourly sweep (the organisations
  read longest ago, a few a run), so a new team under All teams, a team moved in and a member joining reach billing
  within an hour. A change of seats is charged as a team's is (the rest of the month, on the next invoice).
- **Merging.** When one organisation is merged into another, its billing moves with it: the absorbed one's
  subscription, customer and choice of teams become the receiving one's when only the absorbed one pays. A merge is
  refused (`409 both_subscribed`) while both pay, so nobody pays twice. It moves before the teams do; when accounts
  then refuses the merge, the page moves it back.
- **Audit.** Subscribing, cancelling and each change of coverage is written to the organisation's audit log through
  accounts (`organisation_changed`, `billing_changed`).

| Route (browser, the account's token)                               | Does                                                                                                        |
| ------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------- |
| `GET /organisation?id=`                                            | the organisation's billing: state, coverage (chosen, and covered while subscribed), seats and cost (admins) |
| `POST /organisation/coverage` `{ organisation, all?, team?, on? }` | All teams or Chosen teams, or one team's switch (admins)                                                    |
| `POST /organisation/merge` `{ from, into }`                        | checks (`check: true`) or moves the absorbed one's billing (an admin of both, before accounts merges them)  |
| `POST /checkout`, `/portal` `{ owner: 'o:<id>' }`                  | as for a team, for the organisation's admins                                                                |
| `GET /team?id=`                                                    | one team's plan as `/me` shows a team's, for a team its organisation's admin entered (see below)            |

**A team an organisation's admin enters.** Accounts lets an organisation's admin run any team in it as its admin
without joining ([organisations.md](../003-accounts/organisations.md#entering-a-team-you-are-not-in)), so the
team isn't in their token and `/me` doesn't list it. The page asks `GET /team?id=` once on entering: for a team the
token names it answers as `/me` would; otherwise it asks accounts now (`teams/of`, `via: 'organisation'`) and
answers as the team's admin, or `404` for anyone else (`503` while accounts can't say). The browser lists the answer
among the person's teams, so the team's plan, Trash days and usage show as any team's. A team's billing checks
(checkout, portal, the members' requests) count an organisation's admin as the team's admin the same way.

## What people see

Designed on the owner's canvas (2026-11-20). All of it is absent with the flag off.

- **The Pro badge:** an ink pill holding the small liveworkspace logo and PRO. Solid means you have Pro, outline
  means the thing is part of Pro, and the mark alone is used where space is tight. It is the same in every app.
- **The quiet line (ProNote)** under a list a tier trims: the sentence, then See Pro (or Ask an Admin for a team's
  member) wearing the Pro mark in the button itself, so a badge and a button never sit side by side (owner,
  2026-11-22). With no button (nobody who can act), the outline badge leads the sentence instead. Once the owner's
  tier is past Free it goes at once, though the item has not been read again (an upgrade from the line itself, or in
  another tab).
- **Settings, Subscription:** **Your Spaces**, My Work first and then every space you are in, each with its tier, its
  members, and for whoever pays its price and renewal date, with Manage Billing, Upgrade to Pro or Ask an Admin; and
  your usage of every limit. A space's member who is not one of its admins sees its tier, state, seats, limits and how
  much is used: what the space pays, when it renews or lapses and the names of its items are its admins' to see. The
  rail's Subscription row names My Work's tier at its right (Free or Pro) once the service has answered. A Free space
  is counted in members, as accounts has them at most 30 seconds ago, so someone who just joined is counted on the next
  read; a subscribed space in the seats it pays for. When its joined members no longer match its seats, its line (and
  the Plan card on its page) adds "5 members now, seats update within the hour": seats follow at the hourly sweep,
  which leaves time to undo a wrong invite (owner, 2026-11-25). In Your Usage every
  row's bar and figures keep their own columns, so the bars line up. Your Usage has a **Show Usage For** selector
  when you are in another space: My Work first and chosen when the page opens, then each of your spaces by name.
  Choosing one shows that space's usage against its limits, the same list as its Usage tab, for an admin and a
  member alike; the line under the selector says whose library counts toward the figures.
- **A team's page in the Explorer** (owner, 2026-11-22): its People tab has a **Plan** card, so the way to upgrade is
  where the team is run ([one-explorer.md "The People tab's cards"](../004-index/one-explorer.md#a-teams-page),
  Work Tracker 2189). Under a picture of who is in the space it reads the tier: "Free · 4 of 5 places", or the solid Pro
  badge and its seats on a subscribed team, and on Free "Pro makes room for more people and raises the space's limits.";
  on Pro, whose card or which organisation pays. Its button follows Settings' rules: Upgrade to Pro (the upgrade dialog, this space chosen) for an admin on
  Free, Manage Billing for an admin of a subscribed team, Ask an Admin for a member of a Free team, and nothing for a
  member of a subscribed team. It loads with the People tab, never in the first load, keeps its place while the service
  answers, and is absent with Pro off, for a guest, or where the service doesn't answer.
  Its **Usage** tab (owner, 2026-11-25) shows the team's usage against its limits for everyone in it, the same list
  as Settings' Your Usage, with what Pro allows beside each row on Free.
  My Work has a **Usage** tab too (Work Tracker 1633): the person's own usage against their personal limits, the same
  list, with what Pro allows beside each row on Free ([one-explorer.md](../004-index/one-explorer.md#a-spaces-tabs)).
  A paid space wears the solid Pro badge after its name (owner 2026-11-25), and nothing more: a subscribed team on
  every tab of its page, on its sidebar row and on its tile in Home's Spaces; My Work on its sidebar row, its Home
  tile and beside the My Work title at the top of its page while the person has Pro. A personal folder's title wears
  none: it names the folder, and the breadcrumb above it leads back to My Work. So anyone in a team can see it is on Pro from the library; a Free team's header
  keeps "Free Plan".
  Joining or making a team reads the subscription again with the renewed token, so the badge shows at once.
- **The Free Plan badge leads to upgrading** (Thomas, 2026-12-30, Work Tracker 2104). Every badge that says a space is
  on Free is a real link to where that space can be upgraded, with the space already chosen: beside My Work's name and a
  team's at the top of their pages (inside their folders too), and a Free team's pill on its organisation's Teams tab.
  - **Where it goes:** [the pricing page](#what-people-see) with Choose a Space open and that space picked:
    `/pricing?get-pro=1&space=<team id>`, `space=mine` for My Work. Only the space's id is in the address, never its
    name.
  - **An organisation's Teams tab** is read by the organisation's admins. A Free team they are an admin of goes to the
    pricing page as above. One they are not an admin of, or any Free team once the organisation has Pro, goes to the
    organisation's Billing tab, where that team's Pro is turned on.
  - **Someone who can't upgrade the space** gets the same link and lands on the same page with the space picked. Its
    row says "Only an admin can subscribe", and the button is **Ask an Admin**. The badge's name for a screen reader
    says so first: "Free Plan: Ask an Admin to Upgrade Garden to Pro", against "Free Plan: Upgrade Garden to Pro".
  - **No work is lost:** no editor shows the badge, and the Explorer lives on liveworkspace.app alone, so there it
    opens in the same tab. Drawn on another site's page or inside a frame, it opens in a new tab, always at
    liveworkspace.app's full address, and a screen reader hears that.
  - It is one shared badge (`FreePlanBadge`), so a new place gets the link by drawing it. Inside a row or card that is
    itself pressed, a press on the badge opens only the upgrade page. It keeps the pill's size and has a tap area 44px
    tall on a touch screen. A paid space's Pro badge is no link.
  - The words "Free Plan" in a card with its own upgrade button (the Plan card, the Usage tab, a space's Dashboard,
    Settings' Your Spaces) are no badge: the button beside them is the way.
- **A space's Dashboard** (Work Tracker 1757): a Free space's Dashboard, My Work's or a team's, carries an
  Upgrade to Pro card among its widgets, with the four biggest steps up in the tiers' own figures: Upgrade to Pro for My Work's owner or a team's admin (Open Teams, to the
  organisation's Teams tab and its Pro switches, when the reader runs an organisation that already pays and doesn't cover this team),
  and no card for a team's member. An X takes it off that person's own Dashboard of that space until they add it back
  (owner, 2027-01-01). It reads the tier the limits use, so
  a team its organisation covers is Pro and shows none; it is absent with Pro off and while the plan loads
  ([one-explorer.md](../004-index/one-explorer.md#a-spaces-dashboard)).
- **The upgrade dialog:** the space it is for (a selector of My Work and every space you are in, opened on the
  one whose limit was met), its price for the members it has, and the comparison of every limit by tier beside your
  usage now, grouped (People; Automation; Publishing; AI, AI Knowledge History among it; Storage and History; Recording and Calls),
  each row with the logos of the apps it applies to and an explanation: its info button opens a card with the
  limit's illustration, its name and a few short points on what it counts (owner, 2026-12-06). A limit shared by several apps shows each of
  their logos, a small block of them, never liveworkspace's own; each logo names its app in a tooltip, and the line
  under the row's name says "Every app", "Every app but livehuddle", or the apps by name (owner, 2026-11-22). Its header is the [dialog hero header](../004-index/dialog-hero-header.md) with the Upgrade art, title and
  sentence read first at every width; the price sits among the header's actions on a wide screen, and on a phone in the footer, beside the button that buys it.
- **The pricing page** on liveworkspace.app (Thomas picked its design, Two Cards, on Work Tracker 2069): Free and Pro as
  two cards, and the same comparison, with your usage when signed in. Every figure and list on it is read from the
  limits the product enforces, never typed in.
  - **The hero** (the shared marketing PageHero, its art beside the words: Free, a small space of five people, and Pro,
    a larger one with room for more): "Pricing", "Every App, Free. Pro for the Heavy Lifting.", "Every app is free to
    use, with up to 5 people in a space. Pro makes room for more, raises the limits on features that cost us money to
    run, and funds what we build next.", See Limits, which scrolls to the comparison, and What's Free?, which scrolls
    to Everything Else Is Completely Free (`#free`). The cards sit in the same band, one hero.
  - **Free**, £0 always: What You Get (members in a space, every app with unlimited items, version history, file storage) and
    Each Month (automation runs, call minutes, form responses, AI credits or a space's own key), and **Start Free**.
  - **Pro**, twice as wide, inked and wearing the solid badge, "£6 a member a month", lists **every** Pro feature in
    four groups: Each Member Adds, for Everyone to Share; Only on Pro; Unlimited; More Room, Kept for Longer. Then **Get
    Pro**. On a phone the cards stack, Free first, and Pro's groups with them.
  - **Running Several Spaces?** under the cards: an organisation pays for its spaces in one place and for each person
    once, with About Organisations. Then the terms, and **What's a space?** in one sentence, since a price by the space
    needs the word.
  - On this page a livehuddle Space is a **huddle room** (Thomas), so "space" means one thing; livehuddle keeps its name
    for them everywhere else.
  - **Start Free**, signed out, goes to sign up, and a new account lands in My Work, never back on this page (Thomas).
    Signed in, it opens My Work.
  - **Get Pro** opens **Choose a Space**, a centred modal with the
    [dialog hero header](../004-index/dialog-hero-header.md), "Pro covers one space, and everyone in it.": My Work and
    every space the person is in, one choice each, starting on My Work, or on the first they can subscribe when it has
    Pro. A row names the space, its members and what it would cost ("8 members, £48 a month"; "Just you, £6 a month"),
    "Already on Pro" with the badge, or "4 members. Only an admin can subscribe". Under them, "£6 for each member,
    monthly. The price changes as people join or leave." and the terms. Its button is what can be done for the space
    chosen: **Get Pro for £48 a Month**, straight to the checkout; Manage Billing for a Pro space they pay for (its
    organisation's page when that pays); or Ask an Admin. **Create a New Space** opens the Explorer's own New Space dialog
    in its place, and the space made comes back chosen, without leaving the page.
  - **Signed out, Get Pro** goes to sign in or up and comes back to `/pricing?get-pro=1`, which opens Choose a Space, not
    just the page. The address loses the word as it opens, so a reload doesn't open it again.
  - **A space in the address** (`&space=<team id>`, or `mine`) is the one Choose a Space starts on, scrolled into view:
    the Free Plan badge's link. It leaves the address with the word. Signed out, Get Pro carries it through signing in.
    It only ever picks from the person's own spaces: one that doesn't exist, or that they aren't in, starts where Get
    Pro always does, and nothing says which it was.
  - **Free and Pro, Compared** is a section of its own below: "What a space gets on each plan, the same in every app.
    Pro's monthly limits are shared by everyone in the space." Signed in, the line beside it says whose usage is
    compared.
    Under the comparison, **Everything Else Is Completely Free** says that anything the table does not list is free for everyone,
    on every tier (owner, 2026-11-22), and shows Free at its best (owner, 2026-12-06): open, never behind an accordion,
    a grid of illustrated cards. It leads with **Every App, Unlimited Items**, each app's mark, name and pitch (no tier
    counts items) and Free's promises (no card to sign up, no trial that runs out, export your work any time); then a
    card each, with its own drawing, for working together live (cursors, comments, share roles), every template, import
    and export, Offline, automation rules (as many as you like, in every app), and AI assistants and scripts (the MCP
    server and CLI). Examples, never the whole list, and never a Pro-only feature. The page sells limits, not webhooks: an
    app's own webhooks are retired in favour of automations, whose Send to Webhook, Slack and Teams steps spend
    Automation Runs.
    A subscriber's line under the cards says where their own subscription stands (the day it renews or ends, in amber
    while a renewal has failed) in place of the visitor's line, so the page does not move when it is read. A row with
    nothing to count (Walkthrough Length) leaves its usage cell quiet. Largest File is left out of the comparison: it
    is the same on every tier (owner, 2026-11-23). In development the page hands a `?currency=` of its
    own on to the service (`/pricing?currency=USD`), so each currency can be looked at; a production build has none
    of that.
- **Meters and prompts in each app**, where a limit is met: a meter that turns amber at the limit, what happened in
  one sentence, and Upgrade to Pro for the owner only.
- **Billing states:** a banner in Subscription while `past_due` (with the day Pro ends unless the payment is
  recovered, and Update Payment) and while `cancelling` (with the day Pro ends, and Keep Pro). Both buttons open the
  billing portal, so only the payer has them. Another admin reads the same banner with what they can do: ask the payer, or
  Add a Card once it is set to end. Who cancelled it isn't kept, so the words don't say.
- **Whose card:** a paid space's row in Settings, its Plan card in the Explorer and an organisation's Billing tab say
  "Your card pays for this space" to the payer and "Ada Byron's card pays for this space" to its other admins, whose
  Manage Billing opens [our own page](#what-the-other-admins-may-do). Someone who pays and is no longer an admin also reads "Cancel in Manage Billing to stop paying".
- **After the payer leaves:** a calm notice there for the admins, "Pro Ends on 14 January": "Ada Byron's card paid for it
  and won't be charged again. Add a card to keep Pro: nothing is charged today, and the first payment is on 14 January."
  with **Add a Card** and the terms by it. The upgrade dialog and Choose a Space say the same by theirs, and the checkout
  again. It goes once a card is added. Members see no notice. A space's words never say the payer left: they may have paid
  from outside it, as its organisation's admin, and never joined, and the service doesn't keep which. On an
  organisation's Billing tab the person "is no longer one of its admins": they may still be in its spaces. Someone who
  left a space and still runs its organisation reads it as theirs ("Your card paid for it and won't be charged again"),
  and pays again only if they press Add a Card.
- **In a list of spaces** (Settings, Subscription) every notice's title, and a refusal under the list, names its space
  ("Meadow: Pro Ends on 14 January"), and the notice sits under its own row's words. On a space's or an organisation's own
  page the title is as above.
- **Back from the checkout:** "You're on Pro" (My Work), "<Space> Is on Pro" or "<Organisation> Is on Pro" is said
  once, and only for what that checkout gained: the payer this browser left to subscribe, on Free then and paid now. A
  card added to a space already on Pro gained nothing, and neither did a checkout that was cancelled. Where that cannot
  be known nothing is said.
  It is a modal centred over the page (Thomas, Work Tracker 2203: "more of a modal instead ... so that I can dismiss
  it"), an ink card 28rem wide: the tier, the three things it changed in the contract's own figures (automation runs a
  member, as many people as you like, and AI credits, file storage and version history), and See Limits. On a phone it is a
  sheet from the bottom edge, as every small modal is, in the same ink. An organisation's says "Your teams' new limits
  are live in every app" where a space's says "Your space's".
  - **How it closes:** its close, Escape, a press outside it, a phone sheet's swipe, or following See Limits. It stays
    until then: no timer. Focus moves into it, and goes back to where it was when it closes.
  - **When it waits:** while another dialog, a start panel or the payment step is up it isn't drawn; it shows once that
    has closed, never over it.
  - **Once an upgrade:** it counts as said the moment it shows, so closing it, a reload or coming back never brings it
    back, and a second tab that holds the same checkout says nothing. A reload before it showed keeps it waiting. Where
    the browser refuses storage, no word of leaving is kept and nothing is said: it may be missed, never said twice.
- **You're Back on Free:** when a person opens Subscription within 30 days of their paid tier ending, a card over
  their tier says Pro has ended and nothing was deleted, and lists what works differently now with where each
  stands: Automation Runs (Lower Limit), Members in a Space (nobody leaves; nobody can be added while over 5), File Storage (Uploads Paused when over Free's storage,
  otherwise Lower Limit), Version History and Snapshots (Lower Limit) and Subscribe to Calendar (Paused: calendar
  links show no cards until Pro is back, nothing deleted; Work Tracker 1666), Reader Insights (Lower Limit: readers
  from the last 7 days, what was recorded on Pro kept to its 180 days; Work Tracker 1971) and Google
  Drive Sync (Paused: nothing more is copied to the space's Drive folder until Pro is back, nothing in it deleted; Work
  Tracker 1973), and Diagrams Kept in GitHub (Paused: they unlock and stay, nothing deleted, and lock again with Pro). Go Pro Again opens the upgrade dialog;
  Dismiss ends it for good. The service says it: the summary of an owner whose paid tier ended in the last 30 days
  carries when it ended (`endedAt`) and the tier it was, from the subscription's own row, so every browser says the
  same and nothing is kept in a browser. Dismiss is kept on that row, for that ending: another browser says nothing
  after it, and a paid tier that ends again later is said again. A team's ending is for its admins alone (a member
  is told only that the team is on Free), and one admin's Dismiss is the team's. Its card sits on the team's row
  under Your Spaces: "<Space> Is Back on Free", its Pro has ended, each line worded for the space's items. Its buttons name the team for a screen reader.
- **Ask an Admin:** a member of a team on Free who meets a limit, or presses Ask an Admin under Your Spaces, opens a
  dialog (the dialog hero header, with the Ask an Admin art) with a note to the team's admins (naming the limit when there is one). **Send Request** sends it; **Copy
  Note** stays, to send it some other way. The request is kept by the subscription service and shown to the team's
  admins in Settings, under Subscription, on the team's row: "Bea Lee asked for Pro" or "3 members have
  asked for Pro", opening on the newest five with who, the limit that prompted it, the day and their note.
  - Only someone accounts says is a joined member of that team at that moment may send one (the token's word can
    be fifteen minutes old). Nothing is sent for a team that already subscribes, and a team that subscribes forgets
    its requests.
  - One request per member, team and UTC day. Asking again that day is answered plainly, "You asked on 21
    November", and the member's row says so too. Each account's requests share the service's rate limit.
  - Nothing tells the member who the admins are: no name, no address. A note is the member's own words, at most 500
    characters. A request is kept 30 days.
  - It is shown in Settings only, not in the Inbox or by email. The Inbox lists rows of items (threads, actions,
    forms, access requests), and a request is about a team, not an item; email would need the subscription service
    to send mail, which it cannot. Either can come later on the same record.
- **The terms before payment** (Work Tracker 1953): every button that starts a checkout has "By continuing you agree to
  the Terms of Use and Privacy Policy." by it, each name a link to liveworkspace.app's `/terms` and `/privacy`
  (staging's from a staging address) that opens in a new tab, so the dialog or page stays as it was. It is the line
  sign-up shows ([sign-in.md](../003-accounts/sign-in.md#the-sign-in-and-registration-pages)), one component,
  `TermsConsent`. It stands in the upgrade dialog's footer while its button goes to the checkout; under the pricing
  page's tier cards; in Choose a Space while its button goes to the checkout; under the welcome's Get Pro; by Add a Card; on an
  organisation's Billing tab before it subscribes; and on the mock checkout, over Pay and Subscribe. Manage Billing,
  Ask an Admin and sign in do not show it: none of them is a payment, and signing up says it itself.
- **The mock checkout and billing pages** name a person's own subscription by the name accounts shows for them ("For
  Ada Byron, My Work"), and by their email when they have set none or accounts cannot say.
- **The mock billing page's status line** says the one thing an action did, in the tone of where it left the
  subscription (a failed renewal is a warning, a cancel is plain information, a recovered payment is a success), and
  never repeats the card under it.
- **A feature whose owner already pays** says "Your subscription includes this. It turns on within a minute." while
  the item's app catches up, never that the tier does not include it.
