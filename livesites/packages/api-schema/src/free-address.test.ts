// A free address's shapes (docs/specs/040-publishing/hosting.md "Addresses"): its key inside, its path and URL outside.
import { cpuBudgetMs, cpuLeastMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { describe, expect, it } from 'vitest';
import {
  withoutTrailingSlashes,
  freeAddressBase,
  freeAddressKey,
  freeAddressLabel,
  freeAddressOrigin,
  freeAddressUrl,
  nameOfFreeAddressKey,
  parseFreeAddressPath,
} from './free-address';

describe('free addresses', () => {
  it('keep their subdomain-shaped key inside, and read it back', () => {
    expect(freeAddressKey('harbour', 'livesites.app')).toBe('harbour.livesites.app');
    expect(nameOfFreeAddressKey('harbour.livesites.app', 'livesites.app')).toBe('harbour');
    expect(nameOfFreeAddressKey('www.harbour.com', 'livesites.app')).toBeNull();
    expect(nameOfFreeAddressKey('a.b.livesites.app', 'livesites.app')).toBeNull();
  });

  it('are paths on the app origin, the URL with its slash and the origin without', () => {
    expect(freeAddressOrigin('https://www.livesites.app/', 'harbour')).toBe(
      'https://www.livesites.app/live/harbour',
    );
    expect(freeAddressUrl('https://www.livesites.app', 'harbour')).toBe(
      'https://www.livesites.app/live/harbour/',
    );
    expect(freeAddressBase('http://localhost:3700')).toBe('http://localhost:3700/live/');
    expect(freeAddressLabel('https://www.livesites.app/live/harbour/')).toBe(
      'livesites.app/live/harbour',
    );
    expect(freeAddressLabel('https://staging.livesites.app/live/')).toBe(
      'staging.livesites.app/live',
    );
  });

  it("read a request path, never the editor's /live/_next assets", () => {
    expect(parseFreeAddressPath('/live/harbour')).toEqual({ name: 'harbour', rest: '' });
    expect(parseFreeAddressPath('/live/harbour/')).toEqual({ name: 'harbour', rest: '/' });
    expect(parseFreeAddressPath('/live/a-2/menu/x')).toEqual({ name: 'a-2', rest: '/menu/x' });
    for (const p of [
      '/live/_next/static/a.js',
      '/live/Harbour',
      '/live/-x/',
      '/live/',
      '/live',
      '/menu',
    ])
      expect(parseFreeAddressPath(p)).toBeNull();
  });
});

describe('trailing slashes', () => {
  it('go by a scan, quickly on a long run', () => {
    expect(withoutTrailingSlashes('https://www.livesites.app///')).toBe(
      'https://www.livesites.app',
    );
    expect(withoutTrailingSlashes('///')).toBe('');
    const long = `a${'/'.repeat(100_000)}b`;
    expect(cpuLeastMsOf(() => withoutTrailingSlashes(long))).toBeLessThan(cpuBudgetMs(20));
  });
});
