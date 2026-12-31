// What somebody had not saved when a diagram locked under them (docs/specs/027-repositories/github-diagrams.md
// "Unsaved when it locks"): kept as a version in History, for every way a diagram locks, and never let into the diagram.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readDocumentFile } from '../document-room/document-file';
import { KEPT_NAMES } from '../document-room/github/keep-names';
import {
  LATE_EDITS_EACH_MAX,
  LATE_EDITS_MAX,
  LATE_EDITS_MS,
  UNLOCK_IDLE_MS,
} from './github-config';
import { ANA, BEN, box, githubWorld, type GithubWorld, type TestTab } from './test-github-world';

let w: GithubWorld;
beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: Date.UTC(2026, 11, 1, 9) });
  for (const level of ['info', 'warn', 'error'] as const)
    vi.spyOn(console, level).mockImplementation(() => {});
  w = await githubWorld();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const typed = (label = 'Typed late'): TestTab => ({
  id: 'd1-t1',
  name: 'One',
  elements: [box('a', label)],
});
const content = () => {
  const { db } = w.room('d1');
  return JSON.stringify([
    db.prepare('SELECT * FROM tabs').all(),
    db.prepare('SELECT * FROM document_tabs').all(),
    db.prepare('SELECT presentation FROM document').all(),
  ]);
};
type Row = { id: string; name: string; kind: string; author_id: string; author_name: string };
const history = () =>
  w.room('d1').db.prepare('SELECT * FROM snapshots ORDER BY created_at, rowid').all() as Row[];
const lateOnes = () => history().filter((s) => s.name === KEPT_NAMES.late);
const kept = (id: string) => {
  const rows = w
    .room('d1')
    .db.prepare('SELECT data FROM snapshot_chunks WHERE snapshot_id = ? ORDER BY seq')
    .all(id) as { data: string }[];
  const read = readDocumentFile(rows.map((r) => r.data).join(''), { keepIds: true });
  if (!read.ok) throw new Error(read.failure);
  return {
    presentation: read.content.presentation,
    tabs: read.content.copy.tabs.map((t) => ({
      id: t.id,
      name: t.name,
      folder: t.folder,
      labels: (JSON.parse(t.data) as TestTab).elements.map(
        (e) => (e as { label?: string }).label ?? '',
      ),
    })),
  };
};
const link = async (role: 'edit' | 'participate' | 'view', tabId?: string) => {
  const res = await w.api(ANA, 'POST', '/api/documents/d1/share', {
    body: { role, ...(tabId ? { tabId } : {}) },
  });
  return (await res.json<{ link: { code: string } }>()).link.code;
};
const send = async (person: string | null, body: unknown, code?: string) => {
  const res = await w.api(person, 'POST', '/api/documents/d1/github/late', {
    body,
    ...(code ? { code } : {}),
  });
  return { status: res.status, ...(await res.json<{ kept?: string; error?: string }>()) };
};

describe('every way a diagram locks under somebody', () => {
  const ways: [string, () => Promise<unknown>][] = [
    ['the first lock', async () => {}],
    [
      'Give Up',
      async () => {
        await w.move(ANA, 'd1', 'unlock');
        await w.save(ANA, 'd1', typed('Saved'));
        await w.move(ANA, 'd1', 'release');
      },
    ],
    [
      'the idle hour',
      async () => {
        await w.move(ANA, 'd1', 'unlock');
        await w.pass(UNLOCK_IDLE_MS + 60_000, UNLOCK_IDLE_MS / 4);
      },
    ],
    [
      'a lock from another tab',
      async () => {
        await w.move(ANA, 'd1', 'unlock');
        await w.save(ANA, 'd1', typed('Saved'));
        await w.move(ANA, 'd1', 'lock', { body: { title: 'Saved' } });
        await w.settle();
      },
    ],
  ];
  it.each(ways)('%s: what was typed is in History, the diagram untouched', async (_way, lock) => {
    const repo = await w.kept();
    await lock();
    const before = content();
    const refs = JSON.stringify([...repo.refs]);
    expect(await send(ANA, { tabs: [typed()] })).toEqual({ status: 200, kept: 'history' });
    expect(content()).toBe(before);
    expect(JSON.stringify([...repo.refs])).toBe(refs);
    const [version] = lateOnes();
    expect(version).toMatchObject({ kind: 'manual', author_id: ANA, author_name: 'Ana Lima' });
    expect(kept(version!.id).tabs).toEqual([
      { id: 'd1-t1', name: 'One', folder: null, labels: ['Typed late'] },
    ]);
  });

  it.each(['merge', 'close'] as const)('a %s that landed while they were away', async (end) => {
    const repo = await w.kept();
    await w.move(ANA, 'd1', 'unlock');
    await w.save(ANA, 'd1', typed('Saved'));
    await w.move(ANA, 'd1', 'lock', { body: { title: 'Saved' } });
    await w.settle();
    w.gh[end](repo, repo.pulls[0]!.number);
    await w.settle();
    const before = content();
    expect(await send(ANA, { tabs: [typed()] })).toMatchObject({ kept: 'history' });
    expect(content()).toBe(before);
  });

  it('while the pull request is being made', async () => {
    await w.kept();
    await w.move(ANA, 'd1', 'unlock');
    await w.save(ANA, 'd1', typed('Saved'));
    const { object: room } = w.room('d1');
    room.keep.set({ ...room.keep.get()!, lockingUntil: Date.now() + 60_000 });
    const before = content();
    expect(await send(ANA, { tabs: [typed()] })).toMatchObject({ kept: 'history' });
    expect(content()).toBe(before);
  });

  it('comes in with an old copy too: nothing is written over, so nothing is fenced off', async () => {
    await w.kept();
    await w.move(ANA, 'd1', 'unlock');
    await w.save(ANA, 'd1', typed('Saved'));
    await w.move(ANA, 'd1', 'release');
    await w.move(ANA, 'd1', 'unlock');
    // The holder is not shut out: their own save is the way.
    expect(await send(ANA, { tabs: [typed()] })).toEqual({ status: 200, kept: 'open' });
    expect(lateOnes()).toEqual([]);
  });
});

describe('what is kept', () => {
  it('tabs added, removed, renamed, filed and reordered, and the deck', async () => {
    w.person(ANA, 'Ana Lima', 'ana');
    await w.create(ANA, 'd1', 'Board', [
      { id: 'd1-t1', name: 'One', elements: [box('a')] },
      { id: 'd1-t2', name: 'Two', elements: [box('b', 'Two stays')] },
      { id: 'd1-t3', name: 'Three', elements: [box('c')] },
    ]);
    await w.repository(['d1']);
    await w.connect(ANA, 'ana');
    const deck = JSON.stringify({ slides: [{ id: 's1', tabId: 'd1-t1', elementIds: ['a'] }] });
    expect(
      await send(ANA, {
        tabs: [{ id: 'd1-new', name: 'New', elements: [box('n', 'New')] }],
        order: [
          { id: 'd1-new', name: 'New' },
          { id: 'd1-t2', name: 'Second', folder: 'Drafts' },
          { id: 'd1-t1', name: 'One', folder: ' ' },
          { id: 'gone', name: 'Gone' },
        ],
        presentation: deck,
      }),
    ).toMatchObject({ kept: 'history' });
    expect(kept(lateOnes()[0]!.id)).toEqual({
      presentation: deck,
      tabs: [
        { id: 'd1-new', name: 'New', folder: null, labels: ['New'] },
        { id: 'd1-t2', name: 'Second', folder: 'Drafts', labels: ['Two stays'] },
        { id: 'd1-t1', name: 'One', folder: null, labels: ['a'] },
      ],
    });
  });

  it('with no order, a new tab goes after the rest', async () => {
    await w.kept();
    await send(ANA, { tabs: [{ id: 'd1-new', name: 'New', elements: [box('n', 'New')] }] });
    expect(kept(lateOnes()[0]!.id).tabs.map((t) => t.id)).toEqual(['d1-t1', 'd1-new']);
  });

  it('nothing for edits that changed nothing', async () => {
    await w.kept();
    const [tab] = await w.tabs('d1');
    expect(await send(ANA, { tabs: [tab] })).toEqual({ status: 200, kept: 'same' });
    expect(await send(ANA, { tabs: [] })).toEqual({ status: 200, kept: 'same' });
    expect(history()).toEqual([]);
  });

  it('comments stay the diagram’s own, whatever is sent', async () => {
    await w.kept();
    const thread = { comments: [{ id: 'c9', text: 'Forged', authorName: 'Ben', createdAt: 1 }] };
    const forged = { ...box('a', 'Typed late'), commentThread: thread };
    expect(await send(ANA, { tabs: [{ ...typed(), elements: [forged] }] })).toMatchObject({
      kept: 'history',
    });
    const rows = w.room('d1').db.prepare('SELECT data FROM snapshot_chunks').all();
    expect(JSON.stringify(rows)).toContain('Typed late');
    expect(JSON.stringify(rows)).not.toContain('Forged');
  });
});

describe('who and how much', () => {
  it('every Editor, signed in or not, and nobody else', async () => {
    await w.kept();
    w.person(BEN, 'Ben Ode');
    const edit = await link('edit');
    const before = content();
    expect(await send(BEN, { tabs: [typed('Ben')] }, edit)).toMatchObject({ kept: 'history' });
    expect(await send('guest_1', { tabs: [typed('Guest')] }, edit)).toMatchObject({
      kept: 'history',
    });
    expect(lateOnes().map((s) => s.author_id)).toEqual([BEN, 'guest_1']);
    for (const role of ['participate', 'view'] as const)
      expect((await send(BEN, { tabs: [typed()] }, await link(role))).status).toBe(403);
    expect((await send(BEN, { tabs: [typed()] }, await link('edit', 'd1-t1'))).status).toBe(403);
    expect((await send(BEN, { tabs: [typed()] })).status).toBe(404);
    expect((await send(null, { tabs: [typed()] }, await link('view'))).status).toBe(403);
    expect((await w.api(ANA, 'GET', '/api/documents/d1/github/late')).status).toBe(405);
    expect(lateOnes()).toHaveLength(2);
    expect(content()).toBe(before);
  });

  it('an API token or a workbench session never', async () => {
    await w.kept();
    const { object: room } = w.room('d1');
    const ask = (over: object) =>
      room.route(
        'd1',
        new Request('https://x.test/api/documents/d1/github/late', {
          method: 'POST',
          body: JSON.stringify({ tabs: [typed()] }),
        }),
        {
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
          ...over,
        } as never,
      );
    expect((await ask({ token: { id: 'tok' } })).status).toBeGreaterThanOrEqual(400);
    expect(
      (await ask({ workbench: { sessionId: 's', ownerId: ANA, level: 'edit' } })).status,
    ).toBeGreaterThanOrEqual(400);
    expect(lateOnes()).toEqual([]);
  });

  it('a day at most, then the editor is told', async () => {
    await w.kept();
    vi.setSystemTime(Date.now() + LATE_EDITS_MS);
    expect(await send(ANA, { tabs: [typed()] })).toMatchObject({ kept: 'history' });
    vi.setSystemTime(Date.now() + 1000);
    expect(await send(ANA, { tabs: [typed('Later')] })).toMatchObject({
      status: 409,
      error: 'github_late',
    });
    expect(lateOnes()).toHaveLength(1);
  });

  it('a few from each person for one lock, and older locks’ make room', async () => {
    await w.kept();
    const edit = await link('edit');
    for (let i = 0; i < LATE_EDITS_EACH_MAX; i++)
      expect(await send(ANA, { tabs: [typed(`Ana ${i}`)] })).toMatchObject({ kept: 'history' });
    expect(await send(ANA, { tabs: [typed('One more')] })).toMatchObject({ error: 'github_late' });
    for (let i = LATE_EDITS_EACH_MAX; i < LATE_EDITS_MAX; i++)
      expect(await send(`guest_${i}`, { tabs: [typed(`G ${i}`)] }, edit)).toMatchObject({
        kept: 'history',
      });
    expect(await send('guest_x', { tabs: [typed('Full')] }, edit)).toMatchObject({ status: 409 });
    const [oldest] = lateOnes();
    vi.setSystemTime(Date.now() + 1000);
    await w.move(ANA, 'd1', 'unlock');
    await w.move(ANA, 'd1', 'lock');
    expect(await send(ANA, { tabs: [typed('Next lock')] })).toMatchObject({ kept: 'history' });
    expect(lateOnes()).toHaveLength(LATE_EDITS_MAX);
    expect(lateOnes().map((s) => s.id)).not.toContain(oldest!.id);
  });

  it('never pushes out a version somebody took or an edit that was not merged', async () => {
    await w.kept();
    await w.api(ANA, 'POST', '/api/documents/d1/snapshots', { body: { name: 'Mine' } });
    await w.move(ANA, 'd1', 'unlock');
    await w.save(ANA, 'd1', typed('Saved'));
    await w.move(ANA, 'd1', 'release');
    for (let i = 0; i < LATE_EDITS_EACH_MAX; i++) await send(ANA, { tabs: [typed(`${i}`)] });
    expect(history().map((s) => s.name)).toEqual([
      'Mine',
      KEPT_NAMES.gaveUp,
      ...Array.from({ length: LATE_EDITS_EACH_MAX }, () => KEPT_NAMES.late),
    ]);
  });

  it('is refused whole when it is not what an editor sends', async () => {
    await w.kept();
    const bad: unknown[] = [
      {},
      { tabs: [{ id: 'x' }] },
      { tabs: [typed(), typed()] },
      { tabs: [typed()], presentation: 4 },
      { tabs: [typed()], order: 'all' },
      { tabs: [typed()], order: [null] },
      {
        tabs: [typed()],
        order: [
          { id: 'd1-t1', name: 'a' },
          { id: 'd1-t1', name: 'b' },
        ],
      },
    ];
    for (const body of bad) expect((await send(ANA, body)).status).toBe(400);
    expect(await send(ANA, { tabs: [], order: [] })).toMatchObject({ status: 409 });
    expect(
      await send(ANA, { tabs: [typed()], presentation: 'x'.repeat(256 * 1024 + 1) }),
    ).toMatchObject({ status: 413 });
    expect(
      (await send(ANA, { tabs: [typed('x'.repeat(3 * 1024 * 1024))] })).status,
    ).toBeGreaterThanOrEqual(400);
    expect(history()).toEqual([]);
  });

  it('a diagram nothing keeps has nowhere to be locked out of', async () => {
    w.person(ANA, 'Ana Lima');
    await w.create(ANA, 'd1');
    expect(await send(ANA, { tabs: [typed()] })).toEqual({ status: 200, kept: 'open' });
    expect(history()).toEqual([]);
  });
});
