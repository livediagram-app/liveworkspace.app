import { beforeEach, describe, expect, it } from 'vitest';
import worker from './index';
import { testDb, type TestDb } from './test-sqlite-d1';

// liveworkspace/docs/specs/006-media/tours.md "The route".
let db: TestDb;
const FILE = 'livediagram-intro-5.mp4';
const BYTES = new Uint8Array(Array.from({ length: 32 }, (_, i) => i));

const tour = (path: string, init?: RequestInit, env = db.env) =>
  worker.fetch(new Request(`https://liveworkspace.app/api/media/tours/${path}`, init), env);

beforeEach(async () => {
  db = testDb();
  await db.env.MEDIA!.put(`tours/${FILE}`, BYTES);
});

describe('a tour', () => {
  it('answers the whole file, cached for a year, with no key', async () => {
    const res = await tour(FILE);
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toBe('video/mp4');
    expect(res.headers.get('Accept-Ranges')).toBe('bytes');
    expect(res.headers.get('Content-Length')).toBe('32');
    expect(res.headers.get('Cache-Control')).toBe('public, max-age=31536000, immutable');
    expect(res.headers.get('ETag')).toBeTruthy();
    expect(new Uint8Array(await res.arrayBuffer())).toEqual(BYTES);
  });

  it('serves an app’s muted copy, the front door’s preview, by the same rule', async () => {
    await db.env.MEDIA!.put('tours/livediagram-intro-5-720p-muted.mp4', BYTES);
    const res = await tour('livediagram-intro-5-720p-muted.mp4');
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toBe('video/mp4');
  });

  it('answers the range a video element asks for', async () => {
    const part = await tour(FILE, { headers: { Range: 'bytes=2-5' } });
    expect(part.status).toBe(206);
    expect(part.headers.get('Content-Range')).toBe('bytes 2-5/32');
    expect(part.headers.get('Content-Length')).toBe('4');
    expect([...new Uint8Array(await part.arrayBuffer())]).toEqual([2, 3, 4, 5]);
    const rest = await tour(FILE, { headers: { Range: 'bytes=30-' } });
    expect(rest.headers.get('Content-Range')).toBe('bytes 30-31/32');
    const clamped = await tour(FILE, { headers: { Range: 'bytes=28-999' } });
    expect(clamped.headers.get('Content-Range')).toBe('bytes 28-31/32');
    const past = await tour(FILE, { headers: { Range: 'bytes=32-' } });
    expect(past.status).toBe(416);
    expect(past.headers.get('Content-Range')).toBe('bytes */32');
  });

  it('answers HEAD from the object alone', async () => {
    const res = await tour(FILE, { method: 'HEAD' });
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Length')).toBe('32');
    expect(await res.text()).toBe('');
  });

  it('is 404 for a missing file, a bad name or another method', async () => {
    expect((await tour('liveplanner-intro-1.mp4')).status).toBe(404);
    expect((await tour('../images/x')).status).toBe(404);
    expect((await tour('Livediagram.mp4')).status).toBe(404);
    expect((await tour('livediagram-intro-5.webm')).status).toBe(404);
    expect((await tour('')).status).toBe(404);
    expect((await tour(FILE, { method: 'POST' })).status).toBe(404);
    expect((await tour(FILE, { method: 'DELETE' })).status).toBe(404);
  });

  it('is 404 with media off and 503 without a bucket', async () => {
    expect((await tour(FILE, undefined, { ...db.env, MEDIA_ENABLED: 'off' })).status).toBe(404);
    expect((await tour(FILE, undefined, { ...db.env, MEDIA: undefined })).status).toBe(503);
  });
});
