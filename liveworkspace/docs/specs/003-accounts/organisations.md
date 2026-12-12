# Organisations

A company with several teams groups them in an **organisation**: one place where its admins create and run every team
in it, see everyone in it, and pay for Pro for the teams it chooses (Work Tracker 1540, owner's decisions of
2026-12-11). Organisations are the liveworkspace account's, like teams ([accounts.md](accounts.md#teams)): the same
organisation in every app, kept by the accounts Worker beside its teams (`migrations/0029_organisations.sql`).

## What an organisation is

- **Every team belongs to exactly one organisation.** A team's organisation is no longer a free-text line: it is the
  organisation the team is in, and the team's page names it where the line was.
- **Making a team with no organisation makes one.** New Team from the sidebar's Spaces heading makes the team and a
  new organisation for it, named by the dialog's Organisation field, or by the team's name when it is left empty;
  its creator is that organisation's admin. New Team from an organisation's heading or page makes the team inside
  that organisation (its admins only). The welcome's Team step offers the same two: a new organisation, named or
  not, or one the person runs, made with the dialog's own call (onboarding.md "Team").
- **Two roles: Admin and Member.** An organisation's admins are rows of their own (`organisation_admin`). Its members
  are everyone who has joined one of its teams; nobody is a member without a team. An admin need not be in any
  team.
- **An organisation never loses its last admin.** Removing the last one answers `409 last_admin`, checked inside the
  write. Closing the account of an organisation's only admin passes the role to the longest-standing admin of one of
  its teams (else its longest-standing member) before the account goes.
- **Only admins change an organisation**: its name, its teams, its admins, its join requests and its billing. A
  member reads the directory of its teams and asks to join one.

| Who may                                                     | Org admin | Org member | Team admin (not org admin) | Team member |
| ----------------------------------------------------------- | --------- | ---------- | -------------------------- | ----------- |
| See the organisation's teams (the directory)                | ✓         | ✓          | ✓                          | ✓           |
| See its people and their roles                              | ✓         |            |                            |             |
| Rename it, make or remove its admins, merge another into it | ✓         |            |                            |             |
| Create a team in it                                         | ✓         |            |                            |             |
| Rename, delete or enter any team in it, run its people      | ✓         |            | their own team             |             |
| Ask to join one of its teams                                |           | ✓          | ✓                          | ✓           |
| Accept or refuse a request to join a team                   | ✓         |            | their own team             |             |
| Add their team to another organisation directly             | ✓ of both |            |                            |             |
| Ask for their team to move into another organisation        |           |            | ✓                          |             |
| Accept or refuse a team moving in                           | ✓         |            |                            |             |
| Choose which teams get Pro, subscribe, manage billing       | ✓         |            |                            |             |

Admin and Member above mean as the organisation has them now: every write asks the database, never a token.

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

## The directory and asking to join

Every member of an organisation sees its **Teams** tab as a directory: each team's name, members and admins, and,
for a team they are not in, **Ask to Join**. The request waits in the organisation's **Join Requests**, for its
admins and the team's own admins, who **Accept** (the person joins the team as a member, as if they had accepted
an invitation) or **Refuse**. One open request per person and team; asking again while one waits changes nothing.

## A team joining an organisation

A team moves from its organisation into another one of two ways:

- **Added directly** by someone who is an admin of the team (by their own membership) and an admin of the
  organisation it moves into: **Add a Team** on that organisation's Teams tab lists the teams they run elsewhere.
- **Asked for** by an admin of the team: **Add a Team** on an organisation they are a member of, where they are not
  its admin, sends a request (`add_team`) that the organisation's admins accept or refuse in Join Requests.

Moving keeps everything of the team (its people, documents, links and billing); its old organisation keeps its
admins even when it is left with no team.

## Merging organisations

An admin of two organisations can absorb one into the other (**Merge Into This Organisation**, on the receiving
organisation's ⋯ menu): every team moves, every admin of the absorbed one becomes an admin of the receiving one,
open requests move with them, and the absorbed organisation is closed (`deletedAt`, `mergedInto`). Its billing
moves too ([../019-subscription/subscription.md](../019-subscription/subscription.md#organisations)): a merge is
refused (`409 both_subscribed`) while both pay for Pro, so nobody pays twice; cancel one first.

## Deleting a team from the organisation

Delete on a team's row (an organisation admin, or the team's admin) is the team's own Delete Team: the same
confirmation and the same deletion ([accounts.md](accounts.md#teams)): its documents go where a deleted team's
always go, and a team's Trash empties on its own schedule.

## The audit log

An organisation's changes go to the team audit log the index keeps ([../004-index/team-audit-log.md](../004-index/team-audit-log.md)),
under the organisation's own id, as one event kind, `organisation_changed`, its `detail.change` saying which: a team
created, renamed, deleted, added or moved out; an admin added or removed; a join request accepted or refused; the
organisation renamed or another merged into it; and billing or Pro coverage changed (written for the subscription
service, which tells accounts). The organisation's admins read it on its **Audit Log** tab; the index lets only an
admin of the organisation now read it.

## Existing teams

Every team made before organisations moved into an organisation of its own (`0029_organisations.sql`): its name is
the team's organisation line, or the team's name when it had none, and the team's joined admins became its admins.
Nothing else changed. Teams of one company end up in separate organisations until an admin of both merges them, or
moves the teams across.

## Limits

An organisation holds at most 200 teams (`409 organisation_team_limit`), so its pages and the index's answer stay
bounded; the 50-teams-a-person cap counts teams joined, never those entered. Names are cut to 80 characters, as a
team's are.

## The API

On both doors, as the team routes are ([accounts.md](accounts.md#the-api)):

| Route                                                                | Does                                                                                       |
| -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| `GET /api/account/teams`                                             | as before, each team with `organisationId`, and `organisations`: theirs, with their role   |
| `POST /api/account/teams` `{ name, organisation?, organisationId? }` | in `organisationId` (its admins), or a new organisation named `organisation` or `name`     |
| `GET /api/account/organisations/:id`                                 | the organisation, its teams, and for admins its people and open requests (members: theirs) |
| `PATCH /api/account/organisations/:id` `{ name }`                    | renames it (admins)                                                                        |
| `DELETE /api/account/organisations/:id`                              | deletes it once no team is left in it (admins; `409 organisation_not_empty` otherwise)     |
| `POST /api/account/organisations/:id/admins` `{ userId }`            | makes a member an admin (admins)                                                           |
| `DELETE /api/account/organisations/:id/admins/:userId`               | removes an admin, never the last (admins)                                                  |
| `POST /api/account/organisations/:id/teams` `{ teamId }`             | adds a team directly (an admin of both)                                                    |
| `POST /api/account/organisations/:id/teams/:teamId/join`             | an admin joins a team they entered, as a member                                            |
| `POST /api/account/organisations/:id/requests` `{ kind, teamId }`    | asks to join a team (`join_team`) or for a team to move in (`add_team`)                    |
| `POST /api/account/organisations/:id/requests/:req/accept`           | accepts (admins; a team's own admins for `join_team`)                                      |
| `POST /api/account/organisations/:id/requests/:req/refuse`           | refuses (the same people)                                                                  |
| `POST /api/account/organisations/:id/merge` `{ from }`               | absorbs `from` (an admin of both)                                                          |

For the subscription service, by its OAuth client credentials:

| Route                                                                                  | Does                                                                                                       |
| -------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `POST /api/account/internal/organisations/read` `{ organisationId, covered }`          | its name, admins, teams with members, and the seats `covered` (team ids, or `'all'`) count once per person |
| `POST /api/account/internal/organisations/event` `{ organisationId, actorId, change }` | writes a billing change to its audit log                                                                   |

A refusal is the team routes' words: `404 not_found` for someone outside the organisation (they learn nothing of
it), `403 admin_only`, `409 last_admin`, `409 already_requested`, `409 organisation_team_limit`. The Explorer asks
the subscription service before a merge (with Pro on), which answers `409 both_subscribed` while both pay.
