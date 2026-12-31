import { describeTabSave } from '@liveworkspace/api-core/testing/tab-save-suite';
import { OWNER, tabSaveKit } from '@liveworkspace/api-core/testing/tab-save-kit';
import { describe, expect, it, vi } from 'vitest';
import { CHANGESET_MERGE_WINDOW_MS } from '@liveplanner/api-schema';
import { elementFingerprint, type Element } from '@liveplanner/project';
import { presetSetup } from '@liveplanner/items';
import { sqliteD1, type SqliteD1 } from '../test-sqlite-d1';
import { makeTestRouteContext } from './test-route-context';
import { handleProjects } from './projects';

const kit = tabSaveKit<SqliteD1, Element>({
  item: 'project',
  store: 'plan',
  handleItems: handleProjects,
  makeTestRouteContext,
  sqliteD1,
  shape: 'square',
  elementFingerprint,
});
const { box, itemWith, save, stored } = kit;

describeTabSave(kit, {
  mergeWindowMs: CHANGESET_MERGE_WINDOW_MS,
  storeOf: (db) => (db as SqliteD1).env.PLAN_DB,
  malformed: { label: 5 },
  tokenRefusal:
    'Agents and scripts write tabs with changesets: POST /api/projects/D/tabs/t1/changesets',
  visitor: { owner: 'user_v', accountUserId: 'user_v', verifiedUserId: 'user_v' },
  workbenches: true,
  targetNames: true,
  images: false,
  components: false,
  elementComments: false,
  pages: null,
});

describe('the tab PUT', () => {
  // docs/specs/009-elements/README.md: a retired diagram kind (a step chip, even a malformed one) is dropped on the
  // way in, so the rest of the tab saves.
  it('drops a retired diagram kind and saves the rest', async () => {
    const db = await itemWith([box('a')]);
    const step = { ...box('s'), shape: 'step', label: 5 } as unknown as Element;
    const res = await save(db, [box('a'), step]);
    expect(res.status).toBe(200);
    expect(stored(db).map((e) => e.id)).toEqual(['a']);
  });
});

// docs/specs/026-plan/plan-mode.md "No comment thread on any canvas element" (Work Tracker 751): retiring element
// threads strips nothing, so a tab carrying them round-trips through a save unchanged.
describe('a stored element comment thread', () => {
  it('is kept exactly as stored through a save, on a shape and on a Comment panel', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const thread = {
      resolved: true,
      comments: [
        {
          id: 'c1',
          text: 'Why here?',
          createdAt: 5,
          authorName: 'Priya',
          authorColor: '#123456',
          authorId: 'priya',
        },
      ],
    };
    const elements = [
      { ...box('a'), commentThread: thread },
      { ...box('p'), shape: 'comment-pin', commentThread: thread },
    ] as Element[];
    const db = await itemWith(elements);
    expect((await save(db, [...elements, box('b')])).status).toBe(200);
    const kept = stored(db) as (Element & { commentThread?: unknown })[];
    expect(kept.map((e) => e.commentThread)).toEqual([thread, thread, undefined]);
  });
});

// Work Tracker 878: the retired path is closed at the server. A save that adds a comment to an element's own thread has it
// dropped; the stored ones stay, and a Sheet cell's new comment lands.
describe('a new element comment in a save', () => {
  const comment = (id: string) => ({
    id,
    text: 'Why here?',
    createdAt: 5,
    authorName: 'Priya',
    authorColor: '#123456',
    authorId: 'priya',
  });
  it('is stripped, the stored ones and the rest of the save kept', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const before = { resolved: false, comments: [comment('c1')] };
    const db = await itemWith([{ ...box('a'), commentThread: before }] as Element[]);
    const sent = [
      { ...box('a'), commentThread: { resolved: true, comments: [comment('c1'), comment('c2')] } },
      { ...box('n'), commentThread: { resolved: false, comments: [comment('c3')] } },
    ] as Element[];
    expect((await save(db, sent)).status).toBe(200);
    const kept = stored(db) as (Element & { commentThread?: unknown })[];
    expect(kept.map((e) => e.commentThread)).toEqual([
      { resolved: true, comments: [expect.objectContaining({ id: 'c1' })] },
      undefined,
    ]);
    expect(kept.map((e) => e.id)).toEqual(['a', 'n']);
  });

  it('on a Sheet cell lands', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const db = await itemWith([{ ...box('s'), shape: 'plan-sheet' }] as Element[]);
    const cellComments = { 'row001:cola01': { resolved: false, comments: [comment('c9')] } };
    const sent = [{ ...box('s'), shape: 'plan-sheet', cellComments }] as Element[];
    expect((await save(db, sent)).status).toBe(200);
    const kept = stored(db) as (Element & { cellComments?: typeof cellComments })[];
    expect(kept[0]?.cellComments?.['row001:cola01']?.comments.map((c) => c.id)).toEqual(['c9']);
  });
});

// A writer with no profile (a guest who never set a name) is still held to the author lock: their save can't
// relabel, reword or take over someone else's comment, nor mark it an agent's. It used to skip the lock and store
// the body as sent. Their own new comment keeps its claimed name, cut to a presence name's length.
describe('a profile-less writer', () => {
  const cell = 'row001:cola01';
  const sheet = (comments: object[]) =>
    [
      {
        ...box('s'),
        shape: 'plan-sheet',
        cellComments: { [cell]: { resolved: false, comments } },
      },
    ] as Element[];
  const priya = {
    id: 'c1',
    text: 'Why here?',
    createdAt: 5,
    authorName: 'Priya',
    authorColor: '#123456',
    authorId: 'priya',
  };
  const cellOf = (db: SqliteD1) =>
    (stored(db) as (Element & { cellComments?: Record<string, { comments: object[] }> })[])[0]
      ?.cellComments?.[cell]?.comments;

  it("can't rewrite someone else's comment", async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const db = await itemWith(sheet([priya]));
    const forged = {
      ...priya,
      text: 'Forged',
      authorName: 'Mallory',
      authorId: OWNER,
      ai: true,
      needsResponse: true,
    };
    expect((await save(db, sheet([forged]))).status).toBe(200);
    expect(cellOf(db)).toEqual([priya]);
  });

  it('posts their own under the name they claim, cut to length and theirs', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const db = await itemWith(sheet([]));
    const mine = { ...priya, id: 'c2', authorName: 'x'.repeat(500), authorId: 'priya', ai: true };
    expect((await save(db, sheet([mine]))).status).toBe(200);
    const [kept] = (cellOf(db) ?? []) as (typeof priya & { ai?: true })[];
    expect(kept?.authorId).toBe(OWNER);
    expect(kept?.authorName).toBe('x'.repeat(120));
    expect(kept?.ai).toBeUndefined();
  });
});

// docs/specs/026-plan/items.md "Who may do what": a board or plan view shows every card, so a link confined to one
// tab may not add the first one to it; a board already there stays theirs to edit around.
describe('a tab-scoped link and boards', () => {
  const board = {
    id: 'b1',
    type: 'shape',
    shape: 'plan-board',
    x: 0,
    y: 0,
    width: 800,
    height: 400,
    planBoard: presetSetup('kanban'),
  } as unknown as Element;
  const asVisitor = (db: SqliteD1, elements: Element[]) =>
    handleProjects(
      makeTestRouteContext('PUT', '/api/projects/D/tabs/t1', {
        env: db.env,
        owner: 'v',
        verifiedUserId: 'v',
        accountUserId: 'v',
        token: null,
        headers: { 'X-Share-Code': 'TAB1' },
        body: { id: 't1', name: 'Board', elements },
      }),
    );

  it("keeps the tab's structure when the link's save adds a board, and saves the rest", async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const db = await itemWith([box('a')]);
    db.sql
      .prepare(
        "INSERT INTO test_share_links (code, project_id, role, tab_id, created_at) VALUES ('TAB1', 'D', 'edit', 't1', 1)",
      )
      .run();
    // A lagging autosave may carry a board the owner just removed: the save lands, the board doesn't.
    expect((await asVisitor(db, [box('a'), board])).status).toBe(200);
    expect(stored(db).map((e) => e.id)).toEqual(['a']);
    // A plain edit from the link still saves.
    expect((await asVisitor(db, [box('a', 'moved')])).status).toBe(200);
    // The owner adds the board; the link may then save the tab with it.
    expect((await save(db, [box('a', 'moved'), board])).status).toBe(200);
    expect((await asVisitor(db, [box('a', 'again'), board])).status).toBe(200);
    expect(stored(db).map((e) => e.id)).toEqual(['a', 'b1']);
  });
});
