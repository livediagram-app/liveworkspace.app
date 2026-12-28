import { describe, expect, it } from 'vitest';
import { readTextFile } from './read-text-file';

describe('readTextFile', () => {
  it.each([
    ['UTF-8', [...new TextEncoder().encode('Café;£3')]],
    ['UTF-8 with its mark', [0xef, 0xbb, 0xbf, ...new TextEncoder().encode('Café;£3')]],
    ['Windows-1252', [0x43, 0x61, 0x66, 0xe9, 0x3b, 0xa3, 0x33]],
    ['UTF-16 LE', [0xff, 0xfe, ...[...'Café;£3'].flatMap((c) => [c.charCodeAt(0), 0])]],
    ['UTF-16 BE', [0xfe, 0xff, ...[...'Café;£3'].flatMap((c) => [0, c.charCodeAt(0)])]],
  ])('reads %s', async (_name, bytes) => {
    expect(await readTextFile(new Blob([new Uint8Array(bytes)]))).toBe('Café;£3');
  });
});
