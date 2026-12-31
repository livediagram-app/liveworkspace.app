# Organisations: blueprint

The engineering of [../organisations.md](../organisations.md).

## Files

- `migrations/0029_organisations.sql`: `organisation`, `organisation_admin`, `organisation_request`,
  `team.organisationId`, and the move of every existing team into an organisation of its own (`org_<teamId>`).
- `src/organisations/shared.ts`: limits, ids, the `organisation_changed` event statement, name cleaning.
- `src/organisations/reads.ts`: an account's organisations (`listMyOrganisations`), one organisation's page
  (`readOrganisation`: teams, people, requests, by role), Merge Organisations' choices (`readMergeChoices`: the other
  organisations the reader runs, each with its live teams and its people counted once, in one statement), the authority check (`organisationRole`), the internal read
  for the subscription service (`organisationBilling`: admins, teams with members, seats counted once).
- `src/organisations/writes.ts`: making one with a team, renaming, adding a team directly, requests and their
  answers, an admin joining a team they entered, merging, deleting one left with no team (`deleteOrganisation`, the
  emptiness checked in the deleting statement), and closing an account's admin rows.
- `src/organisations/admins.ts`: `addOrganisationAdmin`, and `removeOrganisationAdmin` with the last-admin guard in the
  statement, after what they run in the teams they aren't in has stopped (`teams/leaving.ts`).
- `migrations/0030_unique_organisation_names.sql`: `organisation.nameKey` and its unique index over live organisations
  (`organisation_name_key_uq`), `organisation_notice`, and the existing duplicates: the first of each plain-ASCII name
  keyed, each later one renamed "<name> (n)" (when that is free and fits 80 characters), its admins told and its audit
  log written; anything left unkeyed is for the Worker.
- `src/organisations/names.ts`: the name's key (`organisationNameKey`: NFKD, marks dropped, lower case, spaces
  collapsed), the exact lookup and the search (`findOrganisationByName`, `searchOrganisations`), and the keying pass
  (`keyOrganisationNames`: unkeyed live organisations, oldest first, keyed or renamed to the first free "(n)"), run by
  the frequent cron and before every name check.
- `src/organisations/notices.ts`: `organisation_notice` rows (statements queued in the batch that makes their change),
  the person's Inbox read (`readOrganisationInbox`: requests waiting on organisations they run, and their notices),
  dismissing, and the daily sweep of notices over 90 days old.
- `src/organisations/moves.ts`: Change Organisation (`moveTeamToNewOrganisation`, `askToAddTeam`) and a team's request
  waiting (`pendingMoveOf`, read with the team's members).
- `src/organisations/routes.ts`: `/api/account/organisations/…` on both doors (`organisationRoutes`), with `search`
  (limited by `ORGANISATION_SEARCH_LIMITER`, 30 a minute per person) and `notices/:id/dismiss`.
- `src/teams/reads.ts`: `getTeamAuthority` (a team's admin by membership, or by being its organisation's admin),
  used by every admin-only team write and the team's members read; `teamsClaim(db, userId, { entered: true })` adds
  the teams entered as an organisation's admin, `via: 'organisation'`, for the index's and the apps' "now" answers,
  never for a minted token.
- `src/organisations/import.ts`: Import From CSV (`importPeople`): the rows checked against the organisation's teams,
  members, invitations, domains and caps (`planImport`, pure over what one batch of reads returns), reported with
  `check: true`, else applied one team at a time: a team made with it and every invitation in one batch (a
  `json_each` insert, one rev for the team's rows), so a team is never half imported. Emails after the writes, ten at a
  time; with emails off each invitation's reminders are stamped skipped (0), so none is sent.
- `packages/explorer/src/organisations/csv-import.ts`: the client side: a left-to-right CSV reader (`parseCsv`), the
  header match and the file's own refusals (`readPeopleFile`), the template and the skipped rows file.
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

- A team has an `organisationId`, or none while it stands on its own (made asking to join, or declined).
- No two live organisations share a `nameKey` (`organisation_name_key_uq`); a write that would answers
  `409 organisation_name_taken`. The key is computed in the Worker only (`organisationNameKey`), so SQL never
  compares names; the migration's plain-ASCII key (`lower`, spaces collapsed, trimmed) is the same function's answer
  for those names.
- A team has at most one open `add_team` request: asking again refuses the others (`answeredBy` null) in the same batch.
- A request's asker learns nothing of the organisation: the request stores only ids, and the organisation's page stays
  `404` for anyone outside it.
- An organisation keeps an admin: `removeOrganisationAdmin` deletes only `WHERE (SELECT COUNT(*) …) > 1`, so two
  admins removing each other at once can't both pass.
- An organisation holds at most `MAX_TEAMS_PER_ORGANISATION` (200) live teams, checked again inside the insert or
  move.
- One open request per kind, team and person (`organisation_request_open_uq`).
- An import writes a team's rows together or not at all; it never writes a row it would report skipped, and never
  writes on `check: true`.

## Tests

`src/organisations/organisations.test.ts` (data), `src/organisations/routes.test.ts` (the four roles, each allowed and
refused, over the session door), `src/organisations-migration.test.ts` (the move of existing teams, nothing lost),
`src/organisations/import.test.ts` (Import From CSV: every check, both options, the roles, the row cap, a team's batch
failing alone), `packages/explorer/src/organisations/csv-import.test.ts` (parsing, headers, a CPU-time worst case),
`src/organisations/names.test.ts` (keys, lookup, search, the keying pass), `src/organisations/moves.test.ts` (asking,
approving, declining, Change Organisation, the roles), `src/unique-names-migration.test.ts` (duplicates kept, renamed,
told, never merged).
