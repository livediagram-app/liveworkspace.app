// Community posts in shared spaces (liveworkspace/docs/specs/007-community/community.md "Who may publish, edit and
// remove"): where an item and a person stand, by role; what a team's public link opens; who removes it; and the
// sweep's question under the spaces' rule. Accounts is the stand-in `spaces`.
import { ANONYMISED_PERSON, type CommunityStanding } from '@liveworkspace/index-client';
import { beforeEach, describe, expect, it } from 'vitest';
import { body, call, h, makeItem, person, settle, useHarness, type AppCall } from './test-support';

useHarness();

type Space = {
  organisation?: string | null;
  off?: boolean;
  joined?: string[];
  admins?: string[];
};
let spaces: Record<string, Space>;
let down: boolean;
const asked = () => h.appCalls.filter((c) => c.url.endsWith('/index/community-spaces'));

beforeEach(() => {
  down = false;
  spaces = {
    team1: {
      organisation: 'org1',
      joined: ['user_a', 'user_b'],
      admins: ['user_a', 'user_boss'],
    },
    my_user_a: { joined: ['user_a', 'user_b'], admins: ['user_a'] },
  };
  h.appAnswer = (c: AppCall) => {
    if (c.url.endsWith('/index/community-spaces')) {
      if (down) return new Response(null, { status: 503 });
      const { teamIds, userId } = c.body as { teamIds: string[]; userId?: string };
      return Response.json({
        spaces: teamIds.flatMap((id) => {
          const s = spaces[id];
          return s
            ? [
                {
                  id,
                  name: `The ${id}`,
                  organisation: s.organisation ?? null,
                  organisationName: s.organisation ? 'Northwind' : null,
                  off: s.off === true,
                  joined: !!userId && (s.joined ?? []).includes(userId),
                  admin: !!userId && (s.admins ?? []).includes(userId),
                },
              ]
            : [];
        }),
      });
    }
    return new Response(null, { status: 200 });
  };
});

const people = async () => ({
  ada: await person('user_a', { teams: [{ id: 'team1', role: 'admin' }, { id: 'my_user_a' }] }),
  bob: await person('user_b', { teams: [{ id: 'team1' }, { id: 'my_user_a' }] }),
  // Runs the organisation; entered the team without joining it.
  boss: await person('user_boss', { teams: [{ id: 'team1', role: 'admin' }] }),
  // Their token still says so; accounts says they left (or were only ever invited).
  gone: await person('user_gone', { teams: [{ id: 'team1' }] }),
  eve: await person('user_eve'),
});
const publicLink = async (auth: string, id: string) => {
  const res = await call(`/items/${id}/share`, { method: 'POST', auth, body: { public: true } });
  expect(res.status).toBe(201);
  return (await body<{ link: { code: string } }>(res)).link.code;
};
const standing = async (auth: string | null, id: string, headers?: Record<string, string>) => {
  const res = await call(`/items/${id}/community`, { auth, headers });
  return res.status === 200 ? body<CommunityStanding>(res) : res.status;
};
const links = (id: string) =>
  h.db.sql.prepare('SELECT code FROM share_links WHERE item_id = ?').all(id).length;

describe('GET /items/:id/community', () => {
  it('says where each person stands on a team’s item, as accounts says now', async () => {
    const { ada, bob, boss, gone, eve } = await people();
    const { id } = await makeItem(ada.auth, { teamId: 'team1' });
    const team = {
      space: 'team',
      spaceName: 'The team1',
      organisation: 'org1',
      organisationName: 'Northwind',
      publishing: true,
      putAway: false,
    };
    expect(await standing(ada.auth, id)).toEqual({ ...team, joined: true, admin: true });
    expect(await standing(bob.auth, id)).toEqual({ ...team, joined: true, admin: false });
    expect(await standing(boss.auth, id)).toEqual({ ...team, joined: false, admin: true });
    expect(await standing(gone.auth, id)).toEqual({ ...team, joined: false, admin: false });
    expect(await standing(eve.auth, id)).toBe(404);
    expect(await standing(null, id)).toBe(401);
  });

  it('refuses a share link’s visitor, whatever its level', async () => {
    const { ada, eve } = await people();
    const { id } = await makeItem(ada.auth, { teamId: 'team1' });
    const made = await call(`/items/${id}/share`, {
      method: 'POST',
      auth: ada.auth,
      body: { level: 'edit' },
    });
    const { code } = (await body<{ link: { code: string } }>(made)).link;
    expect(await standing(eve.auth, id, { 'X-Share-Code': code })).toBe(403);
    expect(await standing(null, id, { 'X-Share-Code': code })).toBe(403);
  });

  it('asks nobody about a person’s own My Work, and accounts about someone else’s', async () => {
    const { ada, bob } = await people();
    const { id } = await makeItem(ada.auth);
    down = true;
    expect(await standing(ada.auth, id)).toEqual({
      joined: true,
      admin: true,
      space: 'mine',
      spaceName: null,
      organisation: null,
      organisationName: null,
      publishing: true,
      putAway: false,
    });
    expect(asked()).toHaveLength(0);
    expect(await standing(bob.auth, id)).toBe(503);
    down = false;
    expect(await standing(bob.auth, id)).toMatchObject({
      joined: true,
      admin: false,
      space: 'my_work',
      spaceName: 'The my_user_a',
      publishing: true,
    });
  });

  it('says publishing is off where the organisation turned it off, and that an item is put away', async () => {
    const { ada } = await people();
    const { id } = await makeItem(ada.auth, { teamId: 'team1' });
    spaces.team1!.off = true;
    expect(await standing(ada.auth, id)).toMatchObject({ publishing: false, putAway: false });
    await call(`/items/${id}`, { method: 'DELETE', auth: ada.auth });
    expect(await standing(ada.auth, id)).toMatchObject({ putAway: true });
  });

  it('fails closed: 503 when accounts can’t say, or doesn’t know the team', async () => {
    const { ada } = await people();
    const { id } = await makeItem(ada.auth, { teamId: 'team1' });
    down = true;
    expect(await standing(ada.auth, id)).toBe(503);
    down = false;
    delete spaces.team1;
    expect(await standing(ada.auth, id)).toBe(503);
  });
});

describe('an answer of accounts’ that says less than it should', () => {
  const answers = (sent: unknown) => {
    h.appAnswer = (c: AppCall) =>
      c.url.endsWith('/index/community-spaces')
        ? Response.json(sent)
        : new Response(null, { status: 200 });
  };

  it('is no answer where it says nothing of publishing, and gives no standing it doesn’t name', async () => {
    const { ada } = await people();
    const { id } = await makeItem(ada.auth, { teamId: 'team1' });
    for (const sent of [
      {},
      { spaces: 'none' },
      { spaces: [null, { id: 'team1' }, { off: false }] },
    ]) {
      answers(sent);
      expect(await standing(ada.auth, id)).toBe(503);
    }
    answers({ spaces: [{ id: 'team1', off: false }] });
    expect(await standing(ada.auth, id)).toEqual({
      space: 'team',
      spaceName: null,
      organisation: null,
      organisationName: null,
      publishing: true,
      putAway: false,
      joined: false,
      admin: false,
    });
  });

  it('is none without the key accounts takes', async () => {
    const { ada } = await people();
    const { id } = await makeItem(ada.auth, { teamId: 'team1' });
    const res = await call(`/items/${id}/community`, {
      auth: ada.auth,
      env: { ...h.db.env, MERGE_KEY: ' ' },
    });
    expect(res.status).toBe(503);
    expect(asked()).toHaveLength(0);
  });
});

describe('a team’s public link', () => {
  const open = async (code: string) => (await call(`/share/${code}`)).status;

  it('opens nothing while the organisation has publishing off, or accounts can’t say', async () => {
    const { ada } = await people();
    const { id } = await makeItem(ada.auth, { teamId: 'team1' });
    const code = await publicLink(ada.auth, id);
    expect(await open(code)).toBe(200);
    spaces.team1!.off = true;
    expect(await open(code)).toBe(404);
    const read = await call(`/items/${id}`, { headers: { 'X-Share-Code': code } });
    expect(read.status).toBe(404);
    const grant = await call(`/items/${id}/grant`, {
      method: 'POST',
      headers: { 'X-Share-Code': code },
    });
    expect(grant.status).toBe(404);
    spaces.team1!.off = false;
    expect(await open(code)).toBe(200);
    down = true;
    expect(await open(code)).toBe(404);
  });

  it('is no other link’s business: a pass opens with the switch off, and a personal post asks nobody', async () => {
    const { ada } = await people();
    const team = await makeItem(ada.auth, { teamId: 'team1' });
    const made = await call(`/items/${team.id}/share`, {
      method: 'POST',
      auth: ada.auth,
      body: { level: 'view' },
    });
    spaces.team1!.off = true;
    expect(await open((await body<{ link: { code: string } }>(made)).link.code)).toBe(200);
    const mine = await makeItem(ada.auth);
    down = true;
    expect(await open(await publicLink(ada.auth, mine.id))).toBe(200);
    expect(asked()).toHaveLength(0);
  });

  it('goes with its post: in a shared space nobody deletes it by hand, and Revoke All leaves it', async () => {
    const { ada, bob } = await people();
    for (const item of [await makeItem(ada.auth, { teamId: 'team1' }), await makeItem(ada.auth)]) {
      const code = await publicLink(ada.auth, item.id);
      await call(`/items/${item.id}/share`, {
        method: 'POST',
        auth: ada.auth,
        body: { level: 'view' },
      });
      const refused = await call(`/share/${code}`, { method: 'DELETE', auth: bob.auth });
      expect([refused.status, await refused.json()]).toEqual([403, { error: 'community_link' }]);
      expect(
        (await call(`/items/${item.id}/share`, { method: 'DELETE', auth: bob.auth })).status,
      ).toBe(204);
      expect(links(item.id)).toBe(1);
      // The item's app takes it away with the post, for someone.
      const byApp = await call(`/share/${code}`, {
        method: 'DELETE',
        auth: 'lp-key',
        headers: {
          'X-Index-App': 'liveplanner',
          'X-Index-Person': 'user_b',
          'X-Index-Teams': 'team1,my_user_a',
        },
      });
      expect(byApp.status).toBe(204);
      expect(links(item.id)).toBe(0);
    }
  });

  it('stays the owner’s own to delete in their own My Work', async () => {
    const { ada } = await people();
    const { id } = await makeItem(ada.auth);
    const code = await publicLink(ada.auth, id);
    expect((await call(`/share/${code}`, { method: 'DELETE', auth: ada.auth })).status).toBe(204);
  });
});

describe('the audit log', () => {
  const rows = (team: string) =>
    (
      h.db.sql
        .prepare(
          'SELECT type, actor_id, detail FROM team_audit_events WHERE team_id = ? ORDER BY occurred_at, rowid',
        )
        .all(team) as { type: string; actor_id: string | null; detail: string | null }[]
    ).map((r) => [r.type, r.actor_id, r.detail ? JSON.parse(r.detail).public : undefined]);
  const asApp = (code: string, query = '') =>
    call(`/share/${code}${query}`, {
      method: 'DELETE',
      auth: 'lp-key',
      headers: {
        'X-Index-App': 'liveplanner',
        'X-Index-Person': 'user_b',
        'X-Index-Teams': 'team1,my_user_a',
      },
    });

  it('logs a post published and removed in a team, and in a shared My Work', async () => {
    const { ada, bob } = await people();
    const team = await makeItem(ada.auth, { teamId: 'team1' });
    await asApp(await publicLink(bob.auth, team.id));
    expect(rows('team1')).toEqual([
      ['shared', 'user_b', 'true'],
      ['unshared', 'user_b', 'true'],
    ]);
    const mine = await makeItem(ada.auth);
    await asApp(await publicLink(bob.auth, mine.id));
    expect(rows('my_user_a')).toEqual([
      ['shared', 'user_b', 'true'],
      ['unshared', 'user_b', 'true'],
    ]);
  });

  it('names nobody for a link the app removed by itself', async () => {
    const { ada } = await people();
    const { id } = await makeItem(ada.auth, { teamId: 'team1' });
    await asApp(await publicLink(ada.auth, id), '?by=app');
    expect(rows('team1').at(-1)).toEqual(['unshared', null, 'true']);
  });
});

describe('POST /app/community/states under the spaces’ rule', () => {
  const states = async (posts: unknown[]) => {
    const res = await call('/app/community/states', {
      method: 'POST',
      auth: 'lp-key',
      headers: { 'X-Index-App': 'liveplanner' },
      body: { posts },
    });
    expect(res.status).toBe(200);
    return (await body<{ states: Record<string, unknown>[] }>(res)).states;
  };
  const inTeam = async () => {
    const { ada } = await people();
    const { id } = await makeItem(ada.auth, { teamId: 'team1' });
    return { ada, id, code: await publicLink(ada.auth, id) };
  };

  it('lists a team’s item whoever published it, whoever owns it, and says its organisation', async () => {
    const { id, code } = await inTeam();
    const ask = { id, code, owner: 'user_b', spaces: true };
    const listed = { id, state: 'public', spaces: true, organisation: 'org1' };
    expect(await states([ask])).toEqual([listed]);
    h.db.sql.prepare('UPDATE items SET owner_id = ? WHERE id = ?').run(ANONYMISED_PERSON, id);
    expect(await states([ask])).toEqual([listed]);
    spaces.team1!.off = true;
    expect(await states([ask])).toEqual([{ ...listed, off: true }]);
  });

  it('still answers the old rule to a caller that does not ask by the new one', async () => {
    const { id, code } = await inTeam();
    expect(await states([{ id, code, owner: 'user_a' }])).toEqual([{ id, state: 'closed' }]);
    expect(await states([{ id, code, owner: 'user_b' }])).toEqual([{ id, state: 'away' }]);
    expect(asked()).toHaveLength(0);
  });

  it('puts away what is in the Trash, Archived or without its link, and closes what has a password', async () => {
    const { ada, id, code } = await inTeam();
    const state = async () =>
      (await states([{ id, code, owner: 'user_b', spaces: true }]))[0]!.state;
    await call(`/items/${id}/share-password`, {
      method: 'PUT',
      auth: ada.auth,
      body: { password: 'hunter2' },
    });
    expect(await state()).toBe('closed');
    h.db.sql.prepare('UPDATE items SET archived_at = 5 WHERE id = ?').run(id);
    expect(await state()).toBe('away');
    h.db.sql.prepare('UPDATE items SET archived_at = NULL, trashed_at = 5 WHERE id = ?').run(id);
    expect(await state()).toBe('away');
    h.db.sql.prepare('UPDATE items SET trashed_at = NULL WHERE id = ?').run(id);
    h.db.sql.prepare('DELETE FROM share_links WHERE item_id = ?').run(id);
    expect(await state()).toBe('away');
  });

  it('leaves out a team accounts can’t speak for, answers the rest, and asks accounts once', async () => {
    const one = await inTeam();
    const two = await inTeam();
    const mine = await makeItem(one.ada.auth);
    const code = await publicLink(one.ada.auth, mine.id);
    const posts = [
      { id: one.id, code: one.code, owner: 'user_a', spaces: true },
      { id: two.id, code: two.code, owner: 'user_a', spaces: true },
      { id: mine.id, code, owner: 'user_a', spaces: true },
    ];
    expect((await states(posts)).map((s) => s.state)).toEqual(['public', 'public', 'public']);
    expect(asked()).toHaveLength(1);
    down = true;
    expect(await states(posts)).toEqual([
      { id: mine.id, state: 'public', spaces: true, organisation: null },
    ]);
  });
});

describe('moving a published file', () => {
  it('keeps its public link into a team and out of it, whoever moves it', async () => {
    const { ada, bob } = await people();
    const { id } = await makeItem(ada.auth);
    await publicLink(ada.auth, id);
    const move = async (auth: string, teamId: string | null) =>
      expect((await call(`/items/${id}`, { method: 'PATCH', auth, body: { teamId } })).status).toBe(
        200,
      );
    await move(bob.auth, 'team1');
    expect(links(id)).toBe(1);
    await move(bob.auth, null);
    expect(links(id)).toBe(1);
    await settle();
  });
});
