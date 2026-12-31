// A moved file's pictures as an app reads them (liveworkspace/docs/specs/006-media/media.md "Pictures follow their file").
import { describe, expect, it, vi } from 'vitest';
import { createMediaClient } from './client';
import { copiedPictureNames, ownerSinceMoved } from './held-pictures';

const A = '11111111-aaaa-4aaa-8aaa-111111111111';
const B = '22222222-bbbb-4bbb-8bbb-222222222222';

describe('whose a picture is since it moved', () => {
  const media = (owner: string | null) => ({
    get: vi.fn(async () => (owner === null ? null : ({ owner } as never))),
  });
  it('answers a new owner only, asked for the document', async () => {
    const moved = media('team:t');
    expect(await ownerSinceMoved(moved, A, 'doc', 'user_a')).toBe('team:t');
    expect(moved.get).toHaveBeenCalledWith(A, 'doc');
    expect(await ownerSinceMoved(media('user_a'), A, null, 'user_a')).toBeNull();
    expect(await ownerSinceMoved(media(null), A, null, 'user_a')).toBeNull();
  });
});

describe('the names a copy takes', () => {
  const held = (map: Record<string, string>) => ({
    held: vi.fn(async () => ({ ok: true as const, status: 200, value: { held: map } })),
  });

  it('puts the picture a moved file holds in place of the one it names, wherever that is said', async () => {
    const media = held({ [A]: B, short: 'x' });
    const names = await copiedPictureNames(media, 'doc', [A, 'short']);
    expect(media.held).toHaveBeenCalledWith('doc', [A, 'short']);
    expect(names.text(`{"imageId":"${A}","at":"/api/images/${A}?d=doc","word":"short"}`)).toBe(
      `{"imageId":"${B}","at":"/api/images/${B}?d=doc","word":"short"}`,
    );
    expect(names.ids([A, B, 'short'])).toEqual([B, 'short']);
  });

  it('changes nothing without pictures, a service or an answer', async () => {
    const media = held({ [A]: B });
    expect((await copiedPictureNames(media, 'doc', [])).text(A)).toBe(A);
    expect(media.held).not.toHaveBeenCalled();
    expect((await copiedPictureNames(null, 'doc', [A])).ids([A])).toEqual([A]);
    const refused = {
      held: async () => ({ ok: false as const, status: 503, body: { error: 'down' } }),
    };
    expect((await copiedPictureNames(refused, 'doc', [A])).text(A)).toBe(A);
    const thrown = {
      held: async () => {
        throw new Error('down');
      },
    };
    expect((await copiedPictureNames(thrown, 'doc', [A])).text(A)).toBe(A);
  });

  it('asks over the wire by document, as a read does', async () => {
    const calls: [string, unknown][] = [];
    const client = createMediaClient({
      app: 'livediagram.app',
      key: 'k',
      url: 'https://m',
      fetch: (async (url: string, init: RequestInit) => {
        calls.push([url, init.body]);
        return url.endsWith('/held')
          ? Response.json({ held: { [A]: B } })
          : new Response('gone', { status: 404 });
      }) as unknown as typeof fetch,
    });
    expect((await copiedPictureNames(client, 'doc', [A])).ids([A])).toEqual([B]);
    await client.get('x', 'doc');
    await client.bytes('x', 'doc');
    await client.bytes('x', null);
    expect(calls).toEqual([
      ['https://m/app/held', JSON.stringify({ document: 'doc', images: [A] })],
      ['https://m/app/images/x?document=doc', undefined],
      ['https://m/app/images/x/bytes?document=doc', undefined],
      ['https://m/app/images/x/bytes', undefined],
    ]);
  });
});
