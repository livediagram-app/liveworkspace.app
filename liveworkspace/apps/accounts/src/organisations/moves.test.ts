import { beforeEach, describe, expect, it } from 'vitest';
import { handleAccountApi } from '../account-api.ts';
import type { Auth } from '../auth.ts';
import type { Env } from '../env.ts';
import { addUser, testD1 } from '../test-d1.ts';
import { teamsClaim } from '../teams.ts';
import { sweepNotices, NOTICE_KEEP_MS } from './notices.ts';
import {
  closeEmptyOrganisations,
  EMPTY_ORGANISATION_GRACE_MS,
  MAX_TEAMS_PER_ORGANISATION,
} from './shared.ts';

// Unique organisation names, asking to join and Change Organisation (liveworkspace/docs/specs/003-accounts/
// organisations.md "Organisation names are unique", "Changing a team's organisation", "Telling people"), over the
// session's door, by role: Ada runs Just Eat Takeaway (its admin), Bea is a member of it (in Kitchen), Cy runs a team
// of his own elsewhere, Eve is in none of it.

const BASE = 'https://liveworkspace.app';
const PEOPLE = {
  ada: { id: 'user_ada', name: 'Ada', email: 'ada@example.com' },
  bea: { id: 'user_bea', name: 'Bea', email: 'bea@example.com' },
  cy: { id: 'user_cy', name: 'Cy', email: 'cy@example.com' },
  eve: { id: 'user_eve', name: 'Eve', email: 'eve@example.com' },
} as const;
type Who = keyof typeof PEOPLE;

let db: D1Database;
let env: Env;
let signedIn: Who = 'ada';
const auth = {
  api: {
    getSession: async () => ({ user: { ...PEOPLE[signedIn], emailVerified: true }, session: {} }),
  },
} as unknown as Auth;

async function as(who: Who, path: string, method = 'GET', body?: unknown) {
  signedIn = who;
  const res = await handleAccountApi(
    new Request(`${BASE}/api/account${path}`, {
      method,
      headers: {
        'content-type': 'application/json',
        ...(method === 'GET' ? {} : { origin: BASE }),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    }),
    env,
    auth,
  );
  return { status: res.status, body: (await res.json().catch(() => null)) as Record<string, any> };
}

let jet: string;
let kitchen: string;

beforeEach(async () => {
  const d1 = testD1();
  db = d1.db;
  for (const p of Object.values(PEOPLE)) addUser(d1.sql, p);
  env = {
    BASE_URL: BASE,
    EMAIL_FROM: 'sign-in@liveworkspace.app',
    AUTH_DB: db,
    ENVIRONMENT: 'production',
    BETTER_AUTH_SECRET: 'test-secret-test-secret-test-secret',
  } as unknown as Env;
  const made = await as('ada', '/teams', 'POST', {
    name: 'Kitchen',
    organisation: 'Just Eat Takeaway',
  });
  expect(made.status).toBe(201);
  kitchen = made.body.id;
  jet = made.body.organisationId;
  const invited = await as('ada', `/teams/${kitchen}/members`, 'POST', {
    email: PEOPLE.bea.email,
    role: 'member',
  });
  await as('bea', `/invitations/${invited.body.id}/accept`, 'POST');
});

const inbox = async (who: Who) => (await as(who, '/teams')).body.organisationInbox;

describe('organisation names are unique', () => {
  it('refuses a second organisation of the same name, whatever its case, accents or spaces', async () => {
    for (const organisation of ['Just Eat Takeaway', 'just  eat TAKEAWAY ', 'Júst Eat Takeaway']) {
      const made = await as('cy', '/teams', 'POST', { name: 'Riders', organisation });
      expect(made.status).toBe(409);
      // Only that it exists, and its name and id to ask it: never its teams or people.
      expect(made.body).toEqual({
        error: 'organisation_name_taken',
        organisation: { id: jet, name: 'Just Eat Takeaway' },
      });
    }
    expect((await as('cy', '/teams')).body.teams).toEqual([]);
  });

  it('makes a team on its own when, left empty, its own name is an organisation’s', async () => {
    const made = await as('cy', '/teams', 'POST', { name: 'just eat takeaway' });
    expect(made.status).toBe(201);
    expect(made.body).toMatchObject({ organisationId: null, organisation: null });
    expect((await as('cy', '/teams')).body.organisations).toEqual([]);
  });

  it('makes a team on its own, with no organisation, when asked to (the welcome’s empty field)', async () => {
    const made = await as('cy', '/teams', 'POST', { name: 'Riders', onItsOwn: true });
    expect(made.status).toBe(201);
    expect(made.body).toMatchObject({ organisationId: null, organisation: null });
    expect((await as('cy', '/teams')).body.organisations).toEqual([]);
    // A named organisation still wins over onItsOwn.
    const named = await as('cy', '/teams', 'POST', {
      name: 'Couriers',
      organisation: 'Cy Couriers',
      onItsOwn: true,
    });
    expect(named.body.organisationId).toEqual(expect.any(String));
  });

  it('refuses renaming one to another’s name, and lets one change its own letters', async () => {
    const other = (await as('cy', '/teams', 'POST', { name: 'Riders', organisation: 'Deliveroo' }))
      .body;
    expect(
      (
        await as('cy', `/organisations/${other.organisationId}`, 'PATCH', {
          name: 'JUST EAT takeaway',
        })
      ).body,
    ).toEqual({
      error: 'organisation_name_taken',
      organisation: { id: jet, name: 'Just Eat Takeaway' },
    });
    expect(
      (await as('ada', `/organisations/${jet}`, 'PATCH', { name: 'Just Eat TAKEAWAY' })).status,
    ).toBe(200);
  });

  it('holds in the database, whatever the API checks', async () => {
    await expect(
      db
        .prepare(
          `INSERT INTO organisation (id, name, nameKey, createdAt, updatedAt)
           VALUES ('org_copy', 'Copy', 'just eat takeaway', 1, 1)`,
        )
        .run(),
    ).rejects.toThrow(/UNIQUE/);
  });

  it('frees a deleted organisation’s name', async () => {
    const side = (await as('cy', '/teams', 'POST', { name: 'Side', organisation: 'Acme' })).body;
    expect((await as('eve', '/teams', 'POST', { name: 'Ops', organisation: 'acme' })).status).toBe(
      409,
    );
    // The team goes, the organisation left empty goes with it (owner, 2026-12-12), and Acme is free.
    await as('cy', `/teams/${side.id}`, 'DELETE');
    expect((await as('cy', `/organisations/${side.organisationId}`)).status).toBe(404);
    expect((await as('eve', '/teams', 'POST', { name: 'Ops', organisation: 'ACME' })).status).toBe(
      201,
    );
  });
});

describe('search by name', () => {
  it('answers names and ids only, an exact match at any length, and others from 3 characters', async () => {
    await as('cy', '/teams', 'POST', { name: 'Riders', organisation: 'Takeaway Express' });
    const found = await as('eve', '/organisations/search?q=take');
    expect(found.status).toBe(200);
    expect(found.body.exact).toBeNull();
    expect(found.body.matches.map((m: { name: string }) => m.name)).toEqual([
      'Takeaway Express',
      'Just Eat Takeaway',
    ]);
    expect(Object.keys(found.body.matches[0]).sort()).toEqual(['id', 'name']);
    expect((await as('eve', '/organisations/search?q=ta')).body.matches).toEqual([]);
    expect((await as('eve', '/organisations/search?q=just%20eat%20takeaway')).body.exact).toEqual({
      id: jet,
      name: 'Just Eat Takeaway',
    });
    expect((await as('eve', '/organisations/search?q=')).body).toEqual({
      exact: null,
      matches: [],
    });
    // A typed % or _ is a letter, not a wildcard.
    expect((await as('eve', '/organisations/search?q=%25%25%25')).body.matches).toEqual([]);
  });

  it('is limited per person', async () => {
    let calls = 0;
    env = {
      ...env,
      ORGANISATION_SEARCH_LIMITER: {
        limit: async ({ key }: { key: string }) => {
          expect(key).toBe(`search:${PEOPLE.eve.id}`);
          calls += 1;
          return { success: calls <= 1 };
        },
      },
    } as unknown as Env;
    expect((await as('eve', '/organisations/search?q=just')).status).toBe(200);
    expect((await as('eve', '/organisations/search?q=just')).body).toEqual({
      error: 'rate_limited',
    });
  });
});

describe('asking to join from New Team', () => {
  async function askFromNewTeam() {
    const made = await as('cy', '/teams', 'POST', { name: 'Riders', joinOrganisationId: jet });
    expect(made.status).toBe(201);
    return made.body;
  }

  it('makes the team at once, on its own, waiting for the organisation’s admins', async () => {
    const riders = await askFromNewTeam();
    expect(riders).toMatchObject({
      organisationId: null,
      pendingOrganisation: { organisationId: jet, name: 'Just Eat Takeaway' },
    });
    // A normal team meanwhile: Cy runs it, and its page shows the request waiting.
    const page = await as('cy', `/teams/${riders.id}/members`);
    expect(page.body.team).toMatchObject({
      myRole: 'admin',
      organisationId: null,
      pendingOrganisation: { organisationId: jet, name: 'Just Eat Takeaway' },
    });
    expect((await teamsClaim(db, PEOPLE.cy.id)).map((t) => t.id)).toEqual([riders.id]);
  });

  it('gives a waiting team nothing of the organisation, and the organisation nothing of it', async () => {
    const riders = await askFromNewTeam();
    // Cy can't read the organisation, and isn't in its directory.
    expect((await as('cy', `/organisations/${jet}`)).status).toBe(404);
    expect((await as('cy', '/teams')).body.organisations).toEqual([]);
    const page = (await as('ada', `/organisations/${jet}`)).body;
    expect(page.teams.map((t: { id: string }) => t.id)).toEqual([kitchen]);
    expect(page.people.map((p: { userId: string }) => p.userId)).not.toContain(PEOPLE.cy.id);
    // Ada, its admin, can't enter the waiting team.
    expect((await as('ada', `/teams/${riders.id}/members`)).status).toBe(404);
    expect((await as('ada', `/teams/${riders.id}`, 'PATCH', { name: 'Mine' })).status).toBe(404);
  });

  it('shows in the admins’ Inbox and on the organisation’s page, never its members’', async () => {
    const riders = await askFromNewTeam();
    const waiting = await inbox('ada');
    expect(waiting.requests).toEqual([
      expect.objectContaining({
        organisationId: jet,
        organisationName: 'Just Eat Takeaway',
        kind: 'add_team',
        teamId: riders.id,
        teamName: 'Riders',
        userId: PEOPLE.cy.id,
        name: 'Cy',
      }),
    ]);
    expect((await inbox('bea')).requests).toEqual([]);
    expect((await as('ada', `/organisations/${jet}`)).body.requests).toHaveLength(1);
    expect((await as('bea', `/organisations/${jet}`)).body.requests).toHaveLength(0);
  });

  it('lets only the organisation’s admins approve or decline', async () => {
    await askFromNewTeam();
    const [request] = (await inbox('ada')).requests;
    for (const who of ['bea', 'cy', 'eve'] as const) {
      const tried = await as(who, `/organisations/${jet}/requests/${request.id}/accept`, 'POST');
      expect([403, 404]).toContain(tried.status);
      const refused = await as(who, `/organisations/${jet}/requests/${request.id}/refuse`, 'POST');
      expect([403, 404]).toContain(refused.status);
    }
  });

  it('approving puts the team in, and tells its creator', async () => {
    const riders = await askFromNewTeam();
    const [request] = (await inbox('ada')).requests;
    expect(
      (await as('ada', `/organisations/${jet}/requests/${request.id}/accept`, 'POST')).status,
    ).toBe(200);
    expect((await as('cy', `/teams/${riders.id}/members`)).body.team).toMatchObject({
      organisationId: jet,
      organisation: 'Just Eat Takeaway',
      pendingOrganisation: null,
    });
    expect((await as('ada', `/organisations/${jet}`)).body.teams).toHaveLength(2);
    expect((await inbox('cy')).notices).toEqual([
      expect.objectContaining({
        kind: 'request_approved',
        organisationName: 'Just Eat Takeaway',
        teamId: riders.id,
        teamName: 'Riders',
      }),
    ]);
    expect((await inbox('ada')).requests).toEqual([]);
  });

  it('declining leaves the team on its own and tells its creator, who can name another', async () => {
    const riders = await askFromNewTeam();
    const [request] = (await inbox('ada')).requests;
    expect(
      (await as('ada', `/organisations/${jet}/requests/${request.id}/refuse`, 'POST')).status,
    ).toBe(200);
    expect((await as('cy', `/teams/${riders.id}/members`)).body.team).toMatchObject({
      organisationId: null,
      pendingOrganisation: null,
    });
    const { notices } = await inbox('cy');
    expect(notices).toEqual([
      expect.objectContaining({ kind: 'request_declined', teamId: riders.id, teamName: 'Riders' }),
    ]);
    // Dismissed, it goes; someone else's can't be dismissed.
    expect(
      (await as('eve', `/organisations/notices/${notices[0].id}/dismiss`, 'POST')).status,
    ).toBe(404);
    expect((await as('cy', `/organisations/notices/${notices[0].id}/dismiss`, 'POST')).status).toBe(
      200,
    );
    expect((await inbox('cy')).notices).toEqual([]);
    // A different organisation, named anew.
    const named = await as('cy', `/teams/${riders.id}/organisation`, 'POST', { name: 'Riders Co' });
    expect(named.status).toBe(201);
    expect((await as('cy', '/teams')).body.organisations).toEqual([
      { id: named.body.organisationId, name: 'Riders Co', role: 'admin' },
    ]);
  });

  it('makes the team in it for one of its admins', async () => {
    const made = await as('ada', '/teams', 'POST', { name: 'Ops', joinOrganisationId: jet });
    expect(made.body).toMatchObject({ organisationId: jet });
    expect(made.body.pendingOrganisation).toBeUndefined();
  });

  it('refuses an organisation that is not there', async () => {
    expect(
      (await as('cy', '/teams', 'POST', { name: 'Riders', joinOrganisationId: 'org_nope' })).status,
    ).toBe(404);
    expect(
      (await as('cy', '/teams', 'POST', { name: 'Riders', joinOrganisationId: 'bad id!' })).status,
    ).toBe(400);
  });
});

describe('Change Organisation', () => {
  let riders: { id: string; organisationId: string };
  beforeEach(async () => {
    riders = (await as('cy', '/teams', 'POST', { name: 'Riders', organisation: 'Deliveroo' }))
      .body as {
      id: string;
      organisationId: string;
    };
  });

  it('is a team admin’s alone', async () => {
    for (const who of ['bea', 'eve'] as const) {
      expect(
        (await as(who, `/teams/${riders.id}/organisation`, 'POST', { organisationId: jet })).status,
      ).toBe(404);
      expect(
        (await as(who, `/teams/${riders.id}/organisation`, 'POST', { name: 'Mine' })).status,
      ).toBe(404);
    }
    expect((await as('ada', `/teams/${kitchen}/members`)).body.team.myRole).toBe('admin');
    // Bea is in Kitchen, but only as a member.
    expect(
      (await as('bea', `/teams/${kitchen}/organisation`, 'POST', { name: 'Mine' })).status,
    ).toBe(403);
  });

  it('asks an existing one, keeping the team where it is until approved', async () => {
    const asked = await as('cy', `/teams/${riders.id}/organisation`, 'POST', {
      organisationId: jet,
    });
    expect(asked.body).toEqual({ requestId: expect.any(String), moved: false });
    expect((await as('cy', `/teams/${riders.id}/members`)).body.team).toMatchObject({
      organisationId: riders.organisationId,
      organisation: 'Deliveroo',
      pendingOrganisation: { requestId: asked.body.requestId, name: 'Just Eat Takeaway' },
    });
    // Asking another replaces it: one request at a time.
    const acme = (await as('eve', '/teams', 'POST', { name: 'Ops', organisation: 'Acme' })).body;
    const again = await as('cy', `/teams/${riders.id}/organisation`, 'POST', {
      organisationId: acme.organisationId,
    });
    expect(again.status).toBe(200);
    expect((await inbox('ada')).requests).toEqual([]);
    expect((await inbox('eve')).requests).toHaveLength(1);
    expect(
      (
        await as('cy', `/teams/${riders.id}/organisation`, 'POST', {
          organisationId: riders.organisationId,
        })
      ).body,
    ).toEqual({ error: 'already_in_organisation' });
  });

  it('approved into a full organisation, moves nothing and leaves every request open', async () => {
    await as('cy', `/teams/${riders.id}/organisation`, 'POST', { organisationId: jet });
    // Eve asking to join Riders in Deliveroo, which a move out of Deliveroo would answer: it must stay open too.
    await db
      .prepare(
        `INSERT INTO organisation_request (id, organisationId, kind, teamId, userId, status, createdAt)
         VALUES ('other-request', ?, 'join_team', ?, ?, 'open', 1)`,
      )
      .bind(riders.organisationId, riders.id, PEOPLE.eve.id)
      .run();
    // Just Eat Takeaway fills up with copies of Kitchen.
    const cols = (await db.prepare('PRAGMA table_info(team)').all<{ name: string }>()).results
      .map((c) => c.name)
      .filter((c) => c !== 'id');
    const list = cols.map((c) => `"${c}"`).join(', ');
    for (let i = 1; i < MAX_TEAMS_PER_ORGANISATION; i++)
      await db
        .prepare(`INSERT INTO team (id, ${list}) SELECT ?, ${list} FROM team WHERE id = ?`)
        .bind(`fill-${i}`, kitchen)
        .run();
    const [request] = (await inbox('ada')).requests;
    const accepted = await as('ada', `/organisations/${jet}/requests/${request.id}/accept`, 'POST');
    expect(accepted).toEqual({ status: 409, body: { error: 'organisation_team_limit' } });
    expect((await as('cy', `/teams/${riders.id}/members`)).body.team.organisationId).toBe(
      riders.organisationId,
    );
    expect((await inbox('ada')).requests).toEqual([expect.objectContaining({ id: request.id })]);
    expect((await inbox('cy')).notices).not.toEqual(
      expect.arrayContaining([expect.objectContaining({ kind: 'request_approved' })]),
    );
    const other = await db
      .prepare("SELECT status FROM organisation_request WHERE id = 'other-request'")
      .first<{ status: string }>();
    expect(other?.status).toBe('open');
  });

  it('declined, leaves the team where it was', async () => {
    await as('cy', `/teams/${riders.id}/organisation`, 'POST', { organisationId: jet });
    const [request] = (await inbox('ada')).requests;
    await as('ada', `/organisations/${jet}/requests/${request.id}/refuse`, 'POST');
    expect((await as('cy', `/teams/${riders.id}/members`)).body.team.organisationId).toBe(
      riders.organisationId,
    );
  });

  it('moved out, tells the admins of the one it left, which closes with no team left', async () => {
    // Eve runs Deliveroo with Cy.
    await db
      .prepare(
        'INSERT INTO organisation_admin (organisationId, userId, createdAt) VALUES (?, ?, 1)',
      )
      .bind(riders.organisationId, PEOPLE.eve.id)
      .run();
    await as('cy', `/teams/${riders.id}/organisation`, 'POST', { organisationId: jet });
    const [request] = (await inbox('ada')).requests;
    await as('ada', `/organisations/${jet}/requests/${request.id}/accept`, 'POST');
    for (const who of ['eve', 'cy'] as const) {
      expect((await inbox(who)).notices).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            kind: 'team_moved_out',
            organisationId: riders.organisationId,
            organisationName: 'Deliveroo',
            teamName: 'Riders',
          }),
        ]),
      );
    }
    const left = await as('eve', `/organisations/${riders.organisationId}`);
    expect(left.status).toBe(404);
  });

  it('moved into a new one, closes the one it left with no team', async () => {
    const made = await as('cy', `/teams/${riders.id}/organisation`, 'POST', { name: 'Riders Co' });
    expect(made.status).toBe(201);
    expect((await as('cy', `/organisations/${riders.organisationId}`)).status).toBe(404);
    // Its name is free again.
    const again = await as('cy', '/teams', 'POST', { name: 'Bikes', organisation: 'Deliveroo' });
    expect(again.status).toBe(201);
  });

  it('removed from its organisation, stands on its own, and the empty one closes', async () => {
    const removed = await as('cy', `/teams/${riders.id}/organisation`, 'DELETE');
    expect(removed.status).toBe(200);
    expect(removed.body).toMatchObject({ organisationId: riders.organisationId, deleted: true });
    expect((await as('cy', `/teams/${riders.id}/members`)).body.team).toMatchObject({
      organisationId: null,
      organisation: null,
    });
    expect((await as('cy', `/organisations/${riders.organisationId}`)).status).toBe(404);
    expect((await as('cy', `/teams/${riders.id}/organisation`, 'DELETE')).body).toEqual({
      error: 'not_in_organisation',
    });
  });

  it('removed, keeps an organisation that still has a team, and its admins hear of it', async () => {
    const kept = await as('ada', '/teams', 'POST', { name: 'Ops', organisationId: jet });
    expect(kept.status).toBe(201);
    const removed = await as('ada', `/teams/${kitchen}/organisation`, 'DELETE');
    expect(removed.body).toMatchObject({ organisationId: jet, deleted: false });
    expect((await as('ada', `/organisations/${jet}`)).body.teams).toHaveLength(1);
  });

  it('is a team admin’s alone to remove', async () => {
    expect((await as('bea', `/teams/${kitchen}/organisation`, 'DELETE')).status).toBe(403);
  });

  it('deleted, closes its organisation with no team left', async () => {
    expect((await as('cy', `/teams/${riders.id}`, 'DELETE')).status).toBe(200);
    expect((await as('cy', `/organisations/${riders.organisationId}`)).status).toBe(404);
  });

  it('sweeps organisations left empty by any path, after a grace', async () => {
    await db.prepare('UPDATE team SET organisationId = NULL WHERE id = ?').bind(riders.id).run();
    const now = Date.now() + EMPTY_ORGANISATION_GRACE_MS + 1;
    expect(await closeEmptyOrganisations(db, now)).toBe(1);
    expect(await closeEmptyOrganisations(db, now)).toBe(0);
    expect((await as('cy', `/organisations/${riders.organisationId}`)).status).toBe(404);
    expect((await as('ada', `/organisations/${jet}`)).status).toBe(200);
  });

  it('makes a new organisation with a free name, and offers only asking for a taken one', async () => {
    expect(
      (await as('cy', `/teams/${riders.id}/organisation`, 'POST', { name: ' just eat  takeaway' }))
        .body,
    ).toEqual({
      error: 'organisation_name_taken',
      organisation: { id: jet, name: 'Just Eat Takeaway' },
    });
    expect((await as('cy', `/teams/${riders.id}/organisation`, 'POST', { name: '' })).body).toEqual(
      { error: 'name_required' },
    );
    const made = await as('cy', `/teams/${riders.id}/organisation`, 'POST', { name: 'Riders Co' });
    expect(made.status).toBe(201);
    expect((await as('cy', `/teams/${riders.id}/members`)).body.team).toMatchObject({
      organisationId: made.body.organisationId,
      organisation: 'Riders Co',
    });
    // Deliveroo, left empty, is deleted in the same save (owner, 2026-12-12: no orphaned organisations).
    expect((await as('cy', `/organisations/${riders.organisationId}`)).status).toBe(404);
  });

  it('moves at once into one the person runs', async () => {
    await db
      .prepare(
        'INSERT INTO organisation_admin (organisationId, userId, createdAt) VALUES (?, ?, 1)',
      )
      .bind(jet, PEOPLE.cy.id)
      .run();
    expect(
      (await as('cy', `/teams/${riders.id}/organisation`, 'POST', { organisationId: jet })).body,
    ).toEqual({ requestId: null, moved: true });
    expect((await as('ada', `/organisations/${jet}`)).body.teams).toHaveLength(2);
  });

  it('asks through the organisation’s own route as well', async () => {
    const asked = await as('cy', `/organisations/${jet}/requests`, 'POST', {
      kind: 'add_team',
      teamId: riders.id,
    });
    expect(asked.status).toBe(201);
    expect(asked.body).toEqual({ id: expect.any(String), added: false });
  });
});

describe('notices', () => {
  it('go after 90 days', async () => {
    const riders = (await as('cy', '/teams', 'POST', { name: 'Riders', joinOrganisationId: jet }))
      .body;
    const [request] = (await inbox('ada')).requests;
    await as('ada', `/organisations/${jet}/requests/${request.id}/refuse`, 'POST');
    expect(riders.id).toBeTruthy();
    expect(await sweepNotices(db, Date.now() + NOTICE_KEEP_MS - 60_000)).toBe(0);
    expect(await sweepNotices(db, Date.now() + NOTICE_KEEP_MS + 60_000)).toBe(1);
    expect((await inbox('cy')).notices).toEqual([]);
  });
});

describe('Restrict Members', () => {
  it('only its admins set the domains, kept clean', async () => {
    expect(
      (await as('bea', `/organisations/${jet}/domains`, 'PUT', { domains: ['example.com'] }))
        .status,
    ).toBe(403);
    const bad = await as('ada', `/organisations/${jet}/domains`, 'PUT', {
      domains: ['not a domain'],
    });
    expect(bad.status).toBe(400);
    expect(bad.body.error).toBe('domain_invalid');
    const set = await as('ada', `/organisations/${jet}/domains`, 'PUT', {
      domains: ['@Example.com', 'example.com', 'jet.co.uk'],
    });
    expect(set.status).toBe(200);
    expect(set.body.domains).toEqual(['example.com', 'jet.co.uk']);
    expect((await as('ada', `/organisations/${jet}`)).body.organisation.domains).toEqual([
      'example.com',
      'jet.co.uk',
    ]);
  });

  it('refuses an invitation to an address off the domains, naming them, and lets one on them in', async () => {
    await as('ada', `/organisations/${jet}/domains`, 'PUT', { domains: ['jet.co.uk'] });
    const off = await as('ada', `/teams/${kitchen}/members`, 'POST', { email: PEOPLE.eve.email });
    expect(off.status).toBe(403);
    expect(off.body).toEqual({ error: 'email_domain_restricted', domains: ['jet.co.uk'] });
    const on = await as('ada', `/teams/${kitchen}/members`, 'POST', { email: 'dan@jet.co.uk' });
    expect(on.status).toBe(201);
  });

  it('holds when an invitation sent before is accepted, and people already in stay', async () => {
    const invited = await as('ada', `/teams/${kitchen}/members`, 'POST', {
      email: PEOPLE.eve.email,
    });
    await as('ada', `/organisations/${jet}/domains`, 'PUT', { domains: ['jet.co.uk'] });
    const accepted = await as('eve', `/invitations/${invited.body.id}/accept`, 'POST');
    expect(accepted.status).toBe(403);
    expect(accepted.body.error).toBe('email_domain_restricted');
    // Bea joined before: still in.
    const page = await as('ada', `/organisations/${jet}`);
    expect(page.body.people.map((p: { userId: string }) => p.userId)).toContain(PEOPLE.bea.id);
  });

  it('lifts with an empty list', async () => {
    await as('ada', `/organisations/${jet}/domains`, 'PUT', { domains: ['jet.co.uk'] });
    expect(
      (await as('ada', `/organisations/${jet}/domains`, 'PUT', { domains: [] })).body.domains,
    ).toEqual([]);
    expect(
      (await as('ada', `/teams/${kitchen}/members`, 'POST', { email: PEOPLE.eve.email })).status,
    ).toBe(201);
  });
});
