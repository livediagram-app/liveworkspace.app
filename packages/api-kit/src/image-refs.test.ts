import { createRequire } from 'node:module';
import type { DatabaseSync as Db } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import {
  IMAGE_REF_ID_MAX_LENGTH,
  foreignImageIds,
  foreignImageRefusal,
  imageIdsNamedByOp,
  namesForeignImage,
  imageRefIds,
  imageRefIdsFromData,
  imageRefIdsFromText,
  isGalleryImageId,
  withoutImageIds,
} from './image-refs';

const image = (imageId: unknown) => ({ id: 'e', type: 'image', x: 0, y: 0, imageId });

describe('isGalleryImageId', () => {
  it('accepts a gallery uuid', () => {
    expect(isGalleryImageId('9b2f7f1e-3c1a-4c55-9d2e-2b8f0e6a1c3d')).toBe(true);
  });

  it('rejects null, empty, non-strings and data URIs', () => {
    expect(isGalleryImageId(null)).toBe(false);
    expect(isGalleryImageId('')).toBe(false);
    expect(isGalleryImageId(42)).toBe(false);
    expect(isGalleryImageId('data:image/png;base64,AAAA')).toBe(false);
  });

  it('bounds the length', () => {
    expect(isGalleryImageId('a'.repeat(IMAGE_REF_ID_MAX_LENGTH))).toBe(true);
    expect(isGalleryImageId('a'.repeat(IMAGE_REF_ID_MAX_LENGTH + 1))).toBe(false);
  });
});

describe('imageRefIds', () => {
  it('leaves out a linked file, whose bytes are never the document’s to hold', () => {
    const linked = {
      ...image(null),
      linkedFile: { id: 'file_1', name: 'Roof.jpg', group: 'image' },
    };
    expect(imageRefIds([linked, image('a')])).toEqual(['a']);
  });

  it('returns the distinct gallery ids of image elements in document order', () => {
    expect(imageRefIds([image('b'), image('a'), image('b')])).toEqual(['b', 'a']);
  });

  it('skips placeholders, data URIs and elements that place no picture', () => {
    const elements = [
      image(null),
      image('data:image/png;base64,AAAA'),
      { id: 's', type: 'sticky', imageId: 'x' },
      image('kept'),
    ];
    expect(imageRefIds(elements)).toEqual(['kept']);
  });

  it("counts a shape's photo (a quote's portrait) as an image's", () => {
    const quote = { id: 'q', type: 'shape', shape: 'quote', imageId: 'photo' };
    expect(imageRefIds([quote, image('a')])).toEqual(['photo', 'a']);
    expect(imageRefIds([{ ...quote, imageId: 'data:image/png;base64,AA' }])).toEqual([]);
  });

  it('counts a page background picture after the elements, once', () => {
    const page = (fill: unknown) => ({ id: 'p', orientation: 'portrait', background: { fill } });
    const pages = [
      page({ kind: 'image', imageId: 'bg' }),
      page({ kind: 'image', imageId: 'a' }),
      page({ kind: 'image', imageId: 'data:image/png;base64,AA' }),
      page({ kind: 'solid', color: '#fff', imageId: 'no' }),
      { id: 'q' },
      // A background with a pattern alone (no fill), and one whose fill is not an object.
      { id: 'r', background: { pattern: 'dots' } },
      page(null),
      null,
    ];
    expect(imageRefIds([image('a')], pages)).toEqual(['a', 'bg']);
    expect(imageRefIdsFromData(JSON.stringify({ elements: [], pages }))).toEqual(['bg', 'a']);
  });

  it("counts a tab's cover picture last, once, and nothing of a cover with none", () => {
    expect(imageRefIds([image('a')], [], { imageId: 'cov', focus: 20 })).toEqual(['a', 'cov']);
    expect(imageRefIds([image('cov')], undefined, { imageId: 'cov' })).toEqual(['cov']);
    expect(imageRefIds([], [], { imageId: 'data:image/png;base64,AA' })).toEqual([]);
    expect(imageRefIds([], [], { fill: { kind: 'solid', color: '#fff' } })).toEqual([]);
    expect(imageRefIds([], [], 'cover')).toEqual([]);
    expect(imageRefIds([], [], null)).toEqual([]);
    expect(
      imageRefIdsFromData(JSON.stringify({ elements: [], cover: { imageId: 'cov' } })),
    ).toEqual(['cov']);
  });

  it("counts an image's original after its cut-out, never a shape's, and never a data URI", () => {
    const cut = { ...image('cut'), originalImageId: 'orig' };
    const offline = { ...image('cut2'), originalImageId: 'data:image/png;base64,AA' };
    const shape = { id: 's', type: 'shape', imageId: 'photo', originalImageId: 'nope' };
    expect(imageRefIds([cut, offline, shape])).toEqual(['cut', 'orig', 'cut2', 'photo']);
  });

  it('returns nothing for anything that is not an array of objects', () => {
    expect(imageRefIds(undefined)).toEqual([]);
    expect(imageRefIds({ elements: [image('a')] })).toEqual([]);
    expect(imageRefIds([null, 'image', 3])).toEqual([]);
  });
});

describe('imageRefIdsFromText', () => {
  it('finds every id after an imageId key, whatever the element', () => {
    const text = '{"elements":[{"type":"image","imageId":"a"},{"type":"shape", "imageId" : "b"}';
    expect(imageRefIdsFromText(text)).toEqual(['a', 'b']);
  });

  it('finds an original after its originalImageId key', () => {
    const text = '{"elements":[{"type":"image","imageId":"cut","originalImageId":"orig"}';
    expect(imageRefIdsFromText(text)).toEqual(['cut', 'orig']);
  });

  it('skips null, data URIs and over-long values', () => {
    const long = 'x'.repeat(IMAGE_REF_ID_MAX_LENGTH + 1);
    const text = `"imageId":null,"imageId":"data:image/png;base64,AA","imageId":"${long}","imageId":"ok"`;
    expect(imageRefIdsFromText(text)).toEqual(['ok']);
  });
});

describe('imageRefIdsFromData', () => {
  it('parses a valid body', () => {
    expect(imageRefIdsFromData(JSON.stringify({ elements: [image('a')] }))).toEqual(['a']);
  });

  it('keeps the images of a corrupt body by scanning its text', () => {
    expect(imageRefIdsFromData('{"elements":[{"type":"image","imageId":"a"}')).toEqual(['a']);
  });

  it('returns nothing for a valid body without elements', () => {
    expect(imageRefIdsFromData('{"theme":"x"}')).toEqual([]);
  });

  it('returns nothing for a valid body that is not an object', () => {
    expect(imageRefIdsFromData('"imageId"')).toEqual([]);
    expect(imageRefIdsFromData('["imageId"]')).toEqual([]);
  });
});

describe("a tab-scoped writer's placements", () => {
  const A = 'a1b2c3d4-0000-4000-8000-00000000000a';
  const B = 'a1b2c3d4-0000-4000-8000-00000000000b';
  const C = 'a1b2c3d4-0000-4000-8000-00000000000c';
  const img = (id: string, imageId: string, extra = {}) => ({
    id,
    type: 'image',
    imageId,
    ...extra,
  });
  const owners = (map: Record<string, string>) => async (ids: readonly string[]) =>
    new Map(ids.filter((id) => id in map).map((id) => [id, map[id]!] as const));

  it('drops only ids new to the tab that the writer did not upload, asking owners only for new ids', async () => {
    const asked: string[][] = [];
    const drop = await foreignImageIds({
      body: { elements: [img('e1', A), img('e2', B), img('e3', C)] },
      stored: { elements: [img('e1', A)] },
      ownersOf: async (ids) => {
        asked.push([...ids]);
        return owners({ [B]: 'someone', [C]: 'me' })(ids);
      },
      writer: async () => 'me',
      teams: null,
    });
    expect([...drop]).toEqual([B]);
    expect(asked).toEqual([[B, C]]);
    expect(
      await foreignImageIds({
        body: { elements: [img('e1', A)] },
        stored: { elements: [img('e1', A)] },
        ownersOf: async () => {
          throw new Error('not asked');
        },
        writer: async () => 'me',
        teams: null,
      }),
    ).toEqual(new Set());
    // An unknown id, or a writer the service cannot name, places nothing new.
    expect([
      ...(await foreignImageIds({
        body: { elements: [img('e2', B)] },
        stored: null,
        ownersOf: owners({}),
        writer: async () => '',
        teams: null,
      })),
    ]).toEqual([B]);
  });

  it('takes a picture in the writer’s own space for theirs, and none of a space they were taken out of', async () => {
    const dropped = async (owner: string, teams: { id: string; own?: true }[] | null) =>
      (
        await foreignImageIds({
          body: { elements: [img('e2', B)] },
          stored: null,
          ownersOf: owners({ [B]: owner }),
          writer: async () => 'user_ada',
          teams,
        })
      ).size;
    const made = 'team:my_user_ada';
    for (const teams of [null, [{ id: 'my_user_ada', own: true as const }]]) {
      expect(await dropped('user_ada', teams)).toBe(0);
      expect(await dropped(made, teams)).toBe(0);
      expect(await dropped('team:my_user_bea', teams)).toBe(1);
      expect(await dropped('team:t1', teams)).toBe(1);
    }
    const moved = [{ id: 'new', own: true as const }];
    expect(await dropped(made, moved)).toBe(1);
    expect(await dropped('team:new', moved)).toBe(0);
    expect(await dropped('user_ada', moved)).toBe(0);
  });

  it('takes the dropped ids out of elements, shapes, originals, pages and the cover', () => {
    const drop = new Set([B]);
    const body = {
      elements: [
        img('e1', A, { originalImageId: B }),
        img('e2', B),
        { id: 's1', type: 'shape', imageId: B, label: 'x' },
        { id: 's2', type: 'shape', imageId: A },
      ],
      pages: [
        { id: 'p1', background: { color: '#fff', fill: { kind: 'image', imageId: B } } },
        { id: 'p2', background: { fill: { kind: 'image', imageId: A } } },
      ],
      cover: { imageId: B },
    };
    const out = withoutImageIds(body, drop);
    expect(out.elements).toEqual([
      { id: 'e1', type: 'image', imageId: A },
      { id: 's1', type: 'shape', label: 'x' },
      { id: 's2', type: 'shape', imageId: A },
    ]);
    expect(out.pages).toEqual([
      { id: 'p1', background: { color: '#fff' } },
      { id: 'p2', background: { fill: { kind: 'image', imageId: A } } },
    ]);
    expect(out).not.toHaveProperty('cover');
    expect(imageRefIds(out.elements, out.pages)).toEqual([A]);
    expect(withoutImageIds(body, new Set())).toBe(body);
    // Anything that is not an element stays; a body without elements, pages or a dropped cover keeps what it has.
    expect(withoutImageIds({ elements: [null, 7, img('e', A)] }, drop).elements).toEqual([
      null,
      7,
      img('e', A),
    ]);
    expect(withoutImageIds({ elements: 'x', cover: { imageId: A } }, drop)).toEqual({
      elements: 'x',
      cover: { imageId: A },
    });
  });
});

describe('imageIdsNamedByOp', () => {
  const pic = (imageId: unknown) => ({ kind: 'image', imageId });
  it('reads an el add, update and patch, a whole tab, and a tab-meta patch', () => {
    expect(
      imageIdsNamedByOp({
        kind: 'el',
        op: { kind: 'add', element: { ...image('a'), originalImageId: 'o' } },
      }),
    ).toEqual(['a', 'o']);
    expect(imageIdsNamedByOp({ kind: 'el', op: { kind: 'update', element: image('b') } })).toEqual([
      'b',
    ]);
    expect(
      imageIdsNamedByOp({ kind: 'el', op: { kind: 'patch', id: 'e', set: { imageId: 'c' } } }),
    ).toEqual(['c']);
    expect(
      imageIdsNamedByOp({
        kind: 'tab',
        tab: {
          elements: [image('d'), null, { id: 's', type: 'shape', imageId: 'e' }],
          pages: [{ background: { fill: pic('f') } }],
          cover: { imageId: 'g' },
        },
      }),
    ).toEqual(['d', 'e', 'f', 'g']);
    expect(
      imageIdsNamedByOp({
        kind: 'tab-meta',
        patch: { pages: [{ background: { fill: pic('h') } }], cover: { imageId: 'i' } },
      }),
    ).toEqual(['h', 'i']);
  });

  it('names nothing for any other op, or one without a body', () => {
    for (const op of [
      null,
      'el',
      { kind: 'el' },
      { kind: 'el', op: { kind: 'remove', id: 'e' } },
      { kind: 'tab' },
      { kind: 'tab-meta', patch: { name: 'x' } },
      { kind: 'cursor', imageId: 'a' },
      { kind: 'el', op: { kind: 'add', element: image('data:image/png;base64,AA') } },
    ]) {
      expect(imageIdsNamedByOp(op), JSON.stringify(op)).toEqual([]);
    }
  });
});

describe('namesForeignImage', () => {
  // A room's two tables: `a` is placed on t1, `b` on t2 only, `g` granted but placed nowhere; `new` is unknown.
  const room = () => {
    const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite') as {
      DatabaseSync: new (path: string) => Db;
    };
    const db = new DatabaseSync(':memory:');
    db.exec(`CREATE TABLE image_refs (tab_id TEXT, image_id TEXT, PRIMARY KEY (tab_id, image_id));
             CREATE TABLE image_grants (image_id TEXT PRIMARY KEY, created_at INTEGER);
             INSERT INTO image_refs VALUES ('t1', 'a'), ('t2', 'b'), ('t2', 'a');
             INSERT INTO image_grants VALUES ('g', 1);`);
    return {
      exec: (q: string, ...b: unknown[]) => ({
        toArray: () => db.prepare(q).all(...(b as string[])),
      }),
    };
  };

  it("refuses a picture the item knows that the tab does not place; passes the tab's own and unknown ids", () => {
    const sql = room();
    expect(namesForeignImage(sql, 't1', ['a', 'new'])).toBe(false);
    expect(namesForeignImage(sql, 't1', ['a', 'b'])).toBe(true);
    expect(namesForeignImage(sql, 't1', ['g'])).toBe(true);
    expect(namesForeignImage(sql, 't2', ['b', 'a'])).toBe(false);
    expect(namesForeignImage(sql, 't1', [])).toBe(false);
  });
});

describe('foreignImageRefusal', () => {
  it('is a 403 the caller can act on', () => {
    const { status, body } = foreignImageRefusal();
    expect(status).toBe(403);
    expect(body.error).toBe('foreign_image');
    expect(body.message).toContain('or one you uploaded');
  });
});
