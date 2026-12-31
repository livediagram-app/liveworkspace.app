import { describe, expect, it } from 'vitest';
import { contextOf, DOC_A, fakeApi, library } from '../testing/fake-api';
import { imageGet, imageLs } from './image';

// `image get` (liveworkspace/docs/specs/023-cli/cli.md "Pictures"): the shared verb bound to this product, its
// knowledgebase read by any address the other commands take, then the picture read through the app's picture route.

// A PNG header naming its pixels: 4x3.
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
  ...be32(4),
  ...be32(3),
  8,
  6,
  0,
  0,
  0,
]);

describe('image get', () => {
  it('reads the knowledgebase a name gives, then its picture by d=', async () => {
    const api = fakeApi({
      ...library,
      [`/images/img-1?d=${DOC_A}`]: () => new Response(PNG.slice().buffer),
    });
    const written = new Map<string, Uint8Array>();
    const ctx = contextOf(api, [], [], {
      writeBytes: async (path, bytes) => void written.set(path, bytes),
    });
    const out = await imageGet.run!(
      ctx,
      imageGet.input.parse({ item: 'Auth flow', picture: 'img-1' }),
    );
    expect(out).toMatchObject({ id: 'img-1', item: DOC_A, path: 'img-1.png', width: 4, height: 3 });
    expect(written.get('img-1.png')).toEqual(PNG);
    expect(api.calls).toContain(`/images/img-1?d=${DOC_A}`);
  });
});

describe('image ls --for', () => {
  it('reads the knowledgebase a name gives, then lists with its space’s pictures', async () => {
    const api = fakeApi({ ...library, [`/images?d=${DOC_A}`]: { images: [] } });
    const out = await imageLs.run!(contextOf(api), imageLs.input.parse({ for: 'Auth flow' }));
    expect(out).toEqual({ images: [], more: 0 });
    expect(api.calls).toContain(`/images?d=${DOC_A}`);
  });
});
