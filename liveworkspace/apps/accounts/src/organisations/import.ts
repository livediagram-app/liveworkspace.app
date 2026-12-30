// Import From CSV (liveworkspace/docs/specs/003-accounts/organisations.md "Importing people from a CSV", Work Tracker
// 1788): an organisation's admins add many people at once. The browser reads the file; accounts checks every row
// against the organisation's teams, people, invitations, domains and caps, and either reports what would happen
// (`check: true`, nothing written) or does it, checking everything again first. Each team's rows go in one batch, its
// creation included, so a team is never half imported; a team whose batch fails is reported and the others still go.
// Each person becomes an invited member of their team, exactly as an invitation from Invite People makes them.

import { inviteDaySpent } from '../teams/invite-day.ts';
import { cutText } from '@liveworkspace/model-core/text-cut';
import {
  type Actor,
  BUMP,
  cleanEmail,
  cleanTeamName,
  fail,
  ok,
  type Result,
  REV,
  type TeamRole,
} from '../teams/shared.ts';
import {
  memberLimitRefusal,
  MEMBERS_WITHOUT_PRO,
  type NewSpaceLimit,
  type SpaceLimit,
  withoutPro,
} from '../teams/space-limit.ts';
import { newDeclineToken } from '../teams/tokens.ts';
import { domainOf, onDomains, readDomains } from './domains.ts';
import {
  MAX_TEAMS_PER_ORGANISATION,
  ORGANISATION_TEAMS,
  organisationEvent,
  organisationStanding,
} from './shared.ts';

/** The most rows one import takes (organisations.md): a bigger file is split by its admin. */
export const MAX_IMPORT_ROWS = 1000;
/** Any field longer than this is cut: no column of the template needs more. */
const FIELD_MAX = 320;

/** One row as the browser read it from the file: `row` is its line number in the spreadsheet (the header is row 1). */
export interface ImportRowInput {
  row: number;
  firstName: string;
  lastName: string;
  email: string;
  team: string;
  role: string;
}

/** Why a row is skipped, each worded by the dialog. */
export type SkipReason =
  | 'email_invalid'
  | 'team_missing'
  | 'team_not_found'
  | 'team_ambiguous'
  | 'role_invalid'
  | 'duplicate'
  | 'already_in_team'
  | 'email_domain_restricted'
  | 'team_full'
  | 'organisation_team_limit'
  | 'team_failed';

export interface ImportRowOutcome extends ImportRowInput {
  outcome: 'add' | 'skip';
  /** The team's name as the organisation has it (or as it will be made), or the cell as typed when it isn't one. */
  teamName: string;
  /** The row's team is made by this import. */
  newTeam: boolean;
  /** The role it will have, or null when the cell isn't one. */
  roleValue: TeamRole | null;
  reason?: SkipReason;
  /** `duplicate`: the earlier row with the same address and team. */
  duplicateOf?: number;
  /** `email_domain_restricted`: the address's domain. */
  domain?: string;
}

export interface ImportCounts {
  add: number;
  teamsCreated: number;
  skipped: number;
}

export interface ImportReport {
  rows: ImportRowOutcome[];
  counts: ImportCounts;
  /** The teams this import makes, in the order the file first names them. */
  newTeams: string[];
}

/** What one team got from an applied import. */
export interface ImportedTeam {
  name: string;
  added: number;
  created: boolean;
  /** The names (or addresses) of its rows given Admin. */
  admins: string[];
}

export interface ImportDone extends ImportReport {
  teams: ImportedTeam[];
  /** Teams whose batch failed: none of their rows were written. */
  failedTeams: string[];
}

/** An invitation the import wrote, for its email: never sent back to the browser. */
export interface ImportedInvitation {
  email: string;
  teamName: string;
  declineToken: string;
}

/** The body's options, read loosely: anything but `true` is off (both are off by default). */
export interface ImportOptions {
  createMissingTeams: boolean;
  /** Team names made by this import even with Create Missing Teams off (the report's "Create <Team>"). */
  createTeams: string[];
  sendEmails: boolean;
  check: boolean;
  fileName: string | null;
}

const text = (value: unknown): string =>
  typeof value === 'string' ? cutText(value.trim(), FIELD_MAX) : '';

/** The body's rows: an array of at most MAX_IMPORT_ROWS objects, each field a string (anything else is empty). */
export function readImportRows(raw: unknown): Result<ImportRowInput[]> {
  if (!Array.isArray(raw)) return fail(400, 'rows_invalid');
  if (raw.length > MAX_IMPORT_ROWS) return fail(413, 'too_many_rows');
  const rows: ImportRowInput[] = [];
  for (const [index, item] of raw.entries()) {
    if (!item || typeof item !== 'object') return fail(400, 'rows_invalid');
    const r = item as Record<string, unknown>;
    const row = Number.isInteger(r.row) && (r.row as number) > 0 ? (r.row as number) : index + 2;
    rows.push({
      row,
      firstName: text(r.firstName),
      lastName: text(r.lastName),
      email: text(r.email),
      team: text(r.team),
      role: text(r.role),
    });
  }
  return ok(rows);
}

export function readImportOptions(body: Record<string, unknown>): ImportOptions {
  const names = Array.isArray(body.createTeams) ? body.createTeams : [];
  return {
    createMissingTeams: body.createMissingTeams === true,
    createTeams: names
      .filter((n): n is string => typeof n === 'string')
      .slice(0, MAX_TEAMS_PER_ORGANISATION),
    sendEmails: body.sendEmails === true,
    check: body.check === true,
    fileName: cutText(text(body.fileName), 120) || null,
  };
}

/** A team's name as the import compares it: the name as kept, in lower case. */
export const teamKey = (name: string): string | null => cleanTeamName(name)?.toLowerCase() ?? null;

/** The role a cell names: empty is Member; Member or Admin in any case; anything else none. */
export function roleOf(cell: string): TeamRole | null {
  const r = cell.trim().toLowerCase();
  if (r === '' || r === 'member') return 'member';
  if (r === 'admin') return 'admin';
  return null;
}

/** What the plan reads of the organisation, in one batch. */
export interface ImportContext {
  /** `limit`: the most people it may hold. */
  teams: { id: string; name: string; open: number; limit?: number }[];
  /** The same for a team this import makes. */
  newTeamLimit?: number;
  /** `${teamId} ${email}` for each address already in a team or invited to it. */
  existing: Set<string>;
  domains: string[];
}

interface PlannedTeam {
  id: string | null;
  name: string;
  open: number;
  limit?: number;
}

/**
 * Every row's outcome, in file order (pure: the same context and rows give the same answer). Checks run in the order
 * the spec lists them, and the first a row fails is its reason.
 */
export function planImport(
  rows: readonly ImportRowInput[],
  context: ImportContext,
  options: Pick<ImportOptions, 'createMissingTeams' | 'createTeams'>,
): ImportReport {
  const byKey = new Map<string, PlannedTeam[]>();
  for (const t of context.teams) {
    const key = teamKey(t.name);
    if (!key) continue;
    byKey.set(key, [...(byKey.get(key) ?? []), { ...t }]);
  }
  const alsoCreate = new Set(options.createTeams.map(teamKey).filter((k): k is string => !!k));
  const made = new Map<string, PlannedTeam>();
  const newTeams: string[] = [];
  let teamCount = context.teams.length;
  // The first row of each address and team, for the duplicate's "as row N".
  const seen = new Map<string, number>();
  const out: ImportRowOutcome[] = [];
  for (const input of rows) {
    const base = { ...input, teamName: input.team, newTeam: false, roleValue: roleOf(input.role) };
    const skip = (reason: SkipReason, more: Partial<ImportRowOutcome> = {}): void => {
      out.push({ ...base, ...more, outcome: 'skip', reason });
    };
    const email = cleanEmail(input.email);
    if (!email) {
      skip('email_invalid');
      continue;
    }
    const key = teamKey(input.team);
    if (!key) {
      skip('team_missing');
      continue;
    }
    if (!base.roleValue) {
      skip('role_invalid');
      continue;
    }
    const found = byKey.get(key);
    if (found && found.length > 1) {
      skip('team_ambiguous', { teamName: found[0]!.name });
      continue;
    }
    let team = found?.[0] ?? made.get(key);
    const isNew = !found;
    if (!team && !(options.createMissingTeams || alsoCreate.has(key))) {
      skip('team_not_found', { teamName: cleanTeamName(input.team) ?? input.team });
      continue;
    }
    const teamName = team?.name ?? cleanTeamName(input.team)!;
    const at = { teamName, newTeam: isNew };
    if (!onDomains(email, context.domains)) {
      skip('email_domain_restricted', { ...at, domain: domainOf(email) ?? '' });
      continue;
    }
    const pair = `${key} ${email}`;
    const earlier = seen.get(pair);
    if (earlier !== undefined) {
      skip('duplicate', { ...at, duplicateOf: earlier });
      continue;
    }
    seen.set(pair, input.row);
    if (team?.id && context.existing.has(`${team.id} ${email}`)) {
      skip('already_in_team', at);
      continue;
    }
    if (!team) {
      if (teamCount >= MAX_TEAMS_PER_ORGANISATION) {
        skip('organisation_team_limit', at);
        continue;
      }
      team = { id: null, name: teamName, open: 0, limit: context.newTeamLimit };
      made.set(key, team);
      newTeams.push(teamName);
      teamCount++;
    }
    if (team.open >= (team.limit ?? MEMBERS_WITHOUT_PRO)) {
      skip('team_full', at);
      continue;
    }
    team.open++;
    out.push({ ...base, ...at, email, outcome: 'add' });
  }
  return { rows: out, counts: countsOf(out, newTeams.length), newTeams };
}

function countsOf(rows: readonly ImportRowOutcome[], teamsCreated: number): ImportCounts {
  const add = rows.filter((r) => r.outcome === 'add').length;
  return { add, teamsCreated, skipped: rows.length - add };
}

/** The organisation's teams, the addresses of these rows already in or invited to them, and its domains. */
async function readContext(
  db: D1Database,
  organisationId: string,
  rows: readonly ImportRowInput[],
): Promise<ImportContext> {
  const emails = JSON.stringify([
    ...new Set(rows.map((r) => cleanEmail(r.email)).filter((e): e is string => !!e)),
  ]);
  const [teams, existing] = await db.batch<Record<string, unknown>>([
    db
      .prepare(
        `SELECT t.id, t.name,
                (SELECT COUNT(*) FROM team_member c WHERE c.teamId = t.id AND c.status IN ('invited', 'joined'))
                  AS open
         FROM team t WHERE t.organisationId = ? AND t.deletedAt IS NULL
         ORDER BY t.createdAt, t.id LIMIT ?`,
      )
      .bind(organisationId, MAX_TEAMS_PER_ORGANISATION),
    // The address a row was invited at, or the account's own address for someone who joined under another.
    db
      .prepare(
        `SELECT m.teamId, m.email FROM team_member m JOIN team t ON t.id = m.teamId
         WHERE t.organisationId = ?1 AND t.deletedAt IS NULL AND m.status IN ('invited', 'joined')
           AND m.email IN (SELECT value FROM json_each(?2))
         UNION
         SELECT m.teamId, lower(u.email) FROM team_member m JOIN team t ON t.id = m.teamId
           JOIN "user" u ON u.id = m.userId
         WHERE t.organisationId = ?1 AND t.deletedAt IS NULL AND m.status = 'joined'
           AND lower(u.email) IN (SELECT value FROM json_each(?2))`,
      )
      .bind(organisationId, emails),
  ]);
  return {
    teams: ((teams?.results ?? []) as { id: string; name: string; open: number }[]).map((t) => ({
      id: t.id,
      name: t.name,
      open: Number(t.open) || 0,
    })),
    existing: new Set(
      ((existing?.results ?? []) as { teamId: string; email: string }[]).map(
        (r) => `${r.teamId} ${r.email}`,
      ),
    ),
    domains: await readDomains(db, organisationId),
  };
}

/** How many people each team, and one this import makes, may hold (teams/space-limit.ts). */
export interface ImportLimits {
  of: SpaceLimit;
  ofNew: NewSpaceLimit;
}

const LIMITS_AT_ONCE = 6;

/** `context` with the limit of every team these rows add to, each asked about with all its rows in it; null when nobody
 *  can say, so an import is never half refused by a guess. */
async function withLimits(
  context: ImportContext,
  organisationId: string,
  rows: readonly ImportRowInput[],
  limits: ImportLimits,
): Promise<ImportContext | null> {
  const adding = new Map<string, number>();
  for (const { team } of rows) {
    const key = teamKey(team);
    if (key) adding.set(key, (adding.get(key) ?? 0) + 1);
  }
  const known = context.teams.filter((t) => t.id && adding.has(teamKey(t.name) ?? ''));
  for (let i = 0; i < known.length; i += LIMITS_AT_ONCE) {
    const read = await Promise.all(
      known.slice(i, i + LIMITS_AT_ONCE).map(async (team) => {
        // The last row's place: as many people as would be in it already by then.
        const before = team.open + adding.get(teamKey(team.name)!)! - 1;
        const limit = await limits.of(team.id!, before);
        if (limit !== 'unknown') team.limit = limit;
        return limit;
      }),
    );
    if (read.includes('unknown')) return null;
  }
  const names = new Set(context.teams.map((t) => teamKey(t.name)));
  const most = Math.max(0, ...[...adding].map(([key, count]) => (names.has(key) ? 0 : count)));
  const newTeamLimit = most > 0 ? await limits.ofNew(organisationId, most) : undefined;
  return newTeamLimit === 'unknown' ? null : { ...context, newTeamLimit };
}

/** What the rows a team gets are written as: one JSON array bound once, so a team of 200 is three statements. */
interface Invitee {
  id: string;
  email: string;
  role: TeamRole;
  hash: string;
}

/**
 * A statement that fails its batch unless `condition` holds: it inserts team_seq's one row again (its primary key
 * refuses it) only when the condition is false, and D1 rolls the whole batch back on that error.
 */
function failUnless(db: D1Database, condition: string, args: unknown[]): D1PreparedStatement {
  return db
    .prepare(`INSERT INTO team_seq (id, value) SELECT 1, 0 WHERE NOT (${condition})`)
    .bind(...args);
}

/**
 * One team's batch: the team (when this import makes it), every invitation, the declined answers they replace, and
 * the team's audit event. D1 runs a batch as one transaction, so it is all or nothing: a unique clash (someone invited
 * the same address a moment ago) or the organisation reaching its cap throws, and none of it stays.
 */
function teamStatements(
  db: D1Database,
  actor: Actor,
  organisation: { id: string; name: string },
  team: { id: string; name: string; created: boolean },
  invitees: readonly Invitee[],
  limit: number,
  sendEmails: boolean,
  now: number,
): D1PreparedStatement[] {
  const list = JSON.stringify(invitees);
  // Off, an invitation is never emailed, nor reminded: each reminder is stamped skipped (0), as the sweep does.
  const reminder = sendEmails ? null : 0;
  const statements: D1PreparedStatement[] = [];
  if (team.created) {
    statements.push(
      db.prepare(BUMP),
      db
        .prepare(
          `INSERT INTO team (id, name, organisation, organisationId, createdAt, updatedAt, rev)
           SELECT ?, ?, NULL, ?, ?, ?, ${REV}
           WHERE ${ORGANISATION_TEAMS} < ? AND EXISTS (SELECT 1 FROM organisation WHERE id = ? AND deletedAt IS NULL)`,
        )
        .bind(
          team.id,
          team.name,
          organisation.id,
          now,
          now,
          organisation.id,
          MAX_TEAMS_PER_ORGANISATION,
          organisation.id,
        ),
      // A team the cap refused makes the batch fail, so nothing of it is left behind.
      failUnless(db, 'EXISTS (SELECT 1 FROM team WHERE id = ?)', [team.id]),
      organisationEvent(db, {
        organisationId: organisation.id,
        organisationName: organisation.name,
        change: 'team_created',
        actor,
        at: now,
        detail: { targetTeamId: team.id, targetTeamName: team.name, imported: '1' },
      }),
    );
  }
  statements.push(
    db.prepare(BUMP),
    // One rev for the team's rows: the change feed pages by (rev, id), so rows sharing one are each read once.
    db
      .prepare(
        `INSERT INTO team_member (id, teamId, userId, email, role, status, invitedBy, createdAt, updatedAt, rev,
                                  declineTokenHashes, clockStartedAt, reminder1SentAt, reminder2SentAt, reminder3SentAt)
         SELECT json_extract(j.value, '$.id'), ?1, NULL, json_extract(j.value, '$.email'),
                json_extract(j.value, '$.role'), 'invited', ?2, ?3, ?3, ${REV}, json_extract(j.value, '$.hash'), ?3,
                ?4, ?4, ?4
         FROM json_each(?5) j
         WHERE EXISTS (SELECT 1 FROM team WHERE id = ?1 AND deletedAt IS NULL)`,
      )
      .bind(team.id, actor.id, now, reminder, list),
    // Every row went in, or the batch fails: a team closed or full since the check leaves nothing half done.
    failUnless(
      db,
      `(SELECT COUNT(*) FROM team_member WHERE teamId = ?1
          AND id IN (SELECT json_extract(value, '$.id') FROM json_each(?2))) = ?3
       AND (SELECT COUNT(*) FROM team_member WHERE teamId = ?1 AND status IN ('invited', 'joined')) <= ?4`,
      [team.id, list, invitees.length, limit],
    ),
    // An address that turned an earlier invitation down is invited afresh, as Invite People does.
    db.prepare(BUMP),
    db
      .prepare(
        `UPDATE team_member SET status = 'removed', updatedAt = ?, rev = ${REV}
         WHERE teamId = ? AND status = 'declined'
           AND email IN (SELECT json_extract(value, '$.email') FROM json_each(?))`,
      )
      .bind(now, team.id, list),
  );
  return statements;
}

/** Whose name a row reads as: First and Last Name, or the address. */
const personName = (r: ImportRowInput) =>
  [r.firstName, r.lastName].filter(Boolean).join(' ') || r.email;

/**
 * Import From CSV, its admins only. With `check` it answers the report and writes nothing; otherwise it checks again
 * and applies every row that passes, a team at a time, then writes one `people_imported` event. Answers the report
 * (rows that failed with their team marked `team_failed`), each team's outcome, and the invitations to email.
 */
export async function importPeople(
  db: D1Database,
  actor: Actor,
  organisationId: string,
  rawRows: unknown,
  options: ImportOptions,
  // Takes the import's emails from the person's day (teams/invite-day.ts): false refuses it before anything is saved.
  takeEmails: (count: number) => Promise<boolean>,
  now = Date.now(),
  limits: ImportLimits = { of: withoutPro, ofNew: withoutPro },
): Promise<Result<ImportReport | (ImportDone & { invitations: ImportedInvitation[] })>> {
  const standing = await organisationStanding(db, organisationId, actor.id);
  if (!standing?.role) return fail(404, 'not_found');
  if (standing.role !== 'admin') return fail(403, 'admin_only');
  const read = readImportRows(rawRows);
  if (!read.ok) return read;
  const rows = read.value;
  if (rows.length === 0) return fail(400, 'rows_invalid');
  const context = await withLimits(
    await readContext(db, organisationId, rows),
    organisationId,
    rows,
    limits,
  );
  if (!context) return memberLimitRefusal('unknown');
  const report = planImport(rows, context, options);
  if (options.check) return ok(report);
  if (options.sendEmails) {
    const emails = report.rows.filter((r) => r.outcome === 'add').length;
    if (emails > 0 && !(await takeEmails(emails))) return inviteDaySpent();
  }

  // The rows to write, by team, in the order the file first names each.
  const ids = new Map(context.teams.map((t) => [teamKey(t.name)!, t.id]));
  const groups = new Map<
    string,
    { name: string; id: string; created: boolean; rows: ImportRowOutcome[] }
  >();
  for (const r of report.rows) {
    if (r.outcome !== 'add') continue;
    const key = teamKey(r.teamName)!;
    let group = groups.get(key);
    if (!group) {
      const id = r.newTeam ? crypto.randomUUID() : ids.get(key)!;
      group = { name: r.teamName, id, created: r.newTeam, rows: [] };
      groups.set(key, group);
    }
    group.rows.push(r);
  }

  const limitOfTeam = new Map(context.teams.map((t) => [teamKey(t.name), t.limit]));
  const limitFor = (key: string) =>
    (limitOfTeam.has(key) ? limitOfTeam.get(key) : context.newTeamLimit) ?? MEMBERS_WITHOUT_PRO;
  const organisation = { id: organisationId, name: standing.name };
  const teams: ImportedTeam[] = [];
  const failedTeams: string[] = [];
  const failed = new Set<string>();
  const invitations: ImportedInvitation[] = [];
  for (const [key, group] of groups) {
    const invitees: Invitee[] = [];
    const tokens: string[] = [];
    for (const r of group.rows) {
      const id = crypto.randomUUID();
      const decline = await newDeclineToken(id);
      invitees.push({ id, email: r.email, role: r.roleValue!, hash: decline.hash });
      tokens.push(decline.token);
    }
    try {
      await db.batch(
        teamStatements(
          db,
          actor,
          organisation,
          group,
          invitees,
          limitFor(key),
          options.sendEmails,
          now,
        ),
      );
    } catch (err) {
      console.error('[organisations] import: a team failed', err);
      failed.add(key);
      failedTeams.push(group.name);
      continue;
    }
    teams.push({
      name: group.name,
      added: group.rows.length,
      created: group.created,
      admins: group.rows.filter((r) => r.roleValue === 'admin').map(personName),
    });
    group.rows.forEach((r, i) =>
      invitations.push({ email: r.email, teamName: group.name, declineToken: tokens[i]! }),
    );
  }

  // A failed team's rows are skipped after all, saying so.
  const rowsDone = report.rows.map((r) =>
    r.outcome === 'add' && failed.has(teamKey(r.teamName)!)
      ? { ...r, outcome: 'skip' as const, reason: 'team_failed' as const }
      : r,
  );
  const created = teams.filter((t) => t.created).map((t) => t.name);
  const done: ImportDone = {
    rows: rowsDone,
    counts: countsOf(rowsDone, created.length),
    newTeams: created,
    teams,
    failedTeams,
  };
  if (done.counts.add > 0) {
    await db.batch([
      organisationEvent(db, {
        organisationId,
        organisationName: standing.name,
        change: 'people_imported',
        actor,
        at: now,
        detail: {
          added: String(done.counts.add),
          teams: String(teams.length),
          created: created.join(', ') || null,
          skipped: String(done.counts.skipped),
          emails: options.sendEmails ? 'true' : 'false',
          file: options.fileName,
        },
      }),
    ]);
  }
  return ok({ ...done, invitations });
}
