// The two copies of a photo (docs/specs/026-plan/card-from-photo.md "Resizing before sending"), through a fake codec:
// the AI copy a JPEG within its edge and bytes (stepped down until it fits), the card copy WebP within the pipeline's
// edge (JPEG where WebP can't be written), both drawn afresh so no EXIF survives, and the photos that can't be one.
import { describe, expect, it } from 'vitest';
import { CARD_PHOTO_AI_MAX_BYTES } from '@liveplanner/items';
import { fakeCodec } from '@liveworkspace/workbench/lib/import-images/test-fakes';
import { PHOTO_NOT_IMAGE, PHOTO_TOO_LARGE, firstPhoto, photoCopies } from './card-photo-copies';

const AT = new Date(2026, 11, 14, 10, 42);
const toDataUrl = async (blob: Blob) => `data:${blob.type};base64,${'QUJD'.repeat(4)}`;
const photo = (name = 'IMG_1.jpg', type = 'image/jpeg', size = 1000) =>
  new File([new Uint8Array(size)], name, { type });

describe('photoCopies', () => {
  it('makes a small JPEG for the AI and a WebP for the card, each drawn afresh', async () => {
    const { codec, calls } = fakeCodec({ size: { width: 4032, height: 3024 } });
    const made = await photoCopies(photo(), codec, toDataUrl, AT);
    if (!made.ok) throw new Error(made.said);
    expect(made.copies.ai.startsWith('data:image/jpeg;base64,')).toBe(true);
    expect(made.copies.card.type).toBe('image/webp');
    expect(made.copies.card.name).toBe('IMG_1.webp');
    expect(calls.encode).toEqual([
      { type: 'image/jpeg', width: 1024, height: 768 },
      { type: 'image/webp', width: 2048, height: 1536 },
    ]);
    expect(calls.closed).toBe(1);
  });

  it('steps the AI copy down in quality, then size, until it fits', async () => {
    let tries = 0;
    const { codec, calls } = fakeCodec({
      size: { width: 1000, height: 1000 },
      encodedSize: (type) =>
        type === 'image/jpeg' && ++tries < 5 ? CARD_PHOTO_AI_MAX_BYTES + 1 : 1000,
    });
    const made = await photoCopies(photo(), codec, toDataUrl, AT);
    expect(made.ok).toBe(true);
    const jpegs = calls.encode.filter((c) => c.type === 'image/jpeg');
    expect(jpegs.map((c) => c.width)).toEqual([1000, 1000, 1000, 750, 750]);
  });

  it('keeps the card copy as JPEG where the browser can’t write WebP (Safari)', async () => {
    const { codec } = fakeCodec({ encodable: ['image/jpeg', 'image/png'] });
    const made = await photoCopies(photo('image.jpg'), codec, toDataUrl, AT);
    if (!made.ok) throw new Error(made.said);
    expect(made.copies.card.type).toBe('image/jpeg');
    expect(made.copies.card.name).toBe('Photo 14 Dec 2026, 10.42.jpg');
  });

  it('says a file that can’t be opened, and one over 50 MB, without decoding it', async () => {
    expect(await photoCopies(photo(), fakeCodec({ size: null }).codec, toDataUrl, AT)).toEqual({
      ok: false,
      said: PHOTO_NOT_IMAGE,
    });
    const huge = {
      ...photo(),
      size: 51 * 1024 * 1024,
      name: 'big.jpg',
      type: 'image/jpeg',
    } as File;
    const { codec, calls } = fakeCodec();
    expect(await photoCopies(huge, codec, toDataUrl, AT)).toEqual({
      ok: false,
      said: PHOTO_TOO_LARGE,
    });
    expect(calls.decode).toBe(0);
    // An encode that fails.
    const failing = fakeCodec({ encodedSize: () => null }).codec;
    expect((await photoCopies(photo(), failing, toDataUrl, AT)).ok).toBe(false);
  });
});

describe('firstPhoto', () => {
  it('takes the first image, and says whether there were others', () => {
    const text = new File(['x'], 'notes.txt', { type: 'text/plain' });
    expect(firstPhoto([text])).toEqual({ file: null, more: false });
    const a = photo('a.jpg');
    expect(firstPhoto([text, a])).toEqual({ file: a, more: true });
    expect(firstPhoto([a])).toEqual({ file: a, more: false });
    expect(firstPhoto(null)).toEqual({ file: null, more: false });
  });
});
