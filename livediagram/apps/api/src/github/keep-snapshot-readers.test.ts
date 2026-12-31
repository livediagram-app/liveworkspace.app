// Whose ids the versions this feature leaves in History show (docs/specs/013-workspace/snapshots.md "Whose ids a reader
// sees"): the owner, an Editor, a Participant and a Viewer, signed in and signed out, of a diagram kept in GitHub. The
// shared contract (@liveworkspace/snapshots/testing/reader-roles) holds an ordinary diagram's; it reverts, which a
// locked one refuses, so a kept one's is here.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { KEPT_NAMES } from '../document-room/github/keep-names';
import {
  ANA,
  BEN,
  box,
  CAT,
  githubWorld,
  type GithubWorld,
  type TestTab,
} from './test-github-world';

const GUEST = 'guest_gil';
const EVERYONE = [ANA, BEN, CAT, GUEST];
const TOKEN = 'tok_ben';
const LATE_PATH = '/api/documents/d1/github/late';
const SNAPSHOTS = '/api/documents/d1/snapshots';

type Author = { id: string; name: string } | null;
type Row = { id: string; name: string; author: Author };
type Comment = { id: string; authorId?: string; tokenId?: string; authorName: string };

const thread = {
  resolved: false,
  comments: EVERYONE.map((authorId) => ({
    id: `by-${authorId}`,
    text: 'Hello',
    createdAt: 1,
    authorName: 'Someone',
    authorColor: '#123456',
    authorId,
    ...(authorId === BEN ? { tokenId: TOKEN } : {}),
  })),
};
const typed = (label: string): TestTab => ({
  id: 'd1-t1',
  name: 'One',
  elements: [box('a', label)],
});
const idsIn = (text: string) => [...EVERYONE, TOKEN].filter((id) => text.includes(`"${id}"`));
const commentsIn = (tabs: readonly TestTab[]): Comment[] =>
  tabs.flatMap((t) =>
    t.elements.flatMap(
      (el) => (el as { commentThread?: { comments: Comment[] } }).commentThread?.comments ?? [],
    ),
  );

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

const link = async (role: 'edit' | 'participate' | 'view') => {
  const res = await w.api(ANA, 'POST', '/api/documents/d1/share', { body: { role } });
  return (await res.json<{ link: { code: string } }>()).link.code;
};
// The stored text of every snapshot, by id: what no read may change.
const stored = () =>
  JSON.stringify(
    w.room('d1').db.prepare('SELECT * FROM snapshot_chunks ORDER BY snapshot_id, seq').all(),
  );
const list = async (person: string, code?: string) => {
  const res = await w.api(person, 'GET', SNAPSHOTS, code ? { code } : {});
  expect(res.status).toBe(200);
  const text = await res.text();
  return { text, rows: (JSON.parse(text) as { snapshots: Row[] }).snapshots };
};
const read = async (person: string, id: string, code?: string) => {
  const res = await w.api(person, 'GET', `${SNAPSHOTS}/${id}`, code ? { code } : {});
  expect(res.status).toBe(200);
  const body = await res.json<{ snapshot: Row; text: string }>();
  const { document } = JSON.parse(body.text) as { document: { tabs: TestTab[] } };
  return { ...body, comments: commentsIn(document.tabs) };
};

// A kept diagram everyone commented on, with a version of each way one is made: edits given up (Ana's), and edits not
// saved when it locked, by an Editor signed in and one signed out.
async function keptWithHistory(): Promise<string> {
  await w.kept();
  w.person(BEN, 'Ben Ode');
  const edit = await link('edit');
  await w.move(ANA, 'd1', 'unlock');
  await w.save(ANA, 'd1', typed('Given up'));
  // Straight into the store: a save would credit every comment to whoever saved.
  const { db } = w.room('d1');
  const [tab] = await w.tabs('d1');
  const { id: _id, name: _name, ...body } = tab!;
  const elements = body.elements.map((el) => ({ ...el, commentThread: thread }));
  db.prepare('UPDATE tabs SET data = ?, rev = rev + 1 WHERE id = ?').run(
    JSON.stringify({ ...body, elements }),
    'd1-t1',
  );
  expect((await w.move(ANA, 'd1', 'release')).status).toBe(200);
  for (const person of [BEN, GUEST]) {
    const res = await w.api(person, 'POST', LATE_PATH, {
      body: { tabs: [typed(`Late by ${person}`)] },
      code: edit,
    });
    // The door says where the edits went and nothing of anybody.
    expect(await res.json()).toEqual({ kept: 'history' });
  }
  return edit;
}

describe('whose ids a kept diagram’s versions show', () => {
  it('the owner: every one', async () => {
    await keptWithHistory();
    const { rows } = await list(ANA);
    expect(rows.map((s) => [s.name, s.author?.id]).sort()).toEqual([
      [KEPT_NAMES.gaveUp, ANA],
      [KEPT_NAMES.late, GUEST],
      [KEPT_NAMES.late, BEN],
    ]);
    for (const { id } of rows) {
      const seen = await read(ANA, id);
      expect(seen.comments).toEqual(thread.comments);
    }
  });

  it.each([
    ['signed in', BEN, [BEN, TOKEN]],
    ['signed out', GUEST, [GUEST]],
  ])('an Editor through a link, %s: their own alone', async (_how, person, own) => {
    const edit = await keptWithHistory();
    const before = stored();
    const { text, rows } = await list(person, edit);
    expect(idsIn(text)).toEqual([person]);
    expect(rows).toHaveLength(3);
    for (const row of rows) {
      const seen = await read(person, row.id, edit);
      expect(idsIn(seen.text)).toEqual(own);
      expect(seen.comments.map((c) => c.id)).toEqual(thread.comments.map((c) => c.id));
      expect(seen.comments.every((c) => c.authorName === 'Someone')).toBe(true);
      expect(seen.snapshot.author).toEqual(row.author);
      expect(seen.snapshot.author!.name).not.toBe('');
      expect(['', person]).toContain(seen.snapshot.author!.id);
    }
    expect(stored()).toBe(before);
  });

  it('a Participant and a Viewer: nothing', async () => {
    await keptWithHistory();
    const { rows } = await list(ANA);
    for (const role of ['participate', 'view'] as const) {
      const code = await link(role);
      for (const person of [CAT, 'guest_other', null])
        for (const path of [SNAPSHOTS, ...rows.map((s) => `${SNAPSHOTS}/${s.id}`)]) {
          const res = await w.api(person, 'GET', path, { code });
          expect(res.status).toBe(404);
          expect(idsIn(await res.text())).toEqual([]);
        }
    }
  });

  it('a revert is refused while it is locked, and later puts every author back, whoever reverts', async () => {
    const edit = await keptWithHistory();
    const late = (await list(BEN, edit)).rows.find((s) => s.author?.id === BEN)!;
    await read(BEN, late.id, edit);
    const revert = () => w.api(BEN, 'POST', `${SNAPSHOTS}/${late.id}/revert`, { code: edit });
    const refused = await revert();
    expect(refused.status).toBe(423);
    expect(idsIn(await refused.text())).toEqual([]);

    // The repository lets it go, and the comments go from the diagram.
    await w.room('d1').object.githubRelease('d1', w.room('d1').object.keep.get()!.repositoryId);
    expect(w.room('d1').object.keep.get()).toBeNull();
    expect((await w.save(ANA, 'd1', typed('Empty'))).status).toBe(200);
    expect(commentsIn(await w.tabs('d1'))).toEqual([]);

    const done = await revert();
    expect(done.status).toBe(200);
    expect(idsIn(await done.text())).toEqual([]);
    expect(await w.labels('d1')).toEqual([`Late by ${BEN}`]);
    expect(commentsIn(await w.tabs('d1'))).toEqual(thread.comments);
  });
});
