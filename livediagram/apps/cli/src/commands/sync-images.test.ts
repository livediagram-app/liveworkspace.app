import { parsePullFile } from '@livediagram/repository-link';
import { describe, expect, it } from 'vitest';
import type { Element } from '@livediagram/document';
import { run } from '../main';
import { fakeIo, TOKEN, type FakeIo } from '../testing/fake-io';
import { box, hostDoc, linkHost, type HostDoc } from '../testing/link-host';
import { image } from '../testing/review-fixtures';

// `images = true` through the whole command (docs/specs/027-repositories/repository-link.md "Images"): what a sync
// saves beside a mirror file, records in it and removes again, on a fake host whose images answer as the api does.

const PNG_HEAD = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
// A PNG of `size` bytes, `seed` telling two apart.
const png = (seed: number, size = 32) => {
  const bytes = new Uint8Array(size);
  bytes.set(PNG_HEAD);
  new DataView(bytes.buffer).setUint32(12, seed);
  return bytes;
};
const MB = 1024 * 1024;

const TOML = '/work/livediagram.toml';
const MIRROR = '/work/diagrams/shop.livediagram.json';
const DIR = '/work/diagrams/shop.images';
const linkText = (images: boolean) =>
  `[covers]\ndocuments = ["d1"]\n[mirror]\nlevel = "files"\n${images ? 'images = true\n' : ''}`;

function setup(elements: Element[], on = true, more: Partial<HostDoc> = {}) {
  const host = linkHost([
    hostDoc('d1', 'Shop', { tabs: [{ id: 't1', name: 'Main', rev: 1, elements }], ...more }),
  ]);
  const io = fakeIo({
    env: { LIVEDIAGRAM_TOKEN: TOKEN },
    routes: [host.route],
    files: { [TOML]: linkText(on) },
  });
  return { host, io };
}

async function sync(io: FakeIo, ...args: string[]) {
  const [out, err] = [io.out().length, io.err().length];
  const code = await run(['sync', ...args], io);
  return { code, out: io.out().slice(out), err: io.err().slice(err) };
}

const setImages = (io: FakeIo, on: boolean) =>
  void io.fileMap.set(TOML, { data: linkText(on), mode: 0o644 });
const recorded = (io: FakeIo, path = MIRROR) => {
  const parsed = parsePullFile(io.fileMap.get(path)!.data);
  if (!parsed.ok) throw new Error(parsed.message);
  return parsed.file.livediagramSync.images;
};
const saved = (io: FakeIo, dir = DIR) =>
  [...io.byteMap.keys()].filter((p) => p.startsWith(`${dir}/`)).map((p) => p.slice(dir.length + 1));
const asks = (host: { asked: string[] }) => host.asked.filter((a) => a.includes('/images/'));

describe('sync with images = true', () => {
  it('saves each image once beside the mirror file, reads it through its document, and warns', async () => {
    const { io, host } = setup([
      image('e1', 'logo'),
      image('e2', 'logo'),
      image('e3', 'same bytes'),
      image('e4', 'photo'),
      image('e5', null),
    ]);
    host.images.set('logo', png(1)).set('same bytes', png(1)).set('photo', png(2));
    const { code, out, err } = await sync(io);
    expect(code).toBe(0);
    expect(out).toContain(
      '+ diagrams/shop.livediagram.json  "Shop" · 1 tab · rev 1 · 2 images saved\n',
    );
    expect(err).toContain('in a public repository anyone can see them, and git history keeps them');
    expect(asks(host)).toEqual([
      'GET /images/logo?d=d1',
      'GET /images/same%20bytes?d=d1',
      'GET /images/photo?d=d1',
    ]);
    const files = saved(io);
    expect(files).toHaveLength(2);
    expect(files.every((f) => /^[0-9a-f]{16}\.png$/.test(f))).toBe(true);
    expect(recorded(io)).toEqual({
      logo: { file: files[0] },
      'same bytes': { file: files[0] },
      photo: { file: files[1] },
    });
    // In step: nothing read or written again, and no second warning.
    const bytes = io.fileMap.get(MIRROR)!.data;
    expect(await sync(io)).toEqual({ code: 0, out: '1 in step\n', err: '' });
    expect(asks(host)).toHaveLength(3);
    expect(io.fileMap.get(MIRROR)!.data).toBe(bytes);
  });

  it('saves nothing and says nothing of images when they are off', async () => {
    const { io, host } = setup([image('e1', 'logo')], false);
    expect(await sync(io)).toMatchObject({ code: 0, err: '' });
    expect(asks(host)).toEqual([]);
    expect(saved(io)).toEqual([]);
    expect(recorded(io)).toBeUndefined();
  });

  it('turned on, saves the images of a document in step; turned off, removes them, a dry run naming both', async () => {
    const { io, host } = setup([image('e1', 'logo')], false);
    host.images.set('logo', png(1));
    await sync(io);
    setImages(io, true);
    expect((await sync(io, '--dry-run')).out).toBe(
      '~ diagrams/shop.livediagram.json  "Shop" · 1 image to save\n1 written\ndry run: nothing written\n',
    );
    expect(saved(io)).toEqual([]);
    expect((await sync(io)).out).toBe(
      '~ diagrams/shop.livediagram.json  "Shop" · 1 image saved\n1 written\n',
    );
    expect(saved(io)).toHaveLength(1);
    // A file a person put in the folder is not a sync's to remove.
    io.byteMap.set(`${DIR}/mine.png`, png(9));
    setImages(io, false);
    expect((await sync(io)).out).toBe(
      '~ diagrams/shop.livediagram.json  "Shop" · images removed\n1 written\n',
    );
    expect(saved(io)).toEqual(['mine.png']);
    expect(recorded(io)).toBeUndefined();
    expect((await sync(io)).out).toBe('1 in step\n');
  });

  it('replaces a swapped image’s file, keeping the bytes it already has', async () => {
    const { io, host } = setup([image('e1', 'logo'), image('e2', 'photo')]);
    host.images.set('logo', png(1)).set('photo', png(2)).set('logo 2', png(3));
    await sync(io);
    const [logo, photo] = saved(io);
    host.edit('d1', 0, [image('e1', 'logo 2'), image('e2', 'photo')]);
    host.asked.length = 0;
    expect((await sync(io)).out).toContain('· Main · rev 1→2 · 1 image saved\n');
    expect(asks(host)).toEqual(['GET /images/logo%202?d=d1']);
    expect(saved(io)).toContain(photo);
    expect(saved(io)).not.toContain(logo);
    expect(saved(io)).toHaveLength(2);
    // A saved file someone deleted is read and written again.
    io.byteMap.delete(`${DIR}/${photo}`);
    expect((await sync(io)).out).toContain('· 1 image saved\n');
    expect(saved(io)).toContain(photo);
  });

  it('records an image too large, missing or not a picture, saves the rest, and does not ask again', async () => {
    const { io, host } = setup([
      image('e1', 'large'),
      image('e2', 'gone'),
      image('e3', 'pdf'),
      image('e4', 'logo'),
    ]);
    host.images
      .set('large', png(1, MB + 1))
      .set('pdf', new TextEncoder().encode('%PDF-1.7 not a picture'))
      .set('logo', png(2, MB));
    const { code, out } = await sync(io);
    expect(code).toBe(0);
    expect(out).toContain(
      '· 1 image saved · 1 image not saved: too large (over 1 MB) · 1 image not saved: no longer in livediagram · 1 image not saved: not a PNG, JPEG, WebP or GIF\n',
    );
    expect(recorded(io)).toMatchObject({
      large: { skipped: 'too-large' },
      gone: { skipped: 'missing' },
      pdf: { skipped: 'unsupported' },
    });
    expect((await sync(io)).out).toBe('1 in step\n');
    // The next write reads what may have changed, never the one that is too large, and says nothing twice.
    host.asked.length = 0;
    host.edit('d1');
    expect((await sync(io)).out).toContain('· Main · rev 1→2\n');
    expect(asks(host)).toEqual(['GET /images/gone?d=d1', 'GET /images/pdf?d=d1']);
  });

  it('stops reading an image whose stated length is over the limit', async () => {
    const { io, host } = setup([image('e1', 'large')]);
    const route = host.route;
    host.route = async (request, url) =>
      url.pathname.endsWith('/images/large')
        ? new Response(png(1), { headers: { 'Content-Length': String(MB + 1) } })
        : route(request, url);
    const held = fakeIo({
      env: { LIVEDIAGRAM_TOKEN: TOKEN },
      routes: [host.route],
      files: { [TOML]: io.fileMap.get(TOML)!.data },
    });
    await sync(held);
    expect(recorded(held)).toEqual({ large: { skipped: 'too-large' } });
  });

  it('stops at 50 images and at 10 MB a document, reading none past the limit', async () => {
    const many = setup(Array.from({ length: 53 }, (_, i) => image(`e${i}`, `i${i}`)));
    for (let i = 0; i < 53; i++) many.host.images.set(`i${i}`, png(i));
    expect((await sync(many.io)).out).toContain(
      '· 50 images saved · 3 images not saved: past the limit (50 images or 10 MB a document)\n',
    );
    expect(saved(many.io)).toHaveLength(50);
    expect(asks(many.host)).toHaveLength(51);
    const heavy = setup(Array.from({ length: 12 }, (_, i) => image(`e${i}`, `i${i}`)));
    for (let i = 0; i < 12; i++) heavy.host.images.set(`i${i}`, png(i, MB));
    await sync(heavy.io);
    expect(saved(heavy.io)).toHaveLength(10);
  });

  it('writes the document when an image cannot be read now, exits for it, and tries again next time', async () => {
    const { io, host } = setup([image('e1', 'busy'), image('e2', 'down'), image('e3', 'logo')]);
    host.images.set('busy', 429).set('down', 503).set('logo', png(1));
    const first = await sync(io);
    expect(first.code).toBe(7);
    expect(first.out).toContain(
      '· 1 image saved · 2 images could not be read; the next sync tries again\n',
    );
    expect(Object.keys(recorded(io)!)).toEqual(['logo']);
    host.images.set('busy', png(2)).set('down', png(3));
    expect(await sync(io)).toMatchObject({ code: 0 });
    expect(saved(io)).toHaveLength(3);
  });

  it('ends the pass when the sign-in is refused on an image', async () => {
    const { io, host } = setup([image('e1', 'logo')]);
    host.images.set('logo', 401);
    expect((await sync(io)).code).toBe(4);
    expect(io.fileMap.has(MIRROR)).toBe(false);
  });

  it('keeps an edit saved while the images were being read, for a new write and a document in step', async () => {
    const { io, host } = setup([image('e1', 'logo')], false);
    await sync(io);
    host.images.set('logo', png(1));
    setImages(io, true);
    const route = host.images.get.bind(host.images);
    const editing = (text: string) => {
      host.images.get = (id) => {
        io.fileMap.set(MIRROR, { data: text, mode: 0o644 });
        return route(id);
      };
    };
    const original = io.fileMap.get(MIRROR)!.data;
    editing(`${original}\n`);
    expect((await sync(io)).out).toContain('changed here and in livediagram');
    expect(io.fileMap.get(MIRROR)!.data).toBe(`${original}\n`);
    host.edit('d1', 0, [image('e1', 'logo'), box('b', 'B')]);
    editing(`${original}\n\n`);
    expect((await sync(io)).out).toContain('changed here and in livediagram');
    expect(io.fileMap.get(MIRROR)!.data).toBe(`${original}\n\n`);
  });

  it('moves the images with a relocated document and removes them with a gone one', async () => {
    const { io, host } = setup([image('e1', 'logo')]);
    host.images.set('logo', png(1));
    await sync(io);
    host.doc('d1').name = 'Store';
    expect((await sync(io, '--relocate')).code).toBe(0);
    expect(saved(io)).toEqual([]);
    expect(saved(io, '/work/diagrams/store.images')).toHaveLength(1);
    host.doc('d1').state = 'trashed';
    await sync(io);
    expect(saved(io, '/work/diagrams/store.images')).toEqual([]);
  });

  it('moves the images through git where git tracks them', async () => {
    const { io, host } = setup([image('e1', 'logo')]);
    host.images.set('logo', png(1));
    await sync(io);
    const moves: string[][] = [];
    io.runTool = async (_command, args) => {
      if (args[2] !== 'mv') return null;
      const [from, to] = args.slice(-2).map((path) => `/work/${path}`) as [string, string];
      moves.push([from, to]);
      await io.files.move(from, to);
      return { code: 0, stdout: '' };
    };
    host.doc('d1').name = 'Store';
    expect((await sync(io, '--relocate')).code).toBe(0);
    const [name] = saved(io, '/work/diagrams/store.images');
    expect(moves).toContainEqual([`${DIR}/${name}`, `/work/diagrams/store.images/${name}`]);
  });

  it('reads a damaged record as an image never saved, and never as a path', async () => {
    const { io, host } = setup([image('e1', 'logo'), image('e2', 'photo')]);
    host.images.set('logo', png(1)).set('photo', png(2));
    await sync(io);
    const good = recorded(io)!;
    const text = io.fileMap.get(MIRROR)!.data;
    const file = JSON.parse(text) as { livediagramSync: { images: unknown } };
    const withImages = (images: unknown) => {
      file.livediagramSync.images = images;
      io.fileMap.set(MIRROR, { data: JSON.stringify(file), mode: 0o644 });
    };
    withImages({ logo: { file: '../../secret.png' }, photo: { skipped: 'because' }, x: 'y' });
    expect(recorded(io)).toEqual({});
    await sync(io);
    expect(recorded(io)).toEqual(good);
    withImages('none');
    expect(recorded(io)).toBeUndefined();
  });
});
