import type { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, expect, vi, type Mock } from 'vitest';
import type {
  Bound,
  ItemNoun,
  SqliteD1,
  StoreBinding,
  TestEnv,
  TestRouteOptions,
  TestTab,
} from './bindings';

// What the image route's suites run over: a product's handler, its item store and the real media service in this
// process (each product's test-media-service.ts). The index's grant on an item and its lookup of items are stood in
// for by the product's own mocks.

/** The media service as a test holds it: its database, its bucket and the calls the api made to it. */
export type TestMedia = {
  sql: DatabaseSync;
  env: { IMAGE_MAX_BYTES_PER_OWNER?: string };
  objects: Map<string, { bytes: Uint8Array; contentType?: string }>;
  calls: string[];
};

export type ImageBindings = ItemNoun &
  StoreBinding & {
    /** The product, as its packages and origin name it. */
    app: string;
    /** Another product whose images the gallery lists beside this one's. */
    otherApp: string;
    /** The item room's binding. */
    room: string;
    handleImages: Bound<[ctx: unknown], Promise<Response>>;
    makeTestRouteContext: Bound<[method: string, path: string, opts?: TestRouteOptions], object>;
    mediaServiceFor: Bound<[env: TestEnv], TestMedia>;
    mediaGuestOwner: Bound<[app: string, guestId: string], Promise<string>>;
    /** Puts an item in the store as its create writes it. */
    startItem: Bound<[sql: DatabaseSync, id: string, ownerId: string], unknown>;
    upsertTab: Bound<[env: TestEnv, itemId: string, tab: TestTab, order: number], Promise<unknown>>;
    /** The product's mocks: the index's grant on an item, and the index client its usage read asks. */
    resolveItemGrant: Mock;
    indexFor: Mock;
    /** Forgets what the api remembers between requests (whose an image is, what an item may serve). */
    clearCaches: () => void;
  };

export type ImageCallOptions = {
  owner?: string | null;
  accountUserId?: string | null;
  workbench?: unknown;
  token?: { id: string };
  env?: TestEnv;
};

export const PNG = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 1, 2, 3, 4,
]);
export const OTHER_PNG = new Uint8Array([...PNG, 9]);

/** The index's grant to view the item `d1`, whole. */
export const VIEW = { item: 'd1', level: 'view', tab: null };

/** A tab holding one image element per id. */
export const tabWith = (id: string, ...imageIds: string[]): TestTab => ({
  id,
  name: id,
  elements: imageIds.map((imageId, i) => ({ id: `e${i}`, type: 'image', imageId })),
});

/** A product's image route over a fresh store and media service for each test. Called at the top of a test file or in a
 *  describe, since it sets both up before each test. */
export function imageRoutes(f: ImageBindings) {
  let db: SqliteD1;
  let media: TestMedia;

  beforeEach(() => {
    db = f.sqliteD1();
    media = f.mediaServiceFor(db.env);
    f.resolveItemGrant.mockReset();
    f.indexFor.mockReset();
    f.clearCaches();
  });
  afterEach(() => vi.unstubAllGlobals());

  const call = (
    method: string,
    path: string,
    opts: ImageCallOptions = {},
    request?: RequestInit,
  ) => {
    const ctx = f.makeTestRouteContext(method, path, {
      owner: opts.owner === undefined ? 'user_ada' : opts.owner,
      env: opts.env ?? db.env,
      ...(opts.accountUserId !== undefined ? { accountUserId: opts.accountUserId } : {}),
      ...(opts.workbench ? { workbench: opts.workbench } : {}),
      ...(opts.token ? { token: opts.token } : {}),
    });
    if (!request) return f.handleImages(ctx);
    return f.handleImages({
      ...ctx,
      request: new Request(`https://api.test${path}`, { method, ...request }),
    });
  };

  const upload = (
    bytes: Uint8Array,
    opts: ImageCallOptions = {},
    headers: Record<string, string> = {},
  ) =>
    call('POST', '/api/images', opts, {
      headers: {
        'Content-Type': 'image/png',
        'Content-Length': String(bytes.byteLength),
        'X-Image-Width': '4',
        'X-Image-Height': '3',
        ...headers,
      },
      body: bytes,
    });

  async function uploaded(bytes = PNG, opts: ImageCallOptions = {}): Promise<string> {
    const res = await upload(bytes, opts);
    expect(res.status).toBe(200);
    return (await res.json<{ image: { id: string } }>()).image.id;
  }

  /** Images in the media service, owned by `owner` as the service names owners (an account's id), with bytes to serve. */
  function mediaImages(owner: string, ids: string[], app = `${f.app}.app`) {
    const stmt = media.sql.prepare(
      `INSERT INTO images (id, owner, app, content_type, byte_size, width, height, sha256, created_at)
       VALUES (?, ?, ?, 'image/png', 4, 1, 1, ?, 1)`,
    );
    for (const id of ids) {
      stmt.run(id, owner, app, `sha-${id}`);
      media.objects.set(id, { bytes: new Uint8Array([1, 2, 3, 4]), contentType: 'image/png' });
    }
  }

  /** What places each image, as the products reported it: an app's item, or the Library's. */
  function references(...refs: [app: string, item: string, image: string][]) {
    const stmt = media.sql.prepare('INSERT INTO refs (app, document, image_id) VALUES (?, ?, ?)');
    for (const ref of refs) stmt.run(...ref);
  }

  /** The index's answer for each item it has; it leaves out the ones it has not. */
  type Listed = { title: string; app: string; ownerId?: string; trashedAt?: number };
  const index = (items: Record<string, Listed>) =>
    f.indexFor.mockReturnValue({
      // One lookup for every item.
      lookupItems: async (ids: string[]) => ({
        items: ids.flatMap((id) =>
          items[id] ? [{ id, ownerId: 'user_ada', trashedAt: null, ...items[id] }] : [],
        ),
      }),
    });

  /** An item of `owner`'s holding one tab that places `images`. */
  async function placedIn(itemId: string, owner: string, tabId: string, ...images: string[]) {
    f.startItem(db.sql, itemId, owner);
    await f.upsertTab(db.env, itemId, tabWith(tabId, ...images), 0);
  }

  return {
    db: () => db,
    media: () => media,
    call,
    upload,
    uploaded,
    mediaImages,
    references,
    index,
    placedIn,
  };
}

export type ImageRoutes = ReturnType<typeof imageRoutes>;
