// A Community post's link once its item has been put away, and once its publisher took the post down from My Shares
// (liveworkspace/docs/specs/007-community/community.md "Restoring never republishes", "The post's link"): the old link
// opens nothing from the moment the item is back, whatever each app's room has heard; what only closed a post keeps its
// link; and the audit log says a post left once, naming whoever removed it and nobody when nobody asked.
import { beforeEach, describe, expect, it } from 'vitest';
import {
  body,
  call,
  h,
  makeItem,
  person,
  settle,
  toApps,
  useHarness,
  type AppCall,
} from './test-support';

useHarness();

// Whether team1's organisation has publishing off, as accounts answers it.
let off: boolean;
beforeEach(() => {
  off = false;
  h.appAnswer = (c: AppCall) =>
    c.url.endsWith('/index/community-spaces')
      ? Response.json({
          spaces: (c.body as { teamIds: string[] }).teamIds.map((id) => ({ id, name: id, off })),
        })
      : new Response(null, { status: 200 });
});

const people = async () => ({
  ada: await person('user_a', { teams: [{ id: 'team1' }, { id: 'my_user_a' }] }),
  bob: await person('user_b', { teams: [{ id: 'team1' }, { id: 'my_user_a' }] }),
});
const share = async (auth: string, id: string, input: object) => {
  const res = await call(`/items/${id}/share`, { method: 'POST', auth, body: input });
  expect(res.status).toBe(201);
  return (await body<{ link: { code: string } }>(res)).link.code;
};
const publicLink = (auth: string, id: string) => share(auth, id, { public: true });
const act = async (auth: string, path: string, method: string, input?: object) =>
  expect((await call(path, { method, auth, body: input })).status).toBeLessThan(300);
const trash = (auth: string, id: string) => act(auth, `/items/${id}`, 'DELETE');
const restore = (auth: string, id: string) => act(auth, `/items/${id}/restore`, 'POST');
// Every way in through a link: what it resolves to, the item (its preview's own check), a grant and a copy.
const doors = async (code: string, id: string, reader: string) => {
  const headers = { 'X-Share-Code': code };
  return Promise.all(
    [
      call(`/share/${code}`),
      call(`/items/${id}`, { headers }),
      call(`/items/${id}/grant`, { method: 'POST', headers }),
      call(`/items/${id}/copy`, { method: 'POST', headers, auth: reader, body: {} }),
    ].map(async (res) => (await res).status),
  );
};
const SHUT = [404, 404, 404, 404];
const state = async (id: string, code: string) => {
  const res = await call('/app/community/states', {
    method: 'POST',
    auth: 'lp-key',
    headers: { 'X-Index-App': 'liveplanner' },
    body: { posts: [{ id, code, owner: 'user_a', spaces: true }] },
  });
  return (await body<{ states: { state: string }[] }>(res)).states[0]?.state;
};
const audit = (team: string, type = 'unshared') =>
  (
    h.db.sql
      .prepare(
        'SELECT actor_id, detail FROM team_audit_events WHERE team_id = ? AND type = ? ORDER BY occurred_at, id',
      )
      .all(team, type) as { actor_id: string | null; detail: string | null }[]
  ).map((r) => [
    r.actor_id,
    r.detail ? (JSON.parse(r.detail) as { public?: string }).public : null,
  ]);

describe('a restored item’s old community link', () => {
  it('opens nothing from the moment it is back, in a team and in My Work, with nothing heard from its app', async () => {
    const { ada } = await people();
    const eve = await person('user_eve');
    for (const input of [{ teamId: 'team1' }, {}]) {
      const { id } = await makeItem(ada.auth, input);
      const code = await publicLink(ada.auth, id);
      expect((await call(`/share/${code}`)).status).toBe(200);
      await trash(ada.auth, id);
      expect(await doors(code, id, eve.auth)).toEqual(SHUT);
      await restore(ada.auth, id);
      expect(await doors(code, id, eve.auth)).toEqual(SHUT);
      // A post still listed is told it is away, so it leaves rather than point at a dead link.
      expect(await state(id, code)).toBe('away');
      // Shared again, it has a link of its own.
      const next = await publicLink(ada.auth, id);
      expect((await call(`/share/${next}`)).status).toBe(200);
      expect(await state(id, next)).toBe('public');
    }
  });

  it('is the only link a restore takes, and its app is told, so an open page closes', async () => {
    const { ada } = await people();
    const { id } = await makeItem(ada.auth);
    const code = await publicLink(ada.auth, id);
    const pass = await share(ada.auth, id, { level: 'view' });
    await trash(ada.auth, id);
    await settle();
    h.appCalls = [];
    await restore(ada.auth, id);
    await settle();
    expect((await call(`/share/${pass}`)).status).toBe(200);
    const revokes = toApps().filter((c) => c.url.endsWith(`/items/${id}/revoke`));
    expect(revokes.map((c) => c.body)).toEqual([{ codes: [code] }]);
  });

  it('stays as it is when a live item is restored again', async () => {
    const { ada } = await people();
    const { id } = await makeItem(ada.auth, { teamId: 'team1' });
    const code = await publicLink(ada.auth, id);
    await restore(ada.auth, id);
    expect((await call(`/share/${code}`)).status).toBe(200);
    expect(audit('team1')).toEqual([]);
  });

  it('is gone when the item is moved out of Archived too, also by way of the Trash', async () => {
    const { ada } = await people();
    const eve = await person('user_eve');
    for (const throughTrash of [false, true]) {
      const { id } = await makeItem(ada.auth);
      const code = await publicLink(ada.auth, id);
      await act(ada.auth, `/items/${id}/archive`, 'POST');
      if (throughTrash) {
        await trash(ada.auth, id);
        await restore(ada.auth, id);
      }
      await act(ada.auth, `/items/${id}`, 'PATCH', { folderId: null });
      expect(await doors(code, id, eve.auth)).toEqual(SHUT);
      expect(await state(id, code)).toBe('away');
    }
  });

  it('is the same link again after a password, Require Sign In or the organisation’s switch', async () => {
    const { ada } = await people();
    const { id } = await makeItem(ada.auth, { teamId: 'team1' });
    const code = await publicLink(ada.auth, id);
    const open = async () => (await call(`/share/${code}`)).status;
    const password = (value: string | null) =>
      act(ada.auth, `/items/${id}/share-password`, 'PUT', { password: value });
    const signIn = (requireAccount: boolean) =>
      act(ada.auth, `/items/${id}/share-sign-in`, 'PUT', { requireAccount, domains: [] });
    await password('hunter22');
    expect(await open()).toBe(404);
    await password(null);
    expect(await open()).toBe(200);
    await signIn(true);
    expect(await open()).not.toBe(200);
    await signIn(false);
    expect(await open()).toBe(200);
    off = true;
    expect(await open()).toBe(404);
    off = false;
    expect(await open()).toBe(200);
    expect(await state(id, code)).toBe('public');
  });
});

const asApp = (path: string, method: string, input?: object, headers: object = {}) =>
  call(path, {
    method,
    auth: 'lp-key',
    headers: { 'X-Index-App': 'liveplanner', ...headers },
    body: input,
  });
// The room taking away what a post left behind, for nobody.
const byRoom = (code: string) =>
  asApp(`/share/${code}?by=app`, 'DELETE', undefined, {
    'X-Index-Person': 'user_a',
    'X-Index-Teams': 'team1',
  });

describe('a post leaving, in the audit log', () => {
  it('is said once and names nobody for an item trashed and restored, before or after its room’s check', async () => {
    const { ada } = await people();
    for (const checkedInTrash of [true, false]) {
      h.db.sql.exec('DELETE FROM team_audit_events');
      const { id } = await makeItem(ada.auth, { teamId: 'team1' });
      const code = await publicLink(ada.auth, id);
      await trash(ada.auth, id);
      if (checkedInTrash) expect((await byRoom(code)).status).toBe(204);
      await restore(ada.auth, id);
      // The room's withdraw finds the link already gone.
      expect((await byRoom(code)).status).toBe(404);
      expect(audit('team1')).toEqual([[null, 'true']]);
      expect(audit('team1', 'restored')).toHaveLength(1);
    }
  });
});

describe('POST /app/community/removed', () => {
  const removed = async (input: object, app = 'liveplanner', auth = 'lp-key') => {
    const res = await call('/app/community/removed', {
      method: 'POST',
      auth,
      headers: { 'X-Index-App': app },
      body: input,
    });
    return [res.status, res.status === 200 ? await res.json() : null];
  };

  it('takes the link away in the name of the person the app says removed the post, once, though they have left', async () => {
    const { ada, bob } = await people();
    const { id } = await makeItem(ada.auth, { teamId: 'team1' });
    const code = await publicLink(bob.auth, id);
    // user_gone is in no team: nothing here asks whether they still are.
    expect(await removed({ code, by: 'user_gone' })).toEqual([200, { removed: true }]);
    expect((await call(`/share/${code}`)).status).toBe(404);
    expect(await removed({ code, by: 'user_gone' })).toEqual([200, { removed: false }]);
    expect((await byRoom(code)).status).toBe(404);
    expect(audit('team1')).toEqual([['user_gone', 'true']]);
  });

  it('is logged in somebody else’s My Work, and nowhere for one’s own', async () => {
    const { ada, bob } = await people();
    const theirs = await makeItem(ada.auth);
    await removed({ code: await publicLink(bob.auth, theirs.id), by: 'user_b' });
    expect(audit('my_user_a')).toEqual([['user_b', 'true']]);
  });

  it('is the item’s own app’s alone, for a post’s link and a real account', async () => {
    const { ada } = await people();
    const { id } = await makeItem(ada.auth, { teamId: 'team1' });
    const code = await publicLink(ada.auth, id);
    const pass = await share(ada.auth, id, { level: 'view' });
    expect((await removed({ code, by: 'user_b' }, 'liveplanner', ada.auth))[0]).toBe(401);
    expect(await removed({ code, by: 'user_b' }, 'livediagram', 'ld-key')).toEqual([
      200,
      { removed: false },
    ]);
    expect(await removed({ code: pass, by: 'user_b' })).toEqual([200, { removed: false }]);
    for (const bad of [{ code }, { by: 'user_b' }, { code, by: '' }, { code, by: 'link:abc' }])
      expect((await removed(bad))[0]).toBe(400);
    expect((await asApp('/app/community/removed', 'GET')).status).toBe(404);
    expect((await call(`/share/${code}`)).status).toBe(200);
    expect((await call(`/share/${pass}`)).status).toBe(200);
    expect(audit('team1')).toEqual([]);
  });
});
