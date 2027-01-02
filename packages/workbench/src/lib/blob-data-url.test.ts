// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { blobToDataUrl, dataUrlToFile } from './blob-data-url';

describe('blobToDataUrl', () => {
  it('reads a blob’s bytes as a data URL of its type', async () => {
    const url = await blobToDataUrl(new Blob(['GIF'], { type: 'image/gif' }));
    expect(url).toBe('data:image/gif;base64,R0lG');
  });
});

describe('dataUrlToFile', () => {
  it('decodes a base64 data URL into a typed, named File', async () => {
    const file = dataUrlToFile('data:image/gif;base64,R0lG', 'logo')!;
    expect(file.type).toBe('image/gif');
    expect(file.name).toBe('logo');
    expect(await blobToDataUrl(file)).toBe('data:image/gif;base64,R0lG');
  });

  it('rejects non-base64 / malformed data URLs', () => {
    expect(dataUrlToFile('data:image/png,notbase64')).toBeNull();
    expect(dataUrlToFile('img_abc')).toBeNull();
    expect(dataUrlToFile('data:image/png;base64,!!!not-b64!!!')).toBeNull();
  });
});
