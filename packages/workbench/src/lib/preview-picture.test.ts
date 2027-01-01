import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { previewPicture } from './preview-picture';

const made: Blob[] = [];
beforeEach(() => {
  made.length = 0;
  vi.spyOn(URL, 'createObjectURL').mockImplementation((blob) => {
    made.push(blob as Blob);
    return 'blob:1';
  });
});
afterEach(() => vi.restoreAllMocks());

const answer = (body: BodyInit, type?: string) =>
  new Response(body, type ? { headers: { 'content-type': type } } : {});

describe('a preview’s picture', () => {
  it('draws a snapshot at its box’s size, over its own background', async () => {
    const svg = '<svg width="10" height="5" viewBox="0 0 10 5"><rect fill="#fff"/></svg>';
    const picture = await previewPicture(answer(svg, 'image/svg+xml; charset=utf-8'));
    expect(picture).toEqual({ url: 'blob:1', backgroundColor: '#fff' });
    expect(made[0]!.type).toBe('image/svg+xml');
    expect(await made[0]!.text()).toBe('<svg viewBox="0 0 10 5"><rect fill="#fff"/></svg>');
  });

  it('keeps a file’s thumbnail byte for byte', async () => {
    const bytes = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0xff, 0x00]);
    const picture = await previewPicture(answer(bytes, 'image/webp'));
    expect(picture.backgroundColor).toBeNull();
    expect(new Uint8Array(await made[0]!.arrayBuffer())).toEqual(bytes);
  });
});
