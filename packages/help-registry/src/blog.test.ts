import { describe, expect, it } from 'vitest';
import { blogOriginFor } from './blog';

describe('blogOriginFor', () => {
  it('reads the live blog from an app’s own domain, and staging’s from staging', () => {
    expect(blogOriginFor('www.livediagram.app')).toBe('https://www.liveworkspace.app');
    expect(blogOriginFor('staging.livediagram.app')).toBe('https://staging.liveworkspace.app');
  });

  it('never asks a live site from a page on this machine', () => {
    for (const host of ['localhost:3615', '127.0.0.1:3615', '[::1]:3615', 'localhost'])
      expect(blogOriginFor(host, 'https://www.liveworkspace.app')).toBeNull();
  });

  it('asks a local site the build names', () => {
    expect(blogOriginFor('localhost:3615', 'http://localhost:3000')).toBe('http://localhost:3000');
    expect(blogOriginFor('[::1]:3615', 'http://127.0.0.1:3800')).toBe('http://127.0.0.1:3800');
  });
});
