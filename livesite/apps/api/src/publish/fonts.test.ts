import { describe, expect, it } from 'vitest';
import { sqliteD1 } from '../test-sqlite-d1';
import { ensureFonts, parseFontCss } from './fonts';
import { ensurePublishSchema } from './publish-schema';
import { fontsFetch, memoryBucket } from './testing';

describe('fonts', () => {
  it('reads the faces and their subsets from a Google Fonts stylesheet', async () => {
    const { fetch } = fontsFetch();
    const css = await (await fetch('https://fonts.googleapis.com/css2?family=Inter')).text();
    const faces = parseFontCss(css);
    expect(faces.map((f) => [f.subset, f.family, f.weight])).toEqual([
      ['cyrillic', 'Inter', 400],
      ['latin-ext', 'Inter', 400],
      ['latin', 'Inter', 400],
      ['latin', 'Inter', 700],
      ['latin', 'Fraunces', 400],
    ]);
    expect(faces[2]).toMatchObject({
      url: 'https://fonts.gstatic.com/s/inter/latin.woff2',
      unicodeRange: 'U+0000-00FF',
    });
  });

  it('stores each latin file once and remembers the answer', async () => {
    const { env } = sqliteD1();
    await ensurePublishSchema(env.DESIGN_DB);
    const { bucket, objects } = memoryBucket();
    const { fetch, calls } = fontsFetch();
    const href = 'https://fonts.googleapis.com/css2?family=Inter';
    const first = await ensureFonts(env.DESIGN_DB, bucket, href, fetch);
    expect(first.reached).toBe(true);
    expect(first.fonts.map((f) => [f.family, f.weight])).toEqual([
      ['Inter', 400],
      ['Inter', 400],
      ['Inter', 700],
      ['Fraunces', 400],
    ]);
    // Three distinct files: latin-ext, latin (both weights share it), Fraunces; never cyrillic.
    expect([...objects.keys()].filter((k) => k.startsWith('fonts/'))).toHaveLength(3);
    expect(calls.some((c) => c.includes('cyr'))).toBe(false);
    const before = calls.length;
    expect(await ensureFonts(env.DESIGN_DB, bucket, href, fetch)).toEqual(first);
    expect(calls.length).toBe(before);
  });

  it('answers none, and says so, when Google Fonts is out of reach', async () => {
    const { env } = sqliteD1();
    await ensurePublishSchema(env.DESIGN_DB);
    const { bucket } = memoryBucket();
    const down = (async () => {
      throw new Error('offline');
    }) as unknown as typeof fetch;
    expect(
      await ensureFonts(
        env.DESIGN_DB,
        bucket,
        'https://fonts.googleapis.com/css2?family=Inter',
        down,
      ),
    ).toEqual({
      fonts: [],
      reached: false,
    });
  });
});
