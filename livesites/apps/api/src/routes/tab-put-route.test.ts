import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  CHANGESET_MERGE_WINDOW_MS,
  TAB_SAVE_CHANGES_HEADER,
  tabSaveChangesHeader,
} from '@livesites/api-schema';
import {
  elementFingerprint,
  type Element,
  type ElementOp,
  type Page,
  type Tab,
} from '@livesites/design';
import { bakerySite } from '@livesites/site-build/testing';
import type { Site } from '@livesites/design/site';
import { sqliteD1, type SqliteD1 } from '../test-sqlite-d1';
import type { Env } from '../types';
import type { ChangesetRecord } from '../db/changesets';
import { makeTestRouteContext } from './test-route-context';
import { handleSites } from './sites';

// The editor's whole-tab save (docs/specs/024-agents/blueprints/agent-changesets.md "The tab PUT"):
// refused to tokens, merged with the changesets the saver had not seen, written at the revision it
// read.

const OWNER = 'user_owner';
const box = (id: string, label = id): Element => ({
  id,
  type: 'shape',
  shape: 'square',
  x: 0,
  y: 0,
  width: 10,
  height: 10,
  label,
});

function call(
  db: SqliteD1,
  method: string,
  path: string,
  opts: { body?: unknown; headers?: Record<string, string>; token?: boolean } = {},
) {
  return handleSites(
    makeTestRouteContext(method, path, {
      env: db.env,
      owner: OWNER,
      accountUserId: opts.token ? null : OWNER,
      verifiedUserId: OWNER,
      body: opts.body,
      headers: opts.headers,
      token: opts.token ? { id: 'tok_1' } : null,
    }),
  );
}

async function siteItemWith(elements: Element[], env: Partial<Env> = {}): Promise<SqliteD1> {
  const db = sqliteD1(env);
  const res = await call(db, 'POST', '/api/sites', {
    body: { id: 'D', name: 'Board', tabs: [{ id: 't1', name: 'Board', elements }] },
  });
  expect(res.status).toBe(201);
  return db;
}

const stored = (db: SqliteD1) =>
  (
    JSON.parse(db.sql.prepare("SELECT data FROM tabs WHERE id = 't1'").get()!.data as string) as {
      elements: Element[];
    }
  ).elements;
const revOf = (db: SqliteD1) => db.sql.prepare("SELECT rev FROM tabs WHERE id = 't1'").get()!.rev;

// A changeset recorded as the pipeline records it: the tab advanced to `rev` with `n` added.
// Straight through SQLite, so a test may run it from inside an intercepted D1 batch.
function recordAdd(db: SqliteD1, n: Element, createdAt = Date.now()): number {
  const rev = Number(revOf(db)) + 1;
  const elements = [...stored(db), n];
  db.sql
    .prepare("UPDATE tabs SET data = ?, rev = ? WHERE id = 't1'")
    .run(JSON.stringify({ elements }), rev);
  const record: ChangesetRecord = {
    id: `cs_${String(rev).padStart(10, '0')}`,
    siteId: 'D',
    tabId: 't1',
    rev,
    baseRev: null,
    authorId: OWNER,
    authorName: 'Webber',
    authorColor: '#0ea5e9',
    tokenId: 'tok_1',
    summary: null,
    fingerprints: { before: {}, after: { [n.id]: elementFingerprint(n) } },
    counts: { added: 1, changed: 0, removed: 0 },
    createdTab: false,
    revertOf: null,
    createdAt,
  };
  const ops: ElementOp[] = [{ kind: 'add', element: n, at: elements.length - 1 }];
  db.sql
    .prepare(
      `INSERT INTO agent_changesets (id, site_id, tab_id, rev, author_id, author_name,
         author_color, token_id, fingerprints, added, changed, removed, created_at)
       VALUES (?, 'D', 't1', ?, ?, 'Webber', '#0ea5e9', 'tok_1', ?, 1, 0, 0, ?)`,
    )
    .run(record.id, rev, OWNER, JSON.stringify(record.fingerprints), createdAt);
  db.sql
    .prepare("INSERT INTO agent_changeset_parts (changeset_id, part, data) VALUES (?, 'ops', ?)")
    .run(record.id, JSON.stringify(ops));
  return rev;
}

const save = (
  db: SqliteD1,
  elements: Element[],
  headers: Record<string, string> = {},
  extra = {},
) =>
  call(db, 'PUT', '/api/sites/D/tabs/t1', {
    body: { id: 't1', name: 'Board', elements, ...extra },
    headers,
  });

afterEach(() => vi.restoreAllMocks());

describe('the tab PUT', () => {
  // A malformed element is refused by the schema gate like any other, never thrown on by the migrations that run
  // before it: a step chip's label a number, not text, threw in settleChips and answered 500.
  it('refuses a malformed chip as an invalid tab, not a server error', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const db = await siteItemWith([box('a')]);
    const step = { ...box('s'), shape: 'step', label: 5 } as unknown as Element;
    const res = await save(db, [box('a'), step]);
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: 'bad_request', message: 'invalid tab' });
    expect(stored(db).map((e) => e.id)).toEqual(['a']);
  });

  it('refuses an API token with use_changesets, naming the route, before reading anything', async () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => {});
    const db = await siteItemWith([box('a')]);
    const res = await call(db, 'PUT', '/api/sites/D/tabs/t1', {
      body: { id: 't1', name: 'Board', elements: [] },
      token: true,
    });
    expect(res.status).toBe(405);
    expect(await res.json()).toEqual({
      error: 'use_changesets',
      message:
        'Agents and scripts change a site by its pages and sections, never a whole tab: change_site, livesites site change, or POST /api/sites/D/tabs/t1/site',
    });
    expect(stored(db).map((e) => e.id)).toEqual(['a']);
    expect(info).toHaveBeenCalledWith('[changeset] whole-tab-refused', {
      siteId: 'D',
      tabId: 't1',
      tokenId: 'tok_1',
    });
  });

  // docs/specs/024-agents/agent-changesets.md: a workbench session is a person's editor, not a token, so its
  // whole-tab save goes through as the owner's own.
  it('saves a workbench session tab as a person editor would', async () => {
    const db = await siteItemWith([box('a')]);
    const res = await handleSites(
      makeTestRouteContext('PUT', '/api/sites/D/tabs/t1', {
        env: db.env,
        owner: OWNER,
        accountUserId: null,
        verifiedUserId: OWNER,
        token: null,
        workbench: { sessionId: 's', ownerId: OWNER, siteId: 'D' } as never,
        body: { id: 't1', name: 'Board', elements: [box('a'), box('b')] },
      }),
    );
    expect(res.status).toBe(200);
    expect(stored(db).map((e) => e.id)).toEqual(['a', 'b']);
  });

  // A tab's name is structure (docs/specs/013-workspace/tab-scoped-share-links.md): a tab-scoped
  // editor's save stores its content and keeps the stored name.
  // A connected tab's own name (liveworkspace/docs/specs/004-index/connected-tabs.md "A tab's own name"): the file's name
  // kept beside it is structure too, so a tab-scoped save neither writes nor drops it.
  it("keeps the stored file name beside a connected tab's own, writing none it lacks", async () => {
    const saved = async (storedTargetName: string | null) => {
      const db = await siteItemWith([]);
      const read = () =>
        JSON.parse(
          db.sql.prepare("SELECT data FROM tabs WHERE id = 't1'").get()!.data as string,
        ) as Record<string, unknown>;
      if (storedTargetName !== null)
        db.sql
          .prepare("UPDATE tabs SET data = ?, rev = rev + 1 WHERE id = 't1'")
          .run(JSON.stringify({ ...read(), targetName: storedTargetName }));
      const res = await handleSites(
        makeTestRouteContext('PUT', '/api/sites/D/tabs/t1', {
          env: db.env,
          owner: 'user_v',
          accountUserId: 'user_v',
          verifiedUserId: 'user_v',
          grant: {
            item: 'D',
            level: 'edit',
            tab: 't1',
            sub: 'user_v',
            team: null,
            exp: 2_000_000_000,
            shareCode: 'code1',
            token: 'g',
          },
          body: { id: 't1', name: 'Board', elements: [], targetName: 'Forged' },
        }),
      );
      expect(res.status).toBe(200);
      return read();
    };
    expect(await saved(null)).not.toHaveProperty('targetName');
    expect((await saved('Launch plan')).targetName).toBe('Launch plan');
  });

  it("keeps the stored name through a tab-scoped editor's save", async () => {
    const db = await siteItemWith([box('a')]);
    const res = await handleSites(
      makeTestRouteContext('PUT', '/api/sites/D/tabs/t1', {
        env: db.env,
        owner: 'user_v',
        accountUserId: 'user_v',
        verifiedUserId: 'user_v',
        grant: {
          item: 'D',
          level: 'edit',
          tab: 't1',
          sub: 'user_v',
          team: null,
          exp: 2_000_000_000,
          shareCode: 'code1',
          token: 'g',
        },
        body: { id: 't1', name: 'Mine now', elements: [box('a'), box('b')] },
      }),
    );
    expect(res.status).toBe(200);
    expect(stored(db).map((e) => e.id)).toEqual(['a', 'b']);
    expect(db.sql.prepare("SELECT name FROM tabs WHERE id = 't1'").get()).toEqual({
      name: 'Board',
    });
  });

  // A tab-scoped Editor's save places only mains its tab already uses (docs/specs/009-elements/components.md
  // "Reads"): an instance naming another tab's main (or one another site holds) is dropped, so the main never
  // becomes its tab's and is never served to it.
  it("drops a tab-scoped editor's instance of a main its tab did not use", async () => {
    const instance = (id: string, componentId: string): Element => ({
      id,
      type: 'shape',
      shape: 'instance',
      componentId,
      x: 0,
      y: 0,
      width: 10,
      height: 10,
    });
    const db = sqliteD1();
    const made = await call(db, 'POST', '/api/sites', {
      body: {
        id: 'D',
        name: 'Board',
        tabs: [
          { id: 't1', name: 'Board', elements: [instance('i1', 'c1')] },
          { id: 't2', name: 'Secret', elements: [instance('i2', 'c2')] },
        ],
      },
    });
    expect(made.status).toBe(201);
    const scopedSave = (elements: Element[]) =>
      handleSites(
        makeTestRouteContext('PUT', '/api/sites/D/tabs/t1', {
          env: db.env,
          owner: 'user_v',
          accountUserId: 'user_v',
          verifiedUserId: 'user_v',
          grant: {
            item: 'D',
            level: 'edit',
            tab: 't1',
            sub: 'user_v',
            team: null,
            exp: 2_000_000_000,
            shareCode: 'code1',
            token: 'g',
          },
          body: { id: 't1', name: 'Board', elements },
        }),
      );
    const res = await scopedSave([
      instance('i1', 'c1'),
      box('a'),
      instance('i3', 'c2'),
      instance('i4', 'c_other_design'),
    ]);
    expect(res.status).toBe(200);
    expect(stored(db).map((e) => e.id)).toEqual(['i1', 'a']);
    const refs = db.sql
      .prepare("SELECT component_id FROM component_refs WHERE tab_id = 't1' ORDER BY component_id")
      .all();
    expect(refs).toEqual([{ component_id: 'c1' }]);
    // A main its own tab made (its ref recorded at the make) is placed.
    db.sql.prepare("INSERT INTO component_refs (tab_id, component_id) VALUES ('t1', 'c7')").run();
    expect((await scopedSave([instance('i1', 'c1'), instance('i5', 'c7')])).status).toBe(200);
    expect(stored(db).map((e) => e.id)).toEqual(['i1', 'i5']);
    // The owner's save places any main.
    const own = await call(db, 'PUT', '/api/sites/D/tabs/t1', {
      body: { id: 't1', name: 'Board', elements: [instance('i1', 'c1'), instance('i6', 'c2')] },
    });
    expect(own.status).toBe(200);
    expect(stored(db).map((e) => e.id)).toEqual(['i1', 'i6']);
  });

  // A tab-scoped editor's save never makes a tab (docs/specs/013-workspace/tab-scoped-share-links.md): its tab
  // deleted while the editor was open reads as missing rather than coming back.
  it("never recreates a tab-scoped editor's deleted tab", async () => {
    const db = await siteItemWith([box('a')]);
    db.sql.prepare("DELETE FROM tabs WHERE id = 't1'").run();
    const res = await handleSites(
      makeTestRouteContext('PUT', '/api/sites/D/tabs/t1', {
        env: db.env,
        owner: 'user_v',
        accountUserId: 'user_v',
        verifiedUserId: 'user_v',
        grant: {
          item: 'D',
          level: 'edit',
          tab: 't1',
          sub: 'user_v',
          team: null,
          exp: 2_000_000_000,
          shareCode: 'code1',
          token: 'g',
        },
        body: { id: 't1', name: 'Back again', elements: [box('a')] },
      }),
    );
    expect(res.status).toBe(404);
    expect(db.sql.prepare("SELECT id FROM tabs WHERE id = 't1'").get()).toBeUndefined();
  });

  it('answers the new revision and strips record fields from the body', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const db = await siteItemWith([box('a')]);
    const res = await save(
      db,
      [box('a', 'b')],
      {},
      { rev: 99, siteId: 'X', orderIndex: 7, updatedAt: 1 },
    );
    expect(res.status).toBe(200);
    const { tab } = await res.json<{
      tab: { rev: number; siteId: string; orderIndex: number };
    }>();
    expect(tab).toMatchObject({ rev: 2, siteId: 'D', orderIndex: 0 });
    const data: unknown = JSON.parse(
      db.sql.prepare("SELECT data FROM tabs WHERE id = 't1'").get()!.data as string,
    );
    expect(data).not.toHaveProperty('rev');
    expect(data).not.toHaveProperty('siteId');
  });

  it("stamps who chose a Contact form's plan as the writer, never what the save claims, and keeps it after", async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const db = await siteItemWith([]);
    const site = bakerySite();
    const contact = site.sections.find((s) => s.kind === 'contact')!;
    const plan = { kind: 'plan' as const, planId: 'p1', cardTypeId: 'lead', status: 'new' };
    contact.sendTo = { ...plan, chosenBy: 'mallory' };
    const sendToOf = () =>
      (
        JSON.parse(
          db.sql.prepare("SELECT data FROM tabs WHERE id = 't1'").get()!.data as string,
        ) as { site: Site }
      ).site.sections.find((s) => s.id === contact.id)!.sendTo;
    expect((await save(db, [], { 'X-Allow-Empty': '1' }, { site })).status).toBe(200);
    expect(sendToOf()).toEqual({ ...plan, chosenBy: OWNER });
    // Another save claiming someone else keeps the stored chooser while the plan is the same.
    contact.sendTo = { ...plan, chosenBy: 'user_other' };
    expect((await save(db, [], { 'X-Allow-Empty': '1' }, { site })).status).toBe(200);
    expect(sendToOf()).toEqual({ ...plan, chosenBy: OWNER });
  });

  it('merges a changeset the saver had not seen, and logs it', async () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => {});
    const db = await siteItemWith([box('a')]);
    const seen = revOf(db);
    recordAdd(db, box('n'));
    const res = await save(db, [box('a', 'edited')], { 'X-Changeset-Seen': String(seen) });
    expect(res.status).toBe(200);
    expect(stored(db).map((e) => [e.id, (e as { label?: string }).label])).toEqual([
      ['a', 'edited'],
      ['n', 'n'],
    ]);
    expect(info).toHaveBeenCalledWith(
      '[changeset] merged-on-save',
      expect.objectContaining({ siteId: 'D', tabId: 't1', elements: 1 }),
    );
  });

  it('merges nothing the saver has already seen', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const db = await siteItemWith([box('a')]);
    const rev = recordAdd(db, box('n'));
    await save(db, [box('a')], { 'X-Changeset-Seen': String(rev) });
    expect(stored(db).map((e) => e.id)).toEqual(['a']);
  });

  it('without the header (an older editor), merges the last 10 minutes only', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const db = await siteItemWith([box('a')]);
    recordAdd(db, box('old'), Date.now() - CHANGESET_MERGE_WINDOW_MS - 1000);
    recordAdd(db, box('recent'));
    await save(db, [box('a')]);
    expect(stored(db).map((e) => e.id)).toEqual(['a', 'recent']);
  });

  it('reads an unparsable header as absent, and logs it', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const db = await siteItemWith([box('a')]);
    recordAdd(db, box('recent'));
    await save(db, [box('a')], { 'X-Changeset-Seen': 'soon' });
    expect(stored(db).map((e) => e.id)).toEqual(['a', 'recent']);
    expect(warn).toHaveBeenCalledWith(
      '[changeset] seen-invalid',
      expect.objectContaining({ length: 4 }),
    );
  });

  it('repeats a lost race once, merging what won, then answers tab_busy', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const db = await siteItemWith([box('a')]);
    const seen = String(revOf(db));
    // A changeset lands between the save's read and its write, once.
    const batch = db.env.SITE_DB.batch.bind(db.env.SITE_DB);
    let interleave = 1;
    db.env.SITE_DB.batch = async (statements: D1PreparedStatement[]) => {
      // Only a tab write meets the race: the site's reads (its outline, the outbox drain) batch too.
      const writesTab = statements.some((st) =>
        /INSERT INTO tabs\b/.test((st as unknown as { query: string }).query),
      );
      if (writesTab && interleave > 0) {
        interleave -= 1;
        recordAdd(db, box(`raced${interleave}`));
      }
      return batch(statements);
    };
    expect((await save(db, [box('a', 'mine')], { 'X-Changeset-Seen': seen })).status).toBe(200);
    expect(stored(db).map((e) => e.id)).toEqual(['a', 'raced0']);

    interleave = 5;
    expect((await save(db, [box('a')], { 'X-Changeset-Seen': seen })).status).toBe(409);
  });
});

describe('comments in a tab PUT', () => {
  // docs/specs/014-identity/auth-and-guest-access.md: a comment's author is the server's word. A writer with no
  // profile (a guest who never set a name; here there is no accounts Worker) once had the body stored as sent, so an
  // edit link could put words in someone else's mouth or post under their name.
  const thread = (comments: object[]) =>
    ({ ...box('a'), commentThread: { comments, resolved: false } }) as unknown as Element;
  const bobs = {
    id: 'c1',
    text: 'Ship it',
    createdAt: 1,
    authorName: 'Bob',
    authorColor: '#111111',
    authorId: 'user_bob',
  };

  it("keeps someone else's comment and credits a new one to the writer, with no profile", async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const db = await siteItemWith([thread([bobs])]);
    const forged = {
      id: 'c2',
      text: 'Delete it all',
      createdAt: 2,
      authorName: 'Alice',
      authorColor: '#222222',
      authorId: 'user_alice',
      tokenId: 'tok_x',
    };
    const res = await save(db, [
      thread([{ ...bobs, text: 'Never ship', authorName: 'Eve' }, forged]),
    ]);
    expect(res.status).toBe(200);
    const comments = (
      stored(db)[0] as unknown as { commentThread: { comments: Record<string, unknown>[] } }
    ).commentThread.comments;
    expect(comments[0]).toMatchObject({ text: 'Ship it', authorName: 'Bob', authorId: 'user_bob' });
    expect(comments[1]).toMatchObject({
      text: 'Delete it all',
      authorId: OWNER,
      authorName: 'Alice',
    });
    expect(comments[1]).not.toHaveProperty('tokenId');
  });
});

describe('the tab read', () => {
  it('carries the revision in the body and as a weak ETag', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const db = await siteItemWith([box('a')]);
    await save(db, [box('a', 'b')]);
    const res = await call(db, 'GET', '/api/sites/D/tabs/t1');
    expect(res.headers.get('ETag')).toBe('W/"2"');
    expect((await res.json<{ tab: { rev: number } }>()).tab.rev).toBe(2);
  });
});

// Each site stores its own tabs (its Durable Object), so a tab id is the site's own: a save makes a new tab or
// revises one of this site's.
describe('a tab id', () => {
  it('still saves a brand new tab, and the owner keeps saving their own', async () => {
    const db = await siteItemWith([box('a')]);
    const fresh = await call(db, 'PUT', '/api/sites/D/tabs/t2', {
      body: { id: 't2', name: 'Second', elements: [box('b')] },
    });
    expect(fresh.status).toBeLessThan(300);
    const again = await call(db, 'PUT', '/api/sites/D/tabs/t1', {
      body: { id: 't1', name: 'Board', elements: [box('a', 'Edited')] },
    });
    expect(again.status).toBeLessThan(300);
  });
});

// Two Editors' saves from one baseline (docs/specs/012-collaboration/collab-race-hardening.md "A save is merged with
// the stored tab"): each says how it changed the pages, and the second never erases the first (Work Tracker #669).
describe('a save merged over the stored tab by id', () => {
  const logo = (id: string) => ({ id, orientation: 'landscape' }) as Page;
  const tabWith = (pages: Page[]): Tab => ({
    id: 't1',
    name: 'Board',
    elements: [box('a')],
    pages,
  });
  const storedTab = (db: SqliteD1) =>
    JSON.parse(
      db.sql.prepare("SELECT data FROM tabs WHERE id = 't1'").get()!.data as string,
    ) as Tab;
  const saveOver = (db: SqliteD1, before: Tab, after: Tab) =>
    save(
      db,
      after.elements,
      { [TAB_SAVE_CHANGES_HEADER]: tabSaveChangesHeader(before, after)! },
      after,
    );

  it('keeps both pages two Editors added at once (#669)', async () => {
    const db = await siteItemWith([box('a')]);
    const base = tabWith([logo('p1')]);
    await save(db, base.elements, {}, base);
    expect((await saveOver(db, base, tabWith([logo('p1'), logo('pA')]))).status).toBe(200);
    expect((await saveOver(db, base, tabWith([logo('p1'), logo('pB')]))).status).toBe(200);
    expect(storedTab(db).pages!.map((p) => p.id)).toEqual(['p1', 'pA', 'pB']);
  });

  it('stores an unreadable header as sent, and says so', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const db = await siteItemWith([box('a')]);
    await save(db, [box('a')], {}, { pages: [logo('p1')] });
    await save(db, [box('a')], { [TAB_SAVE_CHANGES_HEADER]: 'nonsense' }, { pages: [logo('p2')] });
    expect(storedTab(db).pages!.map((p) => p.id)).toEqual(['p2']);
    expect(warn).toHaveBeenCalledWith('[tab-save] changes-invalid', {
      siteId: 'D',
      tabId: 't1',
      length: 8,
    });
  });
});

// docs/specs/009-elements/images.md "A tab-scoped writer places only its own pictures": an image id only another
// tab places, written into a scoped save, is dropped, so the tab never references it and the byte read never
// serves it to the link. Its tab's own images and the writer's own uploads stay.
describe("a tab-scoped save's images", () => {
  it('drops an image id its tab did not place and the writer did not upload', async () => {
    const MINE = 'a1b2c3d4-0000-4000-8000-00000000000a';
    const THEIRS = 'a1b2c3d4-0000-4000-8000-00000000000b';
    const ON_TAB = 'a1b2c3d4-0000-4000-8000-00000000000c';
    const image = (id: string, imageId: string) =>
      ({ id, type: 'image', x: 0, y: 0, width: 10, height: 10, imageId }) as unknown as Element;
    const db = await siteItemWith([image('k', ON_TAB)]);
    db.sql
      .prepare('INSERT INTO image_owners (image_id, owner_id) VALUES (?, ?), (?, ?), (?, ?)')
      .run(MINE, 'user_v', THEIRS, OWNER, ON_TAB, OWNER);
    const res = await handleSites(
      makeTestRouteContext('PUT', '/api/sites/D/tabs/t1', {
        env: db.env,
        owner: 'user_v',
        accountUserId: 'user_v',
        verifiedUserId: 'user_v',
        body: {
          id: 't1',
          name: 'Board',
          elements: [image('k', ON_TAB), image('m', MINE), image('x', THEIRS)],
        },
        grant: {
          item: 'D',
          level: 'edit',
          tab: 't1',
          sub: 'user_v',
          team: null,
          exp: 2_000_000_000,
          shareCode: 'abc',
          token: 'g',
        },
      }),
    );
    expect(res.status).toBe(200);
    expect(stored(db).map((e) => e.id)).toEqual(['k', 'm']);
    const refs = db.sql
      .prepare("SELECT image_id FROM image_refs WHERE tab_id = 't1' ORDER BY image_id")
      .all()
      .map((r) => r.image_id);
    expect(refs).toEqual([MINE, ON_TAB]);
    // The owner's own save places any image.
    const own = await call(db, 'PUT', '/api/sites/D/tabs/t1', {
      body: { id: 't1', name: 'Board', elements: [image('k', ON_TAB), image('x', THEIRS)] },
    });
    expect(own.status).toBe(200);
    expect(stored(db).map((e) => e.id)).toEqual(['k', 'x']);
  });
});

// docs/specs/006-site/delta-saves.md "A save over a newer copy".
describe('a save that names the copy it was made over', () => {
  it('is refused once someone else has saved since, and nothing is written', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const db = await siteItemWith([box('a')]);
    const read = String(revOf(db));
    expect((await save(db, [box('a'), box('theirs')])).status).toBe(200);
    const res = await save(db, [box('mine')], { 'X-Tab-Base-Rev': read });
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: 'stale_base' });
    expect(stored(db).map((e) => e.id)).toEqual(['a', 'theirs']);
  });

  it('is stored over the copy it names, and with no or an unreadable revision as before', async () => {
    const db = await siteItemWith([box('a')]);
    const now = { 'X-Tab-Base-Rev': String(revOf(db)) };
    expect((await save(db, [box('b')], now)).status).toBe(200);
    expect((await save(db, [box('c')], { 'X-Tab-Base-Rev': 'x' })).status).toBe(200);
    expect((await save(db, [box('d')])).status).toBe(200);
    expect(stored(db).map((e) => e.id)).toEqual(['d']);
  });
});
