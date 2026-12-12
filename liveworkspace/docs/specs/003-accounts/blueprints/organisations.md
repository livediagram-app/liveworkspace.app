# Organisations: blueprint

The engineering of [../organisations.md](../organisations.md).

## Files

- `migrations/0029_organisations.sql`: `organisation`, `organisation_admin`, `organisation_request`,
  `team.organisationId`, and the move of every existing team into an organisation of its own (`org_<teamId>`).
- `src/organisations/shared.ts`: limits, ids, the `organisation_changed` event statement, name cleaning.
- `src/organisations/reads.ts`: an account's organisations (`listMyOrganisations`), one organisation's page
  (`readOrganisation`: teams, people, requests, by role), the authority check (`organisationRole`), the internal read
  for the subscription service (`organisationBilling`: admins, teams with members, seats counted once).
- `src/organisations/writes.ts`: making one with a team, renaming, admins (`addOrganisationAdmin`,
  `removeOrganisationAdmin` with the last-admin guard in the statement), adding a team directly, requests and their
  answers, an admin joining a team they entered, merging, deleting one left with no team (`deleteOrganisation`, the
  emptiness checked in the deleting statement), and closing an account's admin rows.
- `src/organisations/routes.ts`: `/api/account/organisations/…` on both doors (`organisationRoutes`).
- `src/teams/reads.ts`: `getTeamAuthority` (a team's admin by membership, or by being its organisation's admin),
  used by every admin-only team write and the team's members read; `teamsClaim(db, userId, { entered: true })` adds
  the teams entered as an organisation's admin, `via: 'organisation'`, for the index's and the apps' "now" answers,
  never for a minted token.
- `src/account-api/index-door.ts`: `index/teams` answers `{ teams, organisations }`, the organisations the person
  runs, so the index lets an organisation's admin read its audit log.
- `src/account-api/internal.ts`: `organisations/read` and `organisations/event` for the subscription service.

## Authority

`getTeamAuthority(db, teamId, userId)` reads the team, the person's joined row and whether they are an admin of the
team's organisation, in one statement. A joined admin is an admin; a joined member who is the organisation's admin is
an admin; someone in no row who is its admin is an admin with `memberId: null` and `via: 'organisation'`; anyone else
is nobody (`404 not_found`). A write keyed on "self" (leaving) compares `memberId`, which is null for an entered team,
so an entering admin never "leaves" a team they are not in.

## Invariants

- Every team has an `organisationId` (the migration fills the old ones; `createTeam` always sets it).
- An organisation keeps an admin: `removeOrganisationAdmin` deletes only `WHERE (SELECT COUNT(*) …) > 1`, so two
  admins removing each other at once can't both pass.
- An organisation holds at most `MAX_TEAMS_PER_ORGANISATION` (200) live teams, checked again inside the insert or
  move.
- One open request per kind, team and person (`organisation_request_open_uq`).

## Tests

`src/organisations/organisations.test.ts` (data), `src/organisations/routes.test.ts` (the four roles, each allowed and
refused, over the session door), `src/organisations-migration.test.ts` (the move of existing teams, nothing lost).
