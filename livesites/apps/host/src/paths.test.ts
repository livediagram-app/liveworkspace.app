import { describe, expect, it } from 'vitest';

import { hostnameOf } from './hostname';
import { trimEndOf } from './paths';

describe('trimEndOf', () => {
  it('trims a long run of slashes quickly and exactly', () => {
    const long = `/a${'/'.repeat(100_000)}`;
    const t = performance.now();
    expect(trimEndOf(long, '/')).toBe('/a');
    expect(performance.now() - t).toBeLessThan(50);
    expect(trimEndOf('/'.repeat(5), '/')).toBe('');
    expect(trimEndOf('/a/b', '/')).toBe('/a/b');
  });
});

describe('hostnameOf', () => {
  const of = (host: string) => hostnameOf(new Request('https://x.example/', { headers: { host } }));
  it('drops a port and a trailing dot', () => {
    expect(of('Shop.Example:8443')).toBe('shop.example');
    expect(of('shop.example.')).toBe('shop.example');
    expect(of('[::1]:3000')).toBe('[::1]');
    expect(of('[::1]')).toBe('[::1]');
    expect(of('shop.example:')).toBe('shop.example:');
  });
  it('stays quick on a long run of digits', () => {
    const t = performance.now();
    of('1'.repeat(50_000));
    expect(performance.now() - t).toBeLessThan(50);
  });
});
