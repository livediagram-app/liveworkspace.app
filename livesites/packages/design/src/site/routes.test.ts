// Routes tidied and slugs made by a scan of their ends (routes.ts `trimEdges`), not by `/^-+|-+$/`.
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { describe, expect, it } from 'vitest';
import { slugify, tidyRoute, trimEdges, trimEnd, trimStart } from './routes';

describe('trimming a character from the ends', () => {
  it('drops each run of it at either end, and only there', () => {
    expect(trimStart('--a-b--', '-')).toBe('a-b--');
    expect(trimEnd('--a-b--', '-')).toBe('--a-b');
    expect(trimEdges('//a/b//', '/')).toBe('a/b');
    expect(trimEdges('----', '-')).toBe('');
    expect(trimEdges('', '-')).toBe('');
  });

  it('makes slugs and routes as before', () => {
    expect(slugify('  -- Our Story! --  ')).toBe('our-story');
    expect(slugify('Café & Bar')).toBe('cafe-and-bar');
    expect(slugify(`${'a'.repeat(39)} b`)).toBe('a'.repeat(39));
    expect(slugify('!!!')).toBe('');
    expect(tidyRoute('Menu//Drinks///')).toBe('/menu/drinks');
    expect(tidyRoute('/')).toBe('/');
  });

  it('stays linear on a long run of the character', () => {
    const hyphens = `${'-'.repeat(50_000)}a`;
    const slashes = `a${'/'.repeat(50_000)}b`;
    expect(cpuMsOf(() => slugify(hyphens))).toBeLessThan(cpuBudgetMs(50));
    expect(cpuMsOf(() => tidyRoute(slashes))).toBeLessThan(cpuBudgetMs(50));
    expect(cpuMsOf(() => trimEdges(`a${'-'.repeat(50_000)}b`, '-'))).toBeLessThan(cpuBudgetMs(50));
  });
});
