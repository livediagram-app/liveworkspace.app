import { afterEach, describe, expect, it, vi } from 'vitest';
import type { FormDefinition } from '@liveplanner/forms';
import type { Element } from '@liveplanner/project';
import { sqliteD1, type SqliteD1 } from '../test-sqlite-d1';
import { namesForeignPicture, shownToTab } from '../plan-room/plan-room-doors';
import { nodeItemSql } from '@liveworkspace/index-app/testing';
import { clearMediaOwnersForTests, rememberMediaOwner } from '../media';
import { makeTestRouteContext } from './test-route-context';
import { handleProjects } from './projects';

// docs/specs/030-forms/forms.md "A tab-scoped Editor's pictures": the plan serves a scoped link every picture its
// tab's data names, so a scoped Editor's save may not name a picture only another tab places. No media service here,
// so nothing is the writer's own upload: every granted picture its tab does not show is foreign.

const OWNER = 'user_owner';
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  clearMediaOwnersForTests();
});

const form = (extra: Partial<FormDefinition> = {}): FormDefinition => ({
  v: 1,
  heading: 'Ask',
  sections: [{ id: 's-1', title: '', questions: [{ id: 'q-1', type: 'short', prompt: 'Name' }] }],
  ...extra,
});
const picture = (imageId: string) => ({
  id: 'q-pic',
  type: 'content' as const,
  prompt: '',
  block: 'image' as const,
  imageId,
});
const imageEl = (imageId: string | null): Element => ({
  id: 'img',
  type: 'image',
  x: 0,
  y: 0,
  width: 10,
  height: 10,
  imageId,
});

type Teams = { id: string; name: string; role: 'admin'; own: true }[];

function as(
  db: SqliteD1,
  who: 'owner' | 'link',
  method: string,
  path: string,
  body?: unknown,
  teams?: Teams,
) {
  return handleProjects(
    makeTestRouteContext(method, path, {
      env: db.env,
      owner: who === 'owner' ? OWNER : 'v',
      verifiedUserId: who === 'owner' ? OWNER : 'v',
      accountUserId: who === 'owner' ? OWNER : 'v',
      token: null,
      ...(teams ? { teams } : {}),
      ...(who === 'link' ? { headers: { 'X-Share-Code': 'TAB1' } } : {}),
      ...(body === undefined ? {} : { body }),
    }),
  );
}

// Plan D: Form tab t1 (the link's) showing `img_mine`, Form tab t2 showing `img_other`, every picture granted.
async function plan(env: object = {}): Promise<SqliteD1> {
  const db = sqliteD1(env);
  const res = await as(db, 'owner', 'POST', '/api/projects', {
    id: 'D',
    name: 'Plan',
    tabs: [
      {
        id: 't1',
        name: 'Mine',
        kind: 'form',
        elements: [],
        form: form({ cover: { imageId: 'img_mine' } }),
      },
      {
        id: 't2',
        name: 'Other',
        kind: 'form',
        elements: [],
        form: form({ cover: { imageId: 'img_other' } }),
      },
    ],
  });
  expect(res.status).toBe(201);
  db.sql.exec(`
    INSERT INTO card_image_grants (plan_id, image_id, created_at) VALUES ('D', 'img_mine', 1);
    INSERT INTO card_image_grants (plan_id, image_id, created_at) VALUES ('D', 'img_other', 1);
    INSERT INTO test_share_links (code, project_id, role, tab_id, created_at) VALUES ('TAB1', 'D', 'edit', 't1', 1);
  `);
  return db;
}

const storedTab = (db: SqliteD1, id = 't1') =>
  JSON.parse(db.sql.prepare('SELECT data FROM tabs WHERE id = ?').get(id)!.data as string) as {
    form: FormDefinition;
    elements: Element[];
  };
const served = (db: SqliteD1, id: string) =>
  shownToTab(db.env, nodeItemSql(db.sql), 'D', [id], 't1').then((ids) => ids.length > 0);

describe("a tab-scoped Editor's save and another tab's pictures", () => {
  it("takes another tab's picture out of the cover, a picture block and an image element", async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const db = await plan();
    const sent = {
      id: 't1',
      name: 'Mine',
      kind: 'form',
      elements: [imageEl('img_other')],
      form: form({
        cover: { imageId: 'img_other', focus: 30 },
        sections: [{ id: 's-1', title: '', questions: [picture('img_other')] }],
      }),
    };
    const res = await as(db, 'link', 'PUT', '/api/projects/D/tabs/t1', sent);
    expect(res.status).toBe(200);
    const tab = storedTab(db);
    expect(tab.form.cover?.imageId).toBeUndefined();
    expect(tab.form.cover?.focus).toBe(30);
    expect(tab.form.sections[0]!.questions[0]).not.toHaveProperty('imageId');
    expect((tab.elements[0] as { imageId: unknown }).imageId).toBeNull();
    expect(await served(db, 'img_other')).toBe(false);
  });

  it('keeps a picture its tab already shows, and an id the plan holds no grant for', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const db = await plan();
    const sent = {
      id: 't1',
      name: 'Mine',
      kind: 'form',
      elements: [],
      form: form({
        cover: { imageId: 'img_mine' },
        sections: [{ id: 's-1', title: '', questions: [picture('img_nobody')] }],
      }),
    };
    expect((await as(db, 'link', 'PUT', '/api/projects/D/tabs/t1', sent)).status).toBe(200);
    const tab = storedTab(db);
    expect(tab.form.cover?.imageId).toBe('img_mine');
    expect(tab.form.sections[0]!.questions[0]).toMatchObject({ imageId: 'img_nobody' });
  });

  it('holds on every kind of tab: an image element on a canvas tab is served the same way', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const db = await plan();
    const add = await as(db, 'owner', 'PUT', '/api/projects/D/tabs/t3', {
      id: 't3',
      name: 'Wall',
      elements: [],
    });
    expect(add.status).toBe(200);
    db.sql.exec(
      `INSERT INTO test_share_links (code, project_id, role, tab_id, created_at) VALUES ('TAB3', 'D', 'edit', 't3', 1)`,
    );
    const res = await handleProjects(
      makeTestRouteContext('PUT', '/api/projects/D/tabs/t3', {
        env: db.env,
        owner: 'v',
        verifiedUserId: 'v',
        accountUserId: 'v',
        token: null,
        headers: { 'X-Share-Code': 'TAB3' },
        body: { id: 't3', name: 'Wall', elements: [imageEl('img_other')] },
      }),
    );
    expect(res.status).toBe(200);
    expect((storedTab(db, 't3').elements[0] as { imageId: unknown }).imageId).toBeNull();
    expect(
      await shownToTab(db.env, nodeItemSql(db.sql), 'D', ['img_other'], 't3').then((x) => x.length),
    ).toBe(0);
  });

  it("leaves a whole-plan Editor's save as sent", async () => {
    const db = await plan();
    const sent = {
      id: 't1',
      name: 'Mine',
      kind: 'form',
      elements: [],
      form: form({ cover: { imageId: 'img_other' } }),
    };
    expect((await as(db, 'owner', 'PUT', '/api/projects/D/tabs/t1', sent)).status).toBe(200);
    expect(storedTab(db).form.cover?.imageId).toBe('img_other');
  });
});

describe("a tab-scoped Editor's revert and form write and another tab's pictures", () => {
  it("refuses a revert that would bring back another tab's picture", async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const db = await plan();
    const tab = storedTab(db);
    // The owner shows t2's picture on t1, then takes it off by a changeset; the link may not revert that.
    const put = await as(db, 'owner', 'PUT', '/api/projects/D/tabs/t1', {
      id: 't1',
      name: 'Mine',
      kind: 'form',
      elements: [imageEl('img_other')],
      form: tab.form,
    });
    expect(put.status).toBe(200);
    const rm = await as(db, 'owner', 'POST', '/api/projects/D/tabs/t1/changesets', {
      operations: [{ op: 'rm', target: 'img' }],
    });
    expect(rm.status).toBe(200);
    const id = (await rm.json<{ changeset: { id: string } }>()).changeset.id;
    const revert = await as(db, 'link', 'POST', `/api/projects/D/changesets/${id}/revert`, {});
    expect(await revert.json()).toMatchObject({ error: 'foreign_image' });
    expect(revert.status).toBe(403);
    expect(storedTab(db).elements).toEqual([]);
    // The owner may.
    expect(
      (await as(db, 'owner', 'POST', `/api/projects/D/changesets/${id}/revert`, {})).status,
    ).toBe(200);
  });

  // The writer's own space (liveworkspace/docs/specs/006-media/media.md "A person's own space") is what their token says.
  it("lets a revert bring back what is in the writer's own space, and nothing of one not theirs", async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const db = await plan({ MEDIA_URL: 'https://media.test/api/media', MEDIA_KEY: 'k' });
    vi.stubGlobal('fetch', async () => Response.json({ error: 'not_found' }, { status: 404 }));
    rememberMediaOwner('img_other', 'team:space_v');
    const put = { id: 't1', name: 'Mine', kind: 'form', elements: [imageEl('img_other')] };
    const shows = { ...put, form: storedTab(db).form };
    expect((await as(db, 'owner', 'PUT', '/api/projects/D/tabs/t1', shows)).status).toBe(200);
    const rm = await as(db, 'owner', 'POST', '/api/projects/D/tabs/t1/changesets', {
      operations: [{ op: 'rm', target: 'img' }],
    });
    const id = (await rm.json<{ changeset: { id: string } }>()).changeset.id;
    const revert = (space: string) =>
      as(db, 'link', 'POST', `/api/projects/D/changesets/${id}/revert`, {}, [
        { id: space, name: 'V', role: 'admin', own: true },
      ]);
    expect((await revert('space_other')).status).toBe(403);
    expect(storedTab(db).elements).toEqual([]);
    expect((await revert('space_v')).status).toBe(200);
    expect(storedTab(db).elements).toMatchObject([{ imageId: 'img_other' }]);
  });

  it("refuses an agent form write whose cover is another tab's picture", async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const db = await plan();
    const write = (who: 'owner' | 'link', imageId: string) =>
      as(db, who, 'POST', '/api/projects/D/tabs/t1/form', { form: form({ cover: { imageId } }) });
    const refused = await write('link', 'img_other');
    expect(refused.status).toBe(403);
    expect(await refused.json()).toMatchObject({ error: 'foreign_image' });
    expect(storedTab(db).form.cover?.imageId).toBe('img_mine');
    expect((await write('link', 'img_mine')).status).toBe(200);
    expect((await write('owner', 'img_other')).status).toBe(200);
  });
});

describe("the room's check of a scoped op's pictures", () => {
  const names = (db: SqliteD1, ids: string[]) =>
    namesForeignPicture(db.env, nodeItemSql(db.sql), 'D', 't1', ids);

  it('names a granted picture another tab places that the scoped tab does not show', async () => {
    const db = await plan();
    expect(await names(db, ['img_other'])).toBe(true);
    expect(await names(db, ['img_mine', 'img_other'])).toBe(true);
    // Its own tab's picture, an id the plan holds no grant for, and a granted picture nothing places (the sender's
    // fresh upload) relay.
    db.sql.exec(
      `INSERT INTO card_image_grants (plan_id, image_id, created_at) VALUES ('D', 'img_new', 2)`,
    );
    expect(await names(db, ['img_mine', 'img_nobody', 'img_new'])).toBe(false);
    expect(await names(db, [])).toBe(false);
  });
});
