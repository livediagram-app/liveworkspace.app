import { describe, expect, it } from 'vitest';
import { VerbRefusal } from '../define';
import { contextOf, fakeApi, TEST_PRODUCT } from '../testing/product';
import { createImageVerbs, sizeText } from './image';

const { imageLs, imageAdd, imageRm } = createImageVerbs(TEST_PRODUCT, async (_ctx, input) => ({
  id: `id-of-${input}`,
}));

const image = (id: string, createdAt: number, originalName: string, byteSize: number) => ({
  id,
  contentType: 'image/png',
  byteSize,
  width: 1280,
  height: 800,
  originalName,
  createdAt,
});

describe("a space's gallery", () => {
  const TEAM = { id: 't1', name: 'Projects' };
  const asked: string[] = [];
  const spaceApi = (admin: boolean) =>
    fakeApi({
      '/images': (request: Request) => {
        const url = new URL(request.url);
        asked.push(`${request.method} ${url.search}`);
        if (request.method === 'POST')
          return Response.json({
            image: image('up', 1, 'x.png', 9),
            deduped: false,
            ...(url.search ? { team: TEAM } : {}),
          });
        const pictures = [image('s1', 1, 'Space.png', 10)];
        return url.searchParams.has('team')
          ? Response.json({ images: pictures, space: { ...TEAM, admin } })
          : Response.json({ images: [], team: { ...TEAM, images: pictures } });
      },
      '/images/usage': {},
      '/images/s1': (request: Request) => {
        asked.push(`${request.method} ${new URL(request.url).search}`);
        return Response.json({ ok: true });
      },
    });

  it('is listed, added to and removed from by the file or the space', async () => {
    asked.length = 0;
    const api = spaceApi(true);
    const listed = await imageLs.run!(contextOf(api), imageLs.input.parse({ for: 'Plan' }));
    expect(imageLs.text!(listed)).toEqual(['s1  1280x800  10 B  "Space.png"  Projects']);
    await imageLs.run!(contextOf(api), imageLs.input.parse({ space: 't1' }));
    const png = '89504e470d0a1a0a0000000d49484452000000020000000308060000000000000000000000';
    const ctx = {
      ...contextOf(api),
      readBytes: async () => Uint8Array.from(png.match(/../g)!, (b) => parseInt(b, 16)),
    };
    const added = await imageAdd.run!(ctx, imageAdd.input.parse({ source: 'x.png', for: 'Plan' }));
    expect(added).toMatchObject({ gallery: 'Projects', teamId: 't1' });
    expect(imageAdd.text!(added)[0]).toMatch(/ in Projects$/);
    const gone = await imageRm.run!(
      contextOf(api),
      imageRm.input.parse({ ids: ['s1'], space: 't1' }),
    );
    expect(gone.deleted).toBe(1);
    expect(asked).toEqual([
      'GET ?d=id-of-Plan',
      'GET ?team=t1',
      'POST ?d=id-of-Plan',
      'GET ?team=t1',
      'DELETE ?team=t1',
    ]);
  });

  it('prints a picture no gallery is named for without one', () => {
    const row = {
      id: 'i1',
      name: 'a.png',
      width: 2,
      height: 3,
      size: 10,
      uploadedAt: '2026-01-01T00:00:00.000Z',
    };
    expect(imageLs.text!({ images: [row], more: 0 })).toEqual(['i1  2x3  10 B  "a.png"  ']);
    expect(imageAdd.text!({ ...row, deduped: false })).toEqual(['uploaded i1 2x3 10 B "a.png"']);
  });

  it('keeps its pictures from a member who is not its admin', async () => {
    await expect(
      imageRm.run!(
        contextOf(spaceApi(false)),
        imageRm.input.parse({ ids: ['s1'], space: 't1', force: true }),
      ),
    ).rejects.toMatchObject({ status: 403, code: 'admin_only' });
  });
});

describe('image ls', () => {
  it('lists the gallery newest first, filtered by name, and says when more matched', async () => {
    const api = fakeApi({
      '/images': {
        images: [
          image('a1', 1, 'Screenshot one.png', 512),
          image('b2', 2, 'Screenshot two.png', 245_760),
          image('c3', 3, 'Logo.png', 3_250_000),
        ],
      },
    });
    const hit = await imageLs.run!(
      contextOf(api),
      imageLs.input.parse({ query: 'screenshot', limit: '1' }),
    );
    expect(imageLs.text!(hit)).toEqual([
      'b2  1280x800  240 KB  "Screenshot two.png"  My Work',
      '… 1 more; --limit 2, or narrow the name',
    ]);
    expect(imageLs.quiet!(hit)).toEqual(['b2']);
    const all = await imageLs.run!(contextOf(api), imageLs.input.parse({}));
    expect(all.images.map((i) => i.id)).toEqual(['c3', 'b2', 'a1']);
  });

  it('says how pictures get there when there are none', async () => {
    const api = fakeApi({ '/images': {} });
    const none = await imageLs.run!(contextOf(api), imageLs.input.parse({}));
    expect(imageLs.text!(none)).toEqual([
      'no images; upload them in the editor, or with acme image add',
    ]);
  });
});

const be32 = (n: number) => [(n >>> 24) & 0xff, (n >>> 16) & 0xff, (n >>> 8) & 0xff, n & 0xff];
const PNG = new Uint8Array([
  0x89,
  0x50,
  0x4e,
  0x47,
  0x0d,
  0x0a,
  0x1a,
  0x0a,
  ...be32(13),
  0x49,
  0x48,
  0x44,
  0x52,
  ...be32(64),
  ...be32(48),
  8,
  6,
  0,
  0,
  0,
]);

// The api's answer to an upload, named as it was sent.
const uploads = (sources: string[] = [], deduped = false) =>
  fakeApi({
    '/images': (request: Request) => {
      sources.push(request.headers.get('X-Image-Source') ?? '');
      const name = request.headers.get('X-Image-Original-Name');
      return Response.json({
        image: {
          ...image('n1', 5, name ? decodeURIComponent(name) : '', 33),
          width: 64,
          height: 48,
        },
        deduped,
      });
    },
  });

describe('image add', () => {
  it('uploads a file as the CLI, named by the file, and prints the image', async () => {
    const sources: string[] = [];
    const read: string[] = [];
    const ctx = contextOf(uploads(sources), [], [], {
      readBytes: async (path) => {
        read.push(path);
        return PNG;
      },
    });
    const out = await imageAdd.run!(ctx, imageAdd.input.parse({ source: 'shots/chart.png' }));
    expect(read).toEqual(['shots/chart.png']);
    expect(sources).toEqual(['cli']);
    expect(imageAdd.text!(out)).toEqual(['uploaded n1 64x48 33 B "chart.png" in My Work']);
    expect(imageAdd.quiet!(out)).toEqual(['n1']);
    const again = await imageAdd.run!(
      contextOf(uploads([], true), [], [], { readBytes: async () => PNG }),
      imageAdd.input.parse({ source: String.raw`C:\shots\chart.png`, name: 'Chart' }),
    );
    expect(imageAdd.text!(again)).toEqual([
      'already in the gallery n1 64x48 33 B "Chart" in My Work',
    ]);
  });

  it('names a file by its own name, and refuses a file where nothing reads one', async () => {
    const windows = await imageAdd.run!(
      contextOf(uploads(), [], [], { readBytes: async () => PNG }),
      imageAdd.input.parse({ source: String.raw`C:\shots\pie.png` }),
    );
    expect(windows.name).toBe('pie.png');
    const refused = await imageAdd.run!(
      contextOf(uploads()),
      imageAdd.input.parse({ source: 'chart.png' }),
    ).catch((err: unknown) => err);
    expect(refused).toBeInstanceOf(VerbRefusal);
    // An http URL is the fetch's to refuse: it never reads a file.
    const insecure = await imageAdd.run!(
      contextOf(uploads()),
      imageAdd.input.parse({ source: 'http://a.example.com/a.png' }),
    ).catch((err: unknown) => err);
    expect(insecure).toMatchObject({ code: 'url_not_https' });
  });
});

describe('image rm', () => {
  const api = () =>
    fakeApi({
      '/images': { images: [image('a1', 1, 'Logo.png', 9), image('b2', 2, 'Hero.png', 9)] },
      '/images/usage': {
        usage: { b2: [{ id: 'd1', name: 'Q3 plan', app: 'livedocuments' }] },
      },
      '/images/a1': { ok: true },
      '/images/b2': { ok: true },
    });

  it('removes what is unused, keeps what is placed, and exits 1 when it kept any', async () => {
    const out = await imageRm.run!(
      contextOf(api()),
      imageRm.input.parse({ ids: ['a1', 'b2', 'z9'] }),
    );
    expect(imageRm.text!(out)).toEqual([
      'deleted a1',
      'kept b2: used in "Q3 plan" (livedocuments); --force removes it',
      'not found z9: not in that gallery',
    ]);
    expect(imageRm.quiet!(out)).toEqual(['a1']);
    expect(imageRm.exitCode!(out)).toBe(1);
  });

  it('names the one that could not be deleted beside the ones that went', async () => {
    const out = await imageRm.run!(
      contextOf(
        fakeApi({
          '/images': { images: [image('a1', 1, 'Logo.png', 9), image('b2', 2, 'Hero.png', 9)] },
          '/images/usage': { usage: {} },
          '/images/a1': { ok: true },
          '/images/b2': () => Response.json({ error: 'internal' }, { status: 500 }),
        }),
      ),
      imageRm.input.parse({ ids: ['a1', 'b2'] }),
    );
    expect(imageRm.text!(out)).toEqual([
      'deleted a1',
      'failed b2: it could not be deleted; run it again',
    ]);
    expect(imageRm.exitCode!(out)).toBe(1);
  });

  it('removes a placed one when forced, saying where it was used', async () => {
    const out = await imageRm.run!(
      contextOf(api()),
      imageRm.input.parse({ ids: ['b2'], force: true }),
    );
    expect(imageRm.text!(out)).toEqual(['deleted b2 (it was used in "Q3 plan" (livedocuments))']);
    expect(imageRm.exitCode!(out)).toBe(0);
  });
});

describe('its examples', () => {
  it('name the product’s CLI', () => {
    expect(imageLs.cli!.examples).toEqual([
      'acme image ls',
      'acme image ls --for Roadmap --limit 5',
    ]);
  });
});

describe('sizeText', () => {
  it('reads bytes, kilobytes and megabytes', () => {
    expect(sizeText(512)).toBe('512 B');
    expect(sizeText(245_760)).toBe('240 KB');
    expect(sizeText(3_250_000)).toBe('3.1 MB');
  });
});
