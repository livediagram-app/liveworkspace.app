import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { articleMarkdownWithPictures, articlesOf, type Tab } from '@livedocuments/document';
import { clearMediaOwnersForTests } from '../media';
import { mediaServiceFor } from '../test-media-service';
import { sqliteD1, type SqliteD1 } from '../test-sqlite-d1';
import type { Env } from '../types';
import { handleDocuments } from './documents';
import { handleImages } from './images';
import { makeTestRouteContext } from './test-route-context';

// Pictures in an article's Markdown (docs/specs/024-agents/pages-for-agents.md "Pictures in an article's Markdown"): a
// gallery id the caller holds is placed by write_article's route, read back as `![alt](<id>)` and kept when written
// back; one they do not hold is refused, and nothing is written.

const PNG = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 1, 2, 3, 4,
]);
const UNKNOWN = '0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d';
const OWNER = 'user_o';

const roomBinding = {
  idFromName: (name: string) => name,
  get: () => ({
    fetch: async (url: string) =>
      String(url).includes('/holds?')
        ? Response.json({ holds: [] })
        : new Response(null, { status: 204 }),
  }),
};

let db: SqliteD1;
beforeEach(async () => {
  db = sqliteD1({ DOCUMENT_ROOM: roomBinding } as unknown as Partial<Env>);
  mediaServiceFor(db.env);
  clearMediaOwnersForTests();
  vi.spyOn(console, 'info').mockImplementation(() => {});
  await handleDocuments(
    makeTestRouteContext('POST', '/api/documents', {
      env: db.env,
      owner: OWNER,
      accountUserId: OWNER,
      verifiedUserId: OWNER,
      body: { id: 'D', name: 'Emails', tabs: [{ id: 't1', name: 'Welcome', elements: [] }] },
    }),
  );
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function uploaded(owner: string, n = 0): Promise<string> {
  const bytes = new Uint8Array([...PNG, n]);
  const ctx = makeTestRouteContext('POST', '/api/images', {
    owner,
    accountUserId: owner,
    env: db.env as Env,
  });
  const res = await handleImages({
    ...ctx,
    request: new Request('https://api.test/api/images', {
      method: 'POST',
      headers: {
        'Content-Type': 'image/png',
        'Content-Length': String(bytes.byteLength),
        'X-Image-Width': '4',
        'X-Image-Height': '3',
      },
      body: bytes,
    }),
  });
  expect(res.status).toBe(200);
  return (await res.json<{ image: { id: string } }>()).image.id;
}

const writeArticle = (markdown: string, mode?: 'append') =>
  handleDocuments(
    makeTestRouteContext('POST', '/api/documents/D/tabs/t1/pages', {
      env: db.env,
      owner: OWNER,
      accountUserId: null,
      verifiedUserId: OWNER,
      token: { id: 'tok_1' },
      body: { article: { markdown, ...(mode ? { mode } : {}) } },
    }),
  );

const storedTab = (): Tab =>
  JSON.parse(
    (db.sql.prepare("SELECT data FROM tabs WHERE id = 't1'").get() as { data: string }).data,
  ) as Tab;
const markdownOf = (tab: Tab) => {
  const [flow] = Object.values(articlesOf(tab));
  return articleMarkdownWithPictures(tab, flow!);
};
const imagesOn = (tab: Tab) => tab.elements.filter((e) => e.type === 'image').length;
const errorOf = async (res: Response) => res.json<{ error: string; message: string }>();

describe('a picture in write_article', () => {
  it('places a gallery picture, reads it back as written, and keeps it through a write', async () => {
    const id = await uploaded(OWNER);
    const res = await writeArticle(
      `# Welcome Email\n\n## What It Looks Like\n\n![The welcome email](${id})`,
    );
    expect(res.status).toBe(200);
    const first = storedTab();
    expect(imagesOn(first)).toBe(1);
    const md = markdownOf(first);
    expect(md).toContain(`![The welcome email](${id})`);

    expect((await writeArticle(md)).status).toBe(200);
    expect(markdownOf(storedTab())).toBe(md);
    expect(imagesOn(storedTab())).toBe(1);
  });

  it('refuses an id no gallery holds, or another person’s, naming it, and writes nothing', async () => {
    const before = storedTab();
    const refused = await writeArticle(`![x](${UNKNOWN})`);
    expect(refused.status).toBe(400);
    const body = await errorOf(refused);
    expect(body.error).toBe('picture_not_in_gallery');
    expect(body.message).toContain(UNKNOWN);
    expect(body.message).toContain('list_images');
    const theirs = await uploaded('user_x', 1);
    expect((await errorOf(await writeArticle(`![x](${theirs})`))).error).toBe(
      'picture_not_in_gallery',
    );
    expect(storedTab()).toEqual(before);
  });

  it('says images are unavailable on a server with no image store', async () => {
    (db.env as Env).MEDIA_KEY = undefined;
    const res = await writeArticle(`![x](${UNKNOWN})`);
    expect(res.status).toBe(503);
    expect((await errorOf(res)).error).toBe('images_unavailable');
  });

  it('leaves an address the api does not fetch as the words it was written as', async () => {
    expect((await writeArticle('![x](https://example.com/x.png)')).status).toBe(200);
    expect(imagesOn(storedTab())).toBe(0);
  });
});
