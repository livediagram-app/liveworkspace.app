import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { pictureSrc, type ConnectedReader } from '@liveworkspace/connected-content';
import { bakerySite } from '@livesites/site-build/testing';
import type { Site } from '@livesites/design/site';
import { mediaClient } from './media';
import { mediaPictures } from './publish/pictures';
import { publishSite, type PublishContext } from './publish/publish-service';
import { fontsFetch, memoryBucket, pngHeader, testRegistry } from './publish/testing';
import { handleConnected } from './routes/connected';
import { makeTestRouteContext } from './routes/test-route-context';
import { drawSitePicture } from './site-picture';
import { mediaServiceFor } from './test-media-service';
import { sqliteD1 } from './test-sqlite-d1';

// A site that connects to an article moved into a team (liveworkspace/docs/specs/006-media/media.md "Pictures follow
// their file", Work Tracker 2140): the article holds its team's copy where it still names the original, so every read of
// its pictures names the article. Against the real media service, with the author's original deleted.

vi.mock('@liveworkspace/api-kit/preview-fonts', () => ({ previewFonts: async () => [] }));
const reading = vi.hoisted(() => ({ reader: null as unknown }));
vi.mock('./connected/reader-env', () => ({
  readerFor: () => reading.reader,
  connectedFixturesOn: () => false,
}));

const ARTICLE = 'art_moved';
const PNG = pngHeader(1600, 1068);

let env: ReturnType<typeof sqliteD1>['env'];
let original: string;

beforeEach(async () => {
  vi.spyOn(console, 'info').mockImplementation(() => undefined);
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  const db = sqliteD1();
  env = db.env;
  db.sql.exec(
    `INSERT INTO test_sites (id, owner_id, name, shareable, saved_at, created_at) VALUES ('d1', 'user_o', 'Shop', 0, 1, 1)`,
  );
  const media = mediaServiceFor(env);
  const client = mediaClient(env)!;
  const upload = async (owner: string) => {
    const sent = await client.upload({
      owner,
      bytes: PNG.slice().buffer,
      contentType: 'image/png',
      byteSize: PNG.byteLength,
      width: 1600,
      height: 1068,
    });
    if (!sent.ok) throw new Error(`upload ${sent.status}`);
    return sent.value.image.id;
  };
  original = await upload('user_author');
  const copy = await upload('team:t1');
  media.sql
    .prepare('INSERT INTO moved_refs (document, image_id, held_id) VALUES (?, ?, ?)')
    .run(ARTICLE, original, copy);
  await client.remove('user_author', original);
  // The reader, as far as a picture goes: the article's cover, at the address the real reader gives it.
  reading.reader = {
    read: async () => ({
      kind: 'articles',
      version: 'v1',
      articles: [
        {
          id: ARTICLE,
          slug: 'a',
          title: 'Moved',
          excerpt: '',
          html: '',
          minutes: 1,
          words: 1,
          publishedAt: 1_800_000_000_000,
          updatedAt: 1_800_000_000_000,
          cover: { src: pictureSrc(original, ARTICLE), alt: 'Cover' },
        },
      ],
    }),
    pictureIds: async (item: string) => (item === ARTICLE ? [original] : []),
  } as unknown as ConnectedReader;
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const siteWithJournal = (): Site => {
  const site = bakerySite();
  return {
    ...site,
    pages: [...site.pages, { id: 'news', route: '/news', title: 'News' }],
    sections: [
      ...site.sections,
      {
        id: 'sn',
        pageId: 'news',
        kind: 'articles',
        root: { id: 'rn', type: 'section', props: {}, children: [] },
        source: {
          kind: 'articles',
          app: 'livedocuments',
          itemId: ARTICLE,
          name: 'Journal',
          show: 'grid',
          count: 0,
          postPageId: 'journal',
        },
      },
    ],
  } as Site;
};

const ADA = { name: 'harbour-and-hearth', by: 'user_o', byName: 'Ada' };

/** A publish of `site` as its owner, reading pictures from the media service as the publish route does. */
function publishing(site: Site) {
  const published = sqliteD1();
  published.sql.exec(
    `INSERT INTO site (id, saved_at, created_at, name, owner_id) VALUES ('d1', 1, 1, 'Bakery', 'user_o')`,
  );
  published.sql
    .prepare('INSERT INTO tabs (id, name, data, updated_at) VALUES (?, ?, ?, 1)')
    .run('t1', 'Site', JSON.stringify({ id: 't1', name: 'Site', elements: [], site }));
  published.sql.exec(
    "INSERT INTO site_tabs (site_id, tab_id, order_index, added_at) VALUES ('d1', 't1', 0, 1)",
  );
  const { bucket, objects } = memoryBucket();
  const now = () => 1_800_000_000_000;
  const fromMedia = mediaPictures(mediaClient(env), 'd1');
  const pc: PublishContext = {
    db: published.env.SITE_DB,
    bucket,
    registry: testRegistry(now).api,
    siteId: 'd1',
    sitesDomain: 'livesites.app',
    appOrigin: 'https://www.livesites.app',
    owner: 'user_o',
    pro: null,
    now,
    fetch: fontsFetch().fetch,
    pictures: {
      // The template's own pictures are beside the point; the article's come from the media service.
      media: async (...asked) =>
        asked[0].startsWith('img-') ? { owner: 'user_o', bytes: PNG } : fromMedia(...asked),
      owners: new Set(['user_o']),
      placed: new Set<string>(),
    },
    connected: reading.reader as ConnectedReader,
    ownOrigins: ['https://www.livesites.app'],
  };
  return { pc, objects };
}

describe('a connected article moved into a team, its original deleted', () => {
  it('shows its picture in the editor', async () => {
    const res = await handleConnected(
      makeTestRouteContext('GET', `/api/connected/picture?item=${ARTICLE}&image=${original}`, {
        env,
        owner: 'user_o',
      }),
    );
    expect(res.status).toBe(200);
  });

  it('draws it in the site’s picture (render.svg, read_site)', async () => {
    const drawn = await drawSitePicture(
      env,
      'd1',
      siteWithJournal(),
      { pageId: 'news' },
      { limits: {}, reader: reading.reader as ConnectedReader },
    );
    expect(drawn?.notDrawn).toEqual([]);
    expect(drawn?.svg).toContain('data:image/png;base64,');
  });

  it('publishes with it', async () => {
    const { pc, objects } = publishing(siteWithJournal());
    await expect(publishSite(pc, ADA, () => undefined)).resolves.toBeDefined();
    expect([...objects.keys()].filter((k) => k.startsWith('sites/d1/media/'))).toHaveLength(1);
  });

  // Naming an item is the connected read's to do: an address the site types itself is read for the site, so it can't
  // borrow what an item holds.
  it('is not to be had by typing its address into a site that does not connect to it', async () => {
    const site = bakerySite();
    const typed = JSON.parse(
      JSON.stringify(site).replaceAll('/api/images/img-hero', pictureSrc(original, ARTICLE)),
    ) as Site;
    expect(JSON.stringify(typed)).toContain(original);
    const asked = vi.spyOn(globalThis, 'fetch');

    const drawn = await drawSitePicture(
      env,
      'd1',
      typed,
      { pageId: typed.pages[0]!.id },
      { limits: {}, reader: reading.reader as ConnectedReader },
    );
    expect(drawn?.svg).not.toContain('data:image/png;base64,');

    const { pc } = publishing(typed);
    // Even one the site places by id is read for the site: the typed `?d=` chooses nothing.
    pc.pictures = { ...pc.pictures, placed: new Set([original]) };
    await expect(publishSite(pc, ADA, () => undefined)).rejects.toMatchObject({
      error: 'checks_failed',
    });
    expect(asked.mock.calls.map((c) => new Request(c[0], c[1]).url).join()).not.toContain(ARTICLE);
  });

  it('is refused to the editor for an item that does not place it', async () => {
    const res = await handleConnected(
      makeTestRouteContext('GET', `/api/connected/picture?item=art_other&image=${original}`, {
        env,
        owner: 'user_o',
      }),
    );
    expect(res.status).toBe(404);
  });
});
