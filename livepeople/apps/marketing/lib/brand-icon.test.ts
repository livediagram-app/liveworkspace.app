import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { brandMarkSvg } from '@/site';

const file = (path: string) => readFileSync(fileURLToPath(new URL(`../${path}`, import.meta.url)));

describe('the icons', () => {
  it('ship the shared brand mark as app/icon.svg', () => {
    expect(file('app/icon.svg').toString().trim()).toBe(
      brandMarkSvg({ variant: 'compact', scheme: 'auto' }),
    );
  });

  it.each([
    ['public/livepeople-icon-256.png', 256],
    ['public/livepeople-icon-512.png', 512],
    ['public/email/livepeople-mark-64.png', 64],
  ])('%s is a %i pixel square', (path, size) => {
    const png = file(path);
    expect(png.subarray(1, 4).toString()).toBe('PNG');
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([size, size]);
  });
});
