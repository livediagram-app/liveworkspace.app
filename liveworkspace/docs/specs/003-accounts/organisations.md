# Organisations

A company with several teams groups them in an **organisation**: one place where its admins create and run every team
in it, see everyone in it, and pay for Pro for the teams it chooses (Work Tracker 1540, owner's decisions of
2026-12-11). Organisations are the liveworkspace account's, like teams ([accounts.md](accounts.md#teams)): the same
organisation in every app, kept by the accounts Worker beside its teams (`migrations/0029_organisations.sql`).

## What an organisation is

- **A team belongs to one organisation, or stands on its own.** A team's organisation is no longer a free-text line:
  it is the organisation the team is in, and the team's page names it where the line was. A team waiting for an
  organisation's admins to take it in, or one whose request was declined, stands on its own (no organisation) until
  it is in one; it works as any team does meanwhile.
- **Nobody is pushed into an organisation.** New Team from the sidebar's Spaces heading has **Add to Organisation**,
  a switch, off by default, under the team's name, with "What's an organisation?" beneath it (every team in one place,
  admins run it all, one bill for Pro). Left off, the team stands on its own (`onItsOwn`), listed with the person's own space. On, the
  **Organisation Name** field slides in (it slides out again when turned off) and Create Team needs a name in it: the
  team is made in a new organisation by that name, its creator its admin. New Team from an organisation's heading or page makes the team inside
  that organisation (its admins only). The welcome's Team step offers a new organisation named in its
  field, or one the person runs, made with the dialog's own call; its field left empty makes the team on its own,
  with no organisation (`onItsOwn`), listed with the person's own space in the sidebar until Change Organisation gives it one
  (onboarding.md "Team"). A name that is already an
  organisation's never makes a second one ("Organisation names are unique", below).
- **A person's own space is never in one.** The space made for somebody can't be put in an organisation, or be asked to
  (`409 made_for_person`, [own-space.md](own-space.md#the-mark)).
- **Organisation names are unique.** See below: the first to claim a name holds it.
- **Two roles: Admin and Member.** An organisation's admins are rows of their own (`organisation_admin`). Its members
  are everyone who has joined one of its teams; nobody is a member without a team. An admin need not be in any
  team.
- **An organisation never loses its last admin.** Removing the last one answers `409 last_admin`, checked inside the
  write. Closing the account of an organisation's only admin passes the role to the longest-standing admin of one of
  its teams (else its longest-standing member) before the account goes.
- **Only admins change an organisation**: its name, its logo, its teams, its admins, its join requests and its billing. A
  member reads the directory of its teams and asks to join one.

| Who may                                                     | Org admin | Org member | Team admin (not org admin) | Team member |
| ----------------------------------------------------------- | --------- | ---------- | -------------------------- | ----------- |
| See the organisation's teams (the directory)                | ✓         | ✓          | ✓                          | ✓           |
| See its people and their roles                              | ✓         |            |                            |             |
| Rename it, make or remove its admins, merge another into it | ✓         |            |                            |             |
| Create a team in it                                         | ✓         |            |                            |             |
| Rename, delete or enter any team in it, run its people      | ✓         |            | their own team             |             |
| Ask to join one of its teams                                |           | ✓          | ✓                          | ✓           |
| Approve or decline a request to join a team                 | ✓         |            | their own team             |             |
| Add their team to another organisation directly             | ✓ of both |            |                            |             |
| Ask for their team to move into another organisation        | ✓         |            | ✓                          |             |
| Search organisations by name (names only)                   | ✓         | ✓          | ✓                          | ✓           |
| Approve or decline a team moving in                         | ✓         |            |                            |             |
| Choose which teams get Pro, subscribe, manage billing       | ✓         |            |                            |             |
| Upload, replace or remove its logo                          | ✓         |            |                            |             |

Admin and Member above mean as the organisation has them now: every write asks the database, never a token. "Ask for
their team to move" is a team's admin's (its own, or its organisation's): the person need not be in the organisation
they ask, and asking gives them nothing of it. A team waiting on a request is not the organisation's: its admins have
no rights over it, and its people none in the organisation, until an admin approves.

## Entering a team you are not in

An organisation's admin acts as an admin of every team in it **without being added to it**: they open the team's
page, run its people, rename or delete it, and open and change its documents, with a team admin's grants
([../004-index/one-explorer-contracts.md](../004-index/one-explorer-contracts.md) "Grants"). Entering a team adds no
row, so the team stays out of their sidebar (which lists only the teams they are in), and the team's page says so
in a banner: "You're here as a <organisation> admin. You can do anything a team admin can, but you aren't a member,
so <team> stays out of your sidebar." with **Join Team**, which adds them as a member (and the team to their
sidebar).

**How the apps and the index know.** A token's `teams` claim names only the teams the person has joined, so a
token never grows with an organisation's size. When a request names a team the claim does not hold, the index and
the apps already ask accounts for the person's teams as they are now (`POST /api/account/index/teams`, `POST
/api/account/internal/teams/of`): that answer also carries, for an organisation admin, every team of the
organisations they run, as `role: 'admin'` with `via: 'organisation'`. So entering a team works at once, and stops
the moment the person stops being that organisation's admin (the answer is remembered for 30 seconds at most). A
list of "your teams" (the Library's teams) leaves the `via: 'organisation'` teams out.

**A team's organisation, for one person.** An app that offers something only an organisation's admins may do in a
team's work (a liveknowledge course for The Whole Organisation) asks accounts `POST /api/account/internal/teams/organisation`
with `{ teamId, userId }`: the answer is `{ organisation: { id, name } | null, admin, teamAdmin }`, the organisation
the team is in now (null for a team on its own, or one still waiting on a request), whether that person is one of its
admins, and whether they are an admin of the team itself or of its organisation (`teamAdmin`, for what only a team's
admins may do in its work: a course for Everyone in the Team).
An unknown or deleted team answers `404`. Like every check here it asks the database, never a token.

## Organisation names are unique

No two live organisations share a name (owner, 2026-12-12: "Nobody should be able to create an org that already
exists with that name you see, they probably want to join the existing one"). Names are compared ignoring case,
accents and extra spaces: "Just Eat Takeaway", "just eat takeaway " and "Just Éat Takeaway" are one name. The
database holds the rule (a unique index on the name's key, `organisation.nameKey`, over live organisations), and every
write that makes or renames one checks it, so a duplicate is refused even when the Explorer is bypassed
(`409 organisation_name_taken`). The first to claim a name holds it; a deleted or merged organisation's name is free
again.

**Typing a name that is taken.** In New Team's Organisation field, the welcome's Team step and Change Organisation's
Create New Organisation, the name is checked as it is typed. When it matches an organisation's, the field says
"An organisation with this name already exists. Ask its admins to add this team." and the only way on is **Ask to
Join** (New Team's button reads **Create and Ask to Join**): there is no way to make a second one. When the person
already runs the organisation that name belongs to, the field says so and the team is made in it directly. Either way
the switch's own line stops promising a new organisation: it reads "This team, in the organisation named below."
Saying a name is taken tells only that the organisation exists and its name as written: never its members, its
teams or its admins.

**Asking to join from New Team.** The team is made at once, on its own (no organisation is made for it), with its
creator its admin, and a request (`add_team`) waits for the organisation's admins. The team's page says "Waiting for
<organisation> to approve" meanwhile. Nothing of the organisation reaches the team or its people until an admin
approves: the team is not in its directory, its admins don't enter the team, and the team's people don't see the
organisation.

**When New Team's Organisation field is left empty** and the team's own name is already an organisation's, the team
is made on its own, with no organisation: its name is never borrowed. Change Organisation gives it one later.

**Existing duplicates** (`0030_unique_organisation_names.sql`). Organisations made before this rule may share a name.
The migration keeps every one of them, merges none, and renames each later one (by when it was made, then id): the
first keeps the name, the next is "<name> (2)", then "(3)". Each renamed organisation's admins are told ("Telling
people", below), and its audit log records the rename (`renamed`, `reason: 'duplicate_name'`). A name the migration
can't key in SQL (one with letters beyond plain ASCII, whose accents only the Worker folds) is keyed by the accounts
Worker right after (its frequent cron, and before any name check), renamed the same way when it clashes.

## Changing a team's organisation

A team's admins (its own, or its organisation's) find **Change Organisation** in the team page's ⋯ menu and in Edit
Team. It opens a dialog with the team's organisation now (or "On its own"), any request waiting, and two ways on:

- **Create New Organisation**: a name, checked as it is typed. A free name makes the organisation, with the person its
  admin, and moves the team into it at once. A taken one offers only Ask to Join, as above.
- **Join an Existing One**: search by name (at least 3 characters; names only, never members or teams; up to 8
  matches; limited to 30 searches a minute per person). Each match offers **Ask to Join**; one the person runs offers
  **Move Here**, which moves the team at once.

Asking sends a request to that organisation's admins. Until one approves, the team stays where it is (in its
organisation, or on its own) and its page shows the request waiting. A team has one such request at a time: asking
another organisation replaces it. **Approve** moves the team in; **Decline** leaves it where it was and tells the
person who asked, who can ask another or make a new one. Moving out of an organisation (approved elsewhere, or into a
new one) tells the admins of the one it left; Change Organisation also offers **Remove From Organisation** for a team in one: the team stands on its
own, its requests there close, and that organisation's other admins are told.

**An organisation with no team is deleted.** The last team leaving it (moved to another organisation or a new one,
removed, or deleted, by its admins, by its last member leaving, or by an account closing) closes the organisation in
the same write, checked inside it so a team moving in at that moment keeps it: it leaves its admins' sidebars, its open
requests close and its name is free again. A sweep on the accounts Worker's frequent cron closes any organisation left
with no team for more than 10 minutes (one emptied before this rule, or by a path that missed it), so none is left
orphaned. A paid plan of its own ends straight away with it, however it closed, and never stands in the way of deleting
it ([subscription.md](../019-subscription/subscription.md#when-the-owner-is-deleted)).

## Telling people

What an organisation's admins answer, and what happens to someone's request, reaches them in the Explorer's **Inbox**
(above its list, as **Organisations**) and the sidebar's Inbox count, read with the person's teams
(`GET /api/account/teams`, `organisationInbox`):

- **Requests waiting** on an organisation they run: a team asking to join it, or someone asking to join one of its
  teams, with **Approve** and **Decline** in place and a link to the organisation's Join Requests.
- **Notices** (`organisation_notice`): their request was declined (with **Change Organisation**, which opens the
  team's page with the dialog open, even when that page is already open), or approved; a team moved out of an
  organisation they run; an organisation they run was renamed because its name was taken. Each has **Dismiss**. A notice is kept 90 days, or until dismissed.

## The directory and asking to join

Every member of an organisation sees its **Teams** tab as a directory: each team's name, members and admins, and,
for a team they are not in, **Ask to Join**. The request waits in the organisation's **Join Requests**, for its
admins and the team's own admins, who **Approve** (the person joins the team as a member, as if they had accepted
an invitation) or **Decline**. One open request per person and team; asking again while one waits changes nothing. With none waiting, the tab says what it is
for: **No Requests Waiting**, a line on what arrives there, and the two kinds side by side, each with its icon
(someone asking to join a team, a team asking to come in), over "Its admins see each request in their Inbox too".

## A team joining an organisation

A team moves from its organisation into another one of two ways:

- **Added directly** by someone who is an admin of the team (by their own membership) and an admin of the
  organisation it moves into: **Add a Team** on that organisation's Teams tab lists the teams they run elsewhere.
- **Asked for** by an admin of the team: **Add a Team** on an organisation they are a member of, where they are not
  its admin, sends a request (`add_team`) that the organisation's admins approve or decline in Join Requests (or from their Inbox).

Moving keeps everything of the team (its people, documents, links and billing); its old organisation keeps its
admins even when it is left with no team.

## Restrict Members

An organisation's admins can name the email domains a person must have to join any of its teams (owner,
2026-12-12), so a company keeps outsiders out. **Restrict Members** in the organisation's ⋯ menu ("Restrict Members ·
On" while set) opens a dialog: one switch, **Restrict to Email Domains**, off by default; turned on, the **Allowed
Domains** field slides in, one domain at a time (Enter, a comma, a space or **Add**), each a chip with a remove ×,
"@example.com" kept as `example.com`, 20 at most. Saving with none turns it off.

- **Who it holds for:** everyone joining any team in the organisation, every way in: an invitation is refused when
  it is sent to an address off the domains (`403 email_domain_restricted` with `domains`, so the sender reads why);
  accepting an invitation, using a join link and asking to join are refused for an address off them, and so is an
  admin accepting a join request made before the domains were set.
- **People already in stay** (owner, 2026-12-12). The People tab marks anyone whose address is off the domains
  "Outside your domains", in amber beside their email.
- **A team moving in keeps its people** (owner, 2026-12-12), outsiders marked the same way; only new joins are
  checked.
- An address matches when its domain is exactly one of them (`mail.example.com` is not `example.com`).
- Each change is in the organisation's audit log: "restricted members to example.com, example.co.uk", or "lifted
  the restriction on members".
- Kept in `organisation_domain` (migration 0031); `PUT /api/account/organisations/:id/domains` `{ domains }` sets the
  whole list (admins only; `400 domain_invalid` with `domain`, `too_many_domains`), and the organisation's page read
  carries `organisation.domains`.

## Importing people from a CSV

An organisation's admins can add many people at once from a spreadsheet (Work Tracker 1788, owner 2026-12-13,
Option 1 "One dialog, three steps"). Only its admins: an organisation member, or a team's admin who doesn't run the
organisation, has no **Import From CSV** and is refused by the API (`403 admin_only`, `404 not_found` for someone
outside it).

- **Where.** **Import From CSV** sits beside **Find a person** on the People tab. **Invite People** says "Inviting a lot
  of people? **Import From CSV**", which opens it in its place.
- **The file.** One header row naming the columns **First Name**, **Last Name**, **Email Address**, **Team** and
  **Role**, in any order and any case (spaces, `-` and `_` ignored, so `email address` and `EMAIL_ADDRESS` are the
  same), then one person a row. **Email Address** and **Team** must be there; First Name, Last Name and Role may be
  left out. Any other column is ignored, and the dialog shows it struck through. Comma separated, or semicolon or tab
  separated as Excel saves "CSV" where a comma is the decimal mark (the header row's own separator, whichever of the
  three it holds most of, outside quotes), UTF-8 (a byte order mark is dropped), fields quoted with `"` may hold
  separators, line breaks and doubled quotes (`""`), CRLF or LF line ends, and blank lines are skipped. A quote opens
  a quoted field only at the field's start: one inside a field (`Dwayne "The Rock`) is text, so it never runs on over
  the rows after it. The parser reads left to right, one character at a time (never a backtracking
  pattern), so no file can make it slow. **Download Template** saves `people-template.csv`: the header row alone.
- **Refused files** (the first step says why, and nothing is checked): no header row it can read, or one without
  Email Address or Team ("The columns don't match", naming the missing ones); a header and no rows ("There's no one
  in this file"); more than **1,000** rows ("Too many rows", saying how many and asking to split it); a file over
  1 MB, or one that isn't text. A file that can't be read at all (moved or deleted since it was chosen) is said by name,
  and the file chosen before it stays. The API refuses more than 1,000 rows too (`413 too_many_rows`).
- **Options**, two switch cards, both **off by default**:
  - **Create Missing Teams:** a Team the organisation doesn't have yet is made in it, with that row's person in it.
    Off, such rows are skipped ("Partnerships isn't a team in Harbour Studio"), and each such row offers
    **Create Partnerships**, which makes that one team part of the import (the check runs again).
  - **Send Email Invitations:** on, each person added gets the team invitation email, as from Invite People. Off, no
    email is sent, now or as a reminder: each person sees the invitation in the Explorer's Invites when they sign in
    (or sign up) with that address, and it closes after 28 days like any invitation. With it on, the import's emails count against the person's
    [day of invitations](accounts.md#invitations) (1,000), and one with more than they have left is refused whole.
- **Checks**, made by accounts for every row before anything is saved, and made again on import:
  - the Email Address is there and valid ("Email Address isn't valid");
  - the Team is named, and is one of the organisation's teams by name, ignoring case and surrounding spaces ("No
    team named" when empty; "Partnerships isn't a team in Harbour Studio"; "Two teams are named Design" when the name
    is ambiguous);
  - the Role is **Member** or **Admin** in any case, an empty Role meaning Member ("Owner isn't a team role. Use
    Member or Admin.");
  - the same address and team as an earlier row is skipped ("Same person and team as row 10");
  - someone already in that team, or already invited to it, is skipped ("Already in Design");
  - with Restrict Members on, an address off the organisation's domains is skipped ("gmail.com is outside Harbour
    Studio's domains");
  - a team that would pass what its tier holds ([accounts.md](accounts.md#how-many-people-a-space-holds)) skips the rows past it ("Design is full"), and new teams past
    the organisation's 200 skip theirs ("Harbour Studio has 200 teams").
- **The report** (**Check File**, the dialog widening into it) changes nothing. Before anything happens every word is
  in the future tense: three counts, **Will Be Added**, **Team Will Be Created** (or Teams) and **Rows Will Be Skipped**
  (a press on it filters to the skipped rows); a filter of **All**, **Skipped** and **New Teams**; then every row in
  file order with its row number, name, address, team (a new team marked with its own chip) and role, and its
  outcome, **Will Be Added** or **Will Be Skipped** with the reason under it. **New Teams** lists each team the import
  makes, with its people, as **Will Be Created**. While checking, the file step shows "Checking 46 rows" over a
  sweeping bar and "Nothing is saved until you confirm." (one request: no row count to show). The
  options are named above the rows ("Create Missing Teams off · Emails off"). With no row that can be imported it says
  so ("No row can be imported") and the button reads **Nothing to Import**. **Back** returns to the file with it and
  the options kept; **Cancel**, the close and Escape change nothing. Import only ever sends what the report on screen
  was checked with: another file dropped, or Back, while a check is on its way drops that check, and a **Create <Team>**
  whose check fails is not made.
- **Import** (**Import 41 People**) applies only the rows that pass. Accounts checks the admin role and every row
  again, so anything that changed since the report (someone joined, a team was made) is skipped then with its reason.
  Each team's rows are written together in one batch, its creation included, so a team is never half imported: a team
  whose batch fails is reported with its rows, and the other teams still go. Each person becomes an invited member of
  their team (`team_member` with `status = 'invited'`, as an invitation is), seen when they sign in.
- **Done.** "41 people added to 5 teams", what happened to the email ("Each sees their invitation when they sign in.
  No emails were sent." or "An invitation email went to each."), then: people added with each team's count, each team
  created (with its admins named, or "run by the organisation's admins"), the rows skipped with **Download Skipped
  Rows** (the skipped rows as CSV, with a Reason column), and "Recorded in the Audit Log" with **View**.
- **Names.** First and last names show in the report, the done step and the skipped rows file. An invitation keeps
  the address alone, as one sent from Invite People does: once the person joins, their account's own name shows.
- **Emails** go after the writes, ten at a time, the existing team invitation email unchanged. One that fails is
  counted on the done step ("3 emails couldn't be sent. Each still sees the invitation when they sign in.").
- **The audit log:** one `organisation_changed` event, `change: 'people_imported'` ("imported 41 people into 5 teams",
  its detail naming the teams created, the rows skipped and whether emails went), and a `team_created` event for each
  team made.

## AI in Teams

An organisation's admins can turn AI off in every one of its teams' work at once (owner, 2026-12-13). **AI in Teams**
in the organisation's ⋯ menu ("AI in Teams · Off" while off) opens a dialog with one switch, **AI in This
Organisation's Teams**, on by default. Off, no AI feature shows and no model runs in any of its teams' work, for anyone,
and a team joining the organisation takes it on; a team leaving it gets its own switch back. Each team's own switch
(Settings › AI) can turn AI off in a team the organisation leaves on, never on in one it turned off. Each change is in
the organisation's audit log ("turned AI off in its teams", "turned AI back on in its teams"). Kept as
`organisation.noAi` (migration 0032), set by `PUT /api/account/organisations/:id/ai-off { off }` (admins only), and
the organisation's page read carries `organisation.noAi`. The rules are AI keys' ([ai-keys.md "No AI for a team or an
organisation"](ai-keys.md#no-ai-for-a-team-or-an-organisation)).

## Community publishing

Any member of a team can publish its files to the Community ([community.md "Who may publish, edit and
remove"](../007-community/community.md#who-may-publish-edit-and-remove)), and an organisation's admins can turn that off
for all of its teams at once (Thomas, 2026-12-30). **Community Publishing** in the organisation's ⋯ menu ("Community
Publishing · Off" while off) opens a dialog with one switch, **Community Publishing in This Organisation's Teams**, on by
default. An admin changes it; every other member sees the same dialog with the switch as it is, locked, and "Only the
organisation's admins can change this."

Beside the switch, always: "This covers files in the organisation's spaces only. Someone can still copy or move a file to
a space of their own and publish it from there." Copies are not blocked.

Off, nothing is published from its teams, their posts leave the Community at once, and their links stop opening; on, the
same posts are listed again. A team joining the organisation takes it on, and one leaving it is free of it. A person's My
Work is in no organisation, so it is never covered. Each change is in the organisation's audit log ("turned Community
publishing off", "turned Community publishing back on").

Kept as `organisation.communityOff` (migration 0035; 0, so on, for every organisation there is), set by
`PUT /api/account/organisations/:id/community { off }` (admins only: `403 admin_only`, `404 not_found` outside it), and the
organisation's page read carries `organisation.communityOff`. The index reads it for a team, with who is in the team, from
`POST /api/account/index/community-spaces`; the Community service reads it for an organisation from
`POST /api/account/community/organisations`, which takes ids and answers `{ id, off, at }` for each it knows, open to
any caller since an id can't be guessed and the answer is only a yes or no.

## The organisation's logo

An organisation has an optional square logo (Work Tracker 1789; owner, 2026-12-13: "Organisation Admins to be able to
upload a logo for the organisation, it should be square and reasonably proportioned to show in the org space and on
the sidebar (if we choose to add it there later)"). It is the same square logo a team has, made and kept the same way
([accounts.md "The team's logo"](accounts.md#teams)):

- **Who sets it.** The organisation's admins only, from **Organisation Logo** in its ⋯ menu ("Organisation Logo ·
  Set" once it has one), or by choosing its badge at the top of its page. A member, and a team's admin who is not
  the organisation's admin, sees it and cannot change it (`403 admin_only`; `404 not_found` for anyone outside it).
- **Upload, crop, store.** PNG, JPEG, WebP or SVG, up to 5 MB, cropped to a square (drag and zoom, with Padding and a
  Transparent, White or Colour Background, contrast checked: [accounts.md "Padding and background"](accounts.md#teams))
  with a live preview at its page's size and the sidebar's 24 px, stored as a 256 by 256 PNG or WebP data URL of at most 15 000
  characters (an SVG drawn to pixels at the crop). The server checks the role, the body's size (`413 logo_too_large`)
  and that the logo is a square PNG or WebP of 64 to 256 pixels whose bytes match its type (`400 logo_invalid`).
- **Where it is kept.** One `settings` row (owner `organisation:<id>`, scope `organisation-logo`): no new table, no
  migration. Deleting or merging the organisation removes it, and the frequent cron's sweep removes any left on an
  organisation that closed another way.
- **Where it shows.** At the top of the organisation's page, in place of its initial tile, and beside its name in
  its lists: the Inbox's Organisations rows and Merge Organisations. With none set, the initials and the organisation
  glyph show as before. It is built as the shared square logo (`SquareLogo`), which also fits the sidebar's 20 to 24 px
  slot, ready for the sidebar's organisation headings later; they keep their glyph for now. It reaches the Explorer
  in its one logo request (`GET /api/account/brand-kit/team-logos`, `organisations: { [id]: url }`, the
  organisations the person runs or is in) and on the organisation's page read (`organisation.logo`).
- **Audited.** Each change is in the organisation's audit log (`logo_changed`, `detail.removed` `'true'` when
  removed): "changed the organisation's logo", "removed the organisation's logo".
- `PUT /api/account/organisations/:id/logo { logo }` sets or replaces it; `DELETE` the same removes it.

## Merging organisations

An admin of two organisations can absorb one into the other (**Merge Organisations**, on the receiving
organisation's ⋯ menu; with no other organisation they run, it says so and how to become an admin of one): every team moves, every admin of the absorbed one becomes an admin of the receiving one,
open requests move with them, and the absorbed organisation is closed (`deletedAt`, `mergedInto`). Its billing
moves too ([../019-subscription/subscription.md](../019-subscription/subscription.md#organisations)): a merge is
refused (`409 both_subscribed`) while both pay for Pro, so nobody pays twice; cancel one first. The billing moves
first, so the teams never move without what pays for them; a merge accounts then refuses (the team cap, an admin no
longer of both) moves it back. The merge is one write that holds only while both organisations are live and their teams
together fit the cap, so two admins merging each into the other at once make one merge, never two closed organisations.

The dialog (owner's design, Option 1, Work Tracker 1837) stacks the two organisations as full-width rows, so neither
name is ever cut off, however long:

- **Merge**, first: a full-width picker button with the organisation's logo (else its initials), its full name
  (wrapping) and its teams and people ("4 teams · 23 people"), and a rose **Closes after** tag on the row's label.
  Pressing it opens a list of every other organisation the person runs, each with its logo, full name and counts and a
  tick on the chosen one (a listbox: arrow keys, Home and End, Enter or Space to choose, Escape or Tab to close without
  leaving the dialog). With one organisation to merge, the row shows it with no picker.
- A down arrow joins the rows.
- **Into**, below: this organisation's logo, full name and counts, and a green **Keeps its name** tag.
- Under them, what moves, then "<the closing organisation's full name> then closes, and this can't be undone."

The names come from the person's organisations list at once; the counts come from one read as the dialog opens
(`GET /api/account/organisations/:id/merge`: the other organisations the reader runs, each with its live teams and
its people, a person counted once whether in several teams or an admin too). Until it answers, or if it fails, the
rows show the names alone.

## Deleting a team from the organisation

Delete on a team's row (an organisation admin, or the team's admin) is the team's own Delete Team: the same
confirmation and the same deletion ([accounts.md](accounts.md#teams)): each of its documents goes to whoever made it, or
to the admin who deleted the team where their account is closed, one in the team's Trash to that person's Trash
([../004-index/one-explorer-contracts.md](../004-index/one-explorer-contracts.md#a-deleted-team)).

## The audit log

An organisation's changes go to the team audit log the index keeps ([../004-index/team-audit-log.md](../004-index/team-audit-log.md)),
under the organisation's own id, as one event kind, `organisation_changed`, its `detail.change` saying which: a team
created, renamed, deleted, added or moved out; an admin added or removed; a join request accepted or refused; the
organisation renamed or another merged into it; its logo set, replaced or removed; people imported from a CSV; and billing or Pro coverage changed (written for the subscription
service, which tells accounts). The organisation's admins read it on its **Audit Log** tab, the same toolbar and list as a team's (Help and Export
CSV at the tab bar's right end from `lg`); the index lets only an admin of the organisation now read it.

## Existing teams

Every team made before organisations moved into an organisation of its own (`0029_organisations.sql`): its name is
the team's organisation line, or the team's name when it had none, and the team's joined admins became its admins.
Nothing else changed. Teams of one company end up in separate organisations until an admin of both merges them, or
moves the teams across. Where that left two with one name, the later ones were renamed ("Organisation names are
unique").

## Limits

An organisation holds at most 200 teams (`409 organisation_team_limit`), so its pages and the index's answer stay
bounded; the 50-teams-a-person cap counts teams joined, never those entered. Names are cut to 80 characters, as a
team's are. A move the cap refuses changes nothing: an approved request stays open (not accepted, logged or told) and
the team's requests in the organisation it was leaving stay open too.

## The API

On both doors, as the team routes are ([accounts.md](accounts.md#the-api)):

| Route                                                                                                                   | Does                                                                                                                                                                                                                                                                                                                                                                                                              |
| ----------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /api/account/teams`                                                                                                | as before, each team with `organisationId`, and `organisations`: theirs, with their role                                                                                                                                                                                                                                                                                                                          |
| `POST /api/account/teams` `{ name, organisation?, organisationId?, joinOrganisationId? }`                               | in `organisationId` (its admins), or a new organisation named `organisation` or `name`; a taken name answers `409 organisation_name_taken` with `organisation: { id, name }`; `joinOrganisationId` makes it on its own and asks that organisation to add it (or makes it there, for its admin); `onItsOwn: true` with no organisation named makes it on its own, no organisation made (the welcome's empty field) |
| `GET /api/account/organisations/search?q=`                                                                              | `{ exact, matches }`: the live organisation named `q` (any length), and up to 8 whose name starts with it, or one of its words (3 characters or more); names and ids only; `429 rate_limited` past 30 a minute                                                                                                                                                                                                    |
| `POST /api/account/teams/:id/organisation` `{ name }`                                                                   | a team's admins: a new organisation named `name`, the team moved into it (`409 organisation_name_taken` with `organisation`)                                                                                                                                                                                                                                                                                      |
| `DELETE /api/account/teams/:id/organisation`                                                                            | a team's admins: Remove From Organisation, the team on its own (`{ organisationId, deleted }`, `deleted` when that organisation had no other team and closed; `409 not_in_organisation`)                                                                                                                                                                                                                          |
| `POST /api/account/teams/:id/organisation` `{ organisationId }`                                                         | a team's admins: asks that organisation's admins to take the team in (`{ requestId }`), replacing any other waiting; moves it at once for an admin of it (`{ moved: true }`)                                                                                                                                                                                                                                      |
| `POST /api/account/organisations/notices/:id/dismiss`                                                                   | dismisses one of the person's notices                                                                                                                                                                                                                                                                                                                                                                             |
| `GET /api/account/organisations/:id`                                                                                    | the organisation, its teams, and for admins its people and open requests (members: theirs)                                                                                                                                                                                                                                                                                                                        |
| `PATCH /api/account/organisations/:id` `{ name }`                                                                       | renames it (admins)                                                                                                                                                                                                                                                                                                                                                                                               |
| `PUT /api/account/organisations/:id/logo` `{ logo }`                                                                    | sets or replaces its logo (admins); `DELETE` removes it                                                                                                                                                                                                                                                                                                                                                           |
| `DELETE /api/account/organisations/:id`                                                                                 | deletes it once no team is left in it (admins; `409 organisation_not_empty` otherwise)                                                                                                                                                                                                                                                                                                                            |
| `POST /api/account/organisations/:id/admins` `{ userId }`                                                               | makes a member an admin (admins)                                                                                                                                                                                                                                                                                                                                                                                  |
| `DELETE /api/account/organisations/:id/admins/:userId`                                                                  | removes an admin, never the last (admins)                                                                                                                                                                                                                                                                                                                                                                         |
| `POST /api/account/organisations/:id/teams` `{ teamId }`                                                                | adds a team directly (an admin of both)                                                                                                                                                                                                                                                                                                                                                                           |
| `POST /api/account/organisations/:id/teams/:teamId/join`                                                                | an admin joins a team they entered, as a member                                                                                                                                                                                                                                                                                                                                                                   |
| `POST /api/account/organisations/:id/requests` `{ kind, teamId }`                                                       | asks to join a team (`join_team`) or for a team to move in (`add_team`)                                                                                                                                                                                                                                                                                                                                           |
| `POST /api/account/organisations/:id/requests/:req/accept`                                                              | approves (admins; a team's own admins for `join_team`)                                                                                                                                                                                                                                                                                                                                                            |
| `POST /api/account/organisations/:id/requests/:req/refuse`                                                              | declines (the same people), telling the person who asked                                                                                                                                                                                                                                                                                                                                                          |
| `GET /api/account/organisations/:id/merge`                                                                              | `{ choices: [{ id, name, teams, people }] }`: the other organisations the reader runs, with their counts, for Merge Organisations (admins of `:id`)                                                                                                                                                                                                                                                               |
| `POST /api/account/organisations/:id/merge` `{ from }`                                                                  | absorbs `from` (an admin of both)                                                                                                                                                                                                                                                                                                                                                                                 |
| `POST /api/account/organisations/:id/import` `{ rows, createMissingTeams, createTeams?, sendEmails, check, fileName? }` | Import From CSV (admins): `rows` (1,000 at most, each `{ row, firstName, lastName, email, team, role }`) checked, and with `check: true` only reported (`{ rows, counts, newTeams }`); without it applied, each team in one batch (`{ rows, counts, newTeams, teams, failedTeams, emailsFailed }`); `413 too_many_rows`, `400 rows_invalid`                                                                       |

For the subscription service, by its OAuth client credentials:

| Route                                                                                  | Does                                                                                                       |
| -------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `POST /api/account/internal/organisations/read` `{ organisationId, covered }`          | its name, admins, teams with members, and the seats `covered` (team ids, or `'all'`) count once per person |
| `POST /api/account/internal/organisations/event` `{ organisationId, actorId, change }` | writes a billing change to its audit log                                                                   |

A refusal is the team routes' words: `404 not_found` for someone outside the organisation (they learn nothing of
it), `403 admin_only`, `409 last_admin`, `409 already_requested`, `409 organisation_team_limit`,
`409 organisation_name_taken`. The Explorer asks
the subscription service before a merge (with Pro on), which answers `409 both_subscribed` while both pay.
