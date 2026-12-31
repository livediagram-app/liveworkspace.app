// Read only is the server's (docs/specs/027-repositories/github-diagrams.md "Read only, on the server"): every way a
// diagram's content is written, tried on one kept in GitHub. The table there and the tables here are the same list.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { testSocket } from '@liveworkspace/automations/testing/room-world';
import { automationTabTemplates } from '@livediagram/templates';
import { answerDocumentRequest } from '../document-room/document-route';
import { KeptInGithubError, writesContent } from '../document-room/github/keep-guard';
import { personTagFor } from '@liveworkspace/api-kit/person-tag';
import { ANA, BEN, box, githubWorld, type GithubWorld } from './test-github-world';

let w: GithubWorld;
beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: Date.UTC(2026, 11, 1, 9) });
  for (const level of ['info', 'warn', 'debug', 'error'] as const)
    vi.spyOn(console, level).mockImplementation(() => {});
  w = await githubWorld();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const D = '/api/documents/d1';
const T = `${D}/tabs/d1-t1`;
const content = () => {
  const { db } = w.room('d1');
  return JSON.stringify([
    db.prepare('SELECT * FROM tabs').all(),
    db.prepare('SELECT * FROM document_tabs').all(),
    db.prepare('SELECT presentation FROM document').all(),
  ]);
};
const tab = { id: 'd1-t1', name: 'One', elements: [box('x')], rev: 1 };
const graph = { nodes: [{ id: 'x', label: 'X' }], edges: [] };

const CONTENT: [string, string, string, unknown][] = [
  ['the whole tab', 'PUT', T, tab],
  ['a tab delta', 'POST', `${T}/delta`, { base: 1, ops: [] }],
  ['a new tab', 'PUT', `${D}/tabs/d1-new`, { ...tab, id: 'd1-new', rev: 0 }],
  ['a tab deleted', 'DELETE', T, undefined],
  ['a tab renamed', 'PUT', `${T}/name`, { name: 'Two' }],
  ['a tab linked from another document', 'POST', `${T}/link`, { from: 'd2' }],
  ['tabs reordered or filed', 'PUT', D, { tabIds: ['d1-t1'] }],
  ['every tab', 'PUT', D, { tabs: [tab] }],
  ['the deck', 'PUT', D, { presentation: '{}' }],
  ['slides appended', 'PUT', D, { appendSlides: [] }],
  ['a create over it', 'POST', '/api/documents', { id: 'd1', name: 'Mine', tabs: [tab] }],
  ['a changeset', 'POST', `${T}/changesets`, { replace: { graph } }],
  ['a changeset on a new tab', 'POST', `${D}/tabs/t9/changesets`, { replace: { graph } }],
  ['a changeset reverted', 'POST', `${D}/changesets/c1/revert`, {}],
  ['AI Draw', 'POST', `${T}/ai-draw/apply`, {}],
  ['the Q&A board', 'POST', `${T}/qa`, { elementId: 'a', action: { kind: 'submit', text: 'x' } }],
  ['an action’s status', 'POST', `${T}/actions/a/x/status`, { status: 'done' }],
  ['a restore from History', 'POST', `${D}/snapshots/s1/revert`, {}],
  ['a path nobody has written yet', 'POST', `${D}/something-new`, {}],
];

describe('over the api, which the editor, the CLI and MCP all write through', () => {
  it.each(CONTENT)('%s is refused while locked', async (_name, method, path, body) => {
    await w.kept();
    const before = content();
    const res = await w.api(ANA, method, path, body === undefined ? {} : { body });
    // A path the worker has no door for never reaches the document.
    if (path.endsWith('something-new')) expect(res.status).toBeGreaterThanOrEqual(400);
    else {
      expect(res.status).toBe(423);
      expect(await res.json()).toMatchObject({ error: 'kept_in_github' });
    }
    expect(content()).toBe(before);
  });

  // The list that names requests is the first line; the database is the second, and holds without it.
  it.each(CONTENT.filter(([n]) => !/linked|reverted|History|nobody|AI Draw|delta/.test(n)))(
    '%s writes nothing even when no list stops it',
    async (_name, method, path, body) => {
      await w.kept();
      const before = content();
      const { object: room } = w.room('d1');
      const request = new Request(`https://x.test${path}`, {
        method,
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
      const identity = {
        accountUserId: ANA,
        verifiedUserId: ANA,
        accountEmail: null,
        owner: ANA,
        token: null,
        workbench: null,
        bearer: null,
        teams: null,
        grant: {
          item: 'd1',
          level: 'edit',
          tab: null,
          sub: ANA,
          team: null,
          owner: ANA,
          exp: 9e9,
          shareCode: null,
          token: 'g',
        },
      } as never;
      await answerDocumentRequest(room.requireEnv(), request, identity, () => {}, null).catch(
        () => null,
      );
      expect(content()).toBe(before);
    },
  );

  it('leaves what is not content alone: its name, sharing, History, comments, reads', async () => {
    await w.kept();
    const ok = async (method: string, path: string, body?: unknown) => {
      const res = await w.api(ANA, method, path, body === undefined ? {} : { body });
      expect(res.status, `${method} ${path} ${await res.clone().text()}`).toBeLessThan(300);
      return res;
    };
    await ok('PUT', D, { name: 'Renamed' });
    await ok('POST', `${D}/share`, { role: 'view' });
    await ok('GET', T);
    const said = await ok('POST', `${T}/comments`, { elementId: 'a', text: 'Hello' });
    const { comment } = await said.json<{ comment: { id: string } }>();
    const thread = await (await ok('GET', `${D}/comments`)).json();
    expect(JSON.stringify(thread)).toContain('Hello');
    await ok('POST', `${T}/comments/${comment.id}/resolve`);
    await ok('POST', `${T}/comments/${comment.id}/reopen`);
    await ok('POST', `${D}/copy`);
    await ok('DELETE', D);
    await w.settle();
  });

  it('a copy of it is nobody’s but whoever made it', async () => {
    await w.kept();
    const res = await w.api(ANA, 'POST', `${D}/copy`);
    const { document } = await res.json<{ document: { id: string } }>();
    await w.settle();
    expect(w.room(document.id).object.keep.get()).toBeNull();
  });
});

describe('without a request', () => {
  it('another app’s automation step, a connected tab, a plan’s or a graph’s tab, and a shared tab', async () => {
    await w.kept();
    const before = content();
    const { object: room } = w.room('d1');
    const step = await room
      .automationStep('d1', {
        author: ANA,
        rule: { id: 'r1', name: 'Card Done', app: 'liveplanner', item: 'p1' },
        from: { title: 'Launch', url: 'https://liveplanner.app/plan/p1' },
        chain: { id: 'c1', hops: 1, rules: ['liveplanner:p1:r1'] },
        step: {
          kind: 'doc_tab',
          target: { app: 'livediagram', item: 'd1', title: 'Board' },
          docTemplate: automationTabTemplates()[0]!.id,
          name: 'Notes',
        },
      } as never)
      .catch(() => ({ ok: false }));
    expect(step).toMatchObject({ ok: false });
    expect(await room.addConnectedTab('d1', { connectionId: 'c', name: 'P' } as never)).toBe(
      'not_found',
    );
    expect(await room.removeConnectedTab('d1', 'c')).toBe('not_found');
    const drawn = { tabId: 'd1-t1', name: 'x', elements: [box('x')], owner: ANA };
    expect(await room.drawPlanTab('d1', drawn)).toEqual({ status: 'not_found' });
    expect(await room.drawGraphTab('d1', drawn)).toEqual({ status: 'not_found' });
    expect(await room.receiveShares('d1', 'd2', [{} as never])).toEqual(['gone']);
    expect(await room.sharedTabCopy('d1', 'd1-t1')).toBeNull();
    expect(await room.shareJoined('d1', 'd1-t1', 'd2', 0)).toBe(false);
    await expect(room.importCopy('d1', { tabs: [] } as never)).rejects.toThrow();
    expect(content()).toBe(before);
  });
});

describe('over the socket', () => {
  type Frame = { kind: string; op?: { kind: string } };
  const join = async (id: string, person: string | null) => {
    const { object: room } = w.room(id);
    const ws = testSocket();
    room.acceptSession(
      ws as unknown as WebSocket,
      'edit',
      false,
      null,
      null,
      person ? await personTagFor(id, person) : null,
      null,
      null,
      null,
      id,
    );
    const send = (frame: unknown) =>
      room.webSocketMessage(ws as unknown as WebSocket, JSON.stringify(frame));
    send({ kind: 'hello', participant: { id: 'x', name: person ?? 'Guest', color: '#123456' } });
    return { ws, send };
  };
  const ops = (ws: { sent: unknown[] }) =>
    ws.sent
      .map((m) => (typeof m === 'string' ? (JSON.parse(m) as Frame) : (m as Frame)))
      .filter((f) => f.kind === 'op')
      .map((f) => f.op!.kind);
  const move = {
    kind: 'op',
    op: { kind: 'el', tabId: 'd1-t1', op: { kind: 'update', element: { ...box('a'), x: 50 } } },
  };
  const react = {
    kind: 'op',
    op: {
      kind: 'el-delta',
      tabId: 'd1-t1',
      elementId: 'a',
      delta: { kind: 'comment-react', by: 'x', emoji: 'up', commentId: 'c', on: true },
    },
  };

  it('relays no change while locked, and the holder’s alone while unlocked', async () => {
    await w.kept('d1', { push: ['ana', 'ben'] });
    const ana = await join('d1', ANA);
    const ben = await join('d1', BEN);
    const guest = await join('d1', null);
    const clear = () => [ana, ben, guest].forEach((s) => void (s.ws.sent.length = 0));
    clear();
    ana.send(move);
    ben.send(move);
    guest.send(move);
    expect([ana, ben, guest].flatMap((s) => ops(s.ws))).toEqual([]);
    ana.send({ kind: 'op', op: { kind: 'cursor', x: 1, y: 1, tabId: 'd1-t1' } });
    expect(ops(ben.ws).length + ben.ws.sent.length).toBeGreaterThan(0);

    await w.move(ANA, 'd1', 'unlock');
    clear();
    ben.send(move);
    guest.send(move);
    expect(ops(ana.ws)).toEqual([]);
    ana.send(move);
    expect(ops(ben.ws)).toEqual(['el']);

    await w.move(ANA, 'd1', 'release');
    clear();
    ana.send(move);
    expect(ops(ben.ws)).toEqual([]);
  });

  it('still relays a reaction to a comment', async () => {
    await w.kept();
    const ana = await join('d1', ANA);
    const ben = await join('d1', BEN);
    ana.ws.sent.length = 0;
    ben.send(react);
    expect(ops(ana.ws)).toEqual(['el-delta']);
  });
});

describe('the guard', () => {
  it.each([
    ['INSERT INTO tabs (id) VALUES (?)', true],
    ['INSERT OR REPLACE INTO document_tabs (tab_id) VALUES (?)', true],
    ['insert or ignore into "tabs" (id) values (?)', true],
    ['UPDATE tabs SET data = ? WHERE id = ?', true],
    ['  DELETE\n FROM   document_tabs WHERE tab_id = ?', true],
    ['WITH x AS (SELECT 1) DELETE FROM tabs', true],
    ['UPDATE document SET presentation = ? WHERE id = ?', true],
    ['UPDATE document SET name = ? WHERE id = ?', false],
    ['SELECT data FROM tabs', false],
    ['INSERT INTO snapshots (id) SELECT id FROM tabs', false],
    ['UPDATE tab_shares SET x = 1', false],
    ['DELETE FROM snapshots WHERE id = ?', false],
  ])('%s', (query, writes) => {
    expect(writesContent(query)).toBe(writes);
    expect(writesContent(query)).toBe(writes);
  });

  it('refuses a statement run on the room’s own database, and only while kept', async () => {
    const repo = await w.kept();
    const { object: room } = w.room('d1');
    const write = () =>
      room.requireEnv().DOCUMENT_DB.prepare('UPDATE tabs SET name = ?').bind('x').run();
    await expect(async () => write()).rejects.toThrow(KeptInGithubError);
    const batch = async () => {
      const db = room.requireEnv().DOCUMENT_DB;
      return db.batch([
        db.prepare('UPDATE document SET name = ?').bind('half'),
        db.prepare('DELETE FROM tabs'),
      ]);
    };
    await expect(batch).rejects.toThrow(KeptInGithubError);
    expect(w.room('d1').db.prepare('SELECT name FROM document').get()).toEqual({ name: 'Board' });
    w.gh.push(repo, { 'livediagram.toml': null });
    await w.settle();
    await write();
    expect((await w.tabs('d1'))[0]!.name).toBe('x');
  });

  it('lets nothing of the holder’s land once their pull request is being made', async () => {
    await w.kept();
    await w.move(ANA, 'd1', 'unlock');
    await w.save(ANA, 'd1', { id: 'd1-t1', name: 'One', elements: [box('a'), box('b')] });
    const locking = w.move(ANA, 'd1', 'lock');
    const late = w.save(ANA, 'd1', { id: 'd1-t1', name: 'One', elements: [box('late')] });
    const [locked, saved] = await Promise.all([locking, late]);
    expect(locked.status).toBe(200);
    const repo = w.gh.repositories.values().next().value;
    expect(repo).toBeDefined();
    const sent = w.gh.text(repo!, w.path('d1'), repo!.pulls[0]!.branch)!;
    // Landed before the lock and so sent, or refused; never written here and missing there.
    if (saved.ok) expect(sent).toContain('"late"');
    else {
      expect(saved.status).toBe(423);
      expect(await w.labels('d1')).toEqual(['a', 'b']);
    }
  });
});
