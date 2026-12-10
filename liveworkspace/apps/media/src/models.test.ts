import { beforeEach, describe, expect, it } from 'vitest';
import worker from './index';
import { MODEL_FILE, modelKey } from './models';
import { testDb, type TestDb } from './test-sqlite-d1';

// liveworkspace/docs/specs/006-media/models.md "The route".
let db: TestDb;
const SHA = 'd07d8d30efc0e38cfce9dcb8ec4fc03909ba3613d732f3a9de9c688389dce338';
const FILE = `isnet-general-use-w8-${SHA}.onnx`;
const BYTES = new Uint8Array(Array.from({ length: 40 }, (_, i) => i));

const model = (path: string, init?: RequestInit, env = db.env) =>
  worker.fetch(new Request(`https://liveworkspace.app/api/media/models/${path}`, init), env);

beforeEach(async () => {
  db = testDb();
  await db.env.MEDIA!.put(modelKey(FILE), BYTES);
});

describe('a model', () => {
  it('answers the whole file with its length, cached for a year, with no key', async () => {
    const res = await model(FILE);
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toBe('application/octet-stream');
    expect(res.headers.get('Content-Length')).toBe('40');
    expect(res.headers.get('Accept-Ranges')).toBe('bytes');
    expect(res.headers.get('Cache-Control')).toBe('public, max-age=31536000, immutable');
    expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(res.headers.get('ETag')).toBeTruthy();
    expect(new Uint8Array(await res.arrayBuffer())).toEqual(BYTES);
  });

  it('answers a range, and 416 for one past the end', async () => {
    const part = await model(FILE, { headers: { Range: 'bytes=4-7' } });
    expect(part.status).toBe(206);
    expect(part.headers.get('Content-Range')).toBe('bytes 4-7/40');
    expect(part.headers.get('Content-Length')).toBe('4');
    expect([...new Uint8Array(await part.arrayBuffer())]).toEqual([4, 5, 6, 7]);
    const past = await model(FILE, { headers: { Range: 'bytes=40-' } });
    expect(past.status).toBe(416);
    expect(past.headers.get('Content-Range')).toBe('bytes */40');
  });

  it('answers HEAD from the object alone', async () => {
    const res = await model(FILE, { method: 'HEAD' });
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Length')).toBe('40');
    expect(await res.text()).toBe('');
  });

  it('is 404 for a missing model, a name without its hash, a path or another method', async () => {
    expect((await model(`isnet-general-use-w8-${'0'.repeat(64)}.onnx`)).status).toBe(404);
    expect((await model('isnet-general-use-w8.onnx')).status).toBe(404);
    expect((await model(`ISNET-${SHA}.onnx`)).status).toBe(404);
    expect((await model(`isnet-${SHA}.bin`)).status).toBe(404);
    expect((await model(`../tours/${FILE}`)).status).toBe(404);
    expect((await model('')).status).toBe(404);
    expect((await model(FILE, { method: 'POST' })).status).toBe(404);
    expect((await model(FILE, { method: 'PUT', body: 'x' })).status).toBe(404);
    expect((await model(FILE, { method: 'DELETE' })).status).toBe(404);
  });

  it('never serves an object outside models/', async () => {
    await db.env.MEDIA!.delete(modelKey(FILE));
    await db.env.MEDIA!.put(FILE, BYTES);
    expect((await model(FILE)).status).toBe(404);
    expect(modelKey(FILE)).toBe(`models/${FILE}`);
    expect(MODEL_FILE.test('../secret')).toBe(false);
    expect(MODEL_FILE.test(`a/b-${SHA}.onnx`)).toBe(false);
  });

  it('is 404 with media off and 503 without a bucket', async () => {
    expect((await model(FILE, undefined, { ...db.env, MEDIA_ENABLED: 'off' })).status).toBe(404);
    expect((await model(FILE, undefined, { ...db.env, MEDIA: undefined })).status).toBe(503);
  });
});
