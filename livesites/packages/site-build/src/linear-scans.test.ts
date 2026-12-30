// Routes, names, domains and links read by scans rather than end-anchored runs (CodeQL's polynomial-redos): the
// same answers as before, and linear on a long run of the character the old expressions retried from.
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { describe, expect, it } from 'vitest';
import { nameFrom } from './address';
import { collectionBase, internalPath } from './checks/pages';
import { normaliseHostname } from './domain';
import { filePathOf } from './site-of';

describe('scans of routes, names, domains and links', () => {
  it('writes a route to its file', () => {
    expect(filePathOf('/')).toBe('index.html');
    expect(filePathOf('//menu//')).toBe('menu/index.html');
    expect(filePathOf('/journal/winter')).toBe('journal/winter/index.html');
  });

  it('makes a name from a site name with no hyphen at either end', () => {
    expect(nameFrom('--Harbour -- Hearth--')).toBe('harbour-hearth');
    expect(nameFrom('  & co  ')).toBe('and-co');
  });

  it('drops a path, a query or a fragment from a domain', () => {
    expect(normaliseHostname('www.example.com?x=1')).toBe('www.example.com');
    expect(normaliseHostname('www.example.com#top')).toBe('www.example.com');
    expect(normaliseHostname('www.example.com:8080/a?b#c')).toBe('www.example.com');
    expect(normaliseHostname('www.example.com')).toBe('www.example.com');
  });

  it('reads a collection route and an internal link', () => {
    expect(collectionBase('/journal/[slug]')).toBe('/journal');
    expect(collectionBase('/a/[slug]/b/[slug]')).toBe('/a');
    expect(collectionBase('/menu')).toBe('/menu');
    expect(internalPath('/menu//?x=1#y')).toBe('/menu');
    expect(internalPath('/#top')).toBe('/');
    expect(internalPath('/menu')).toBe('/menu');
  });

  it('stays linear on a long run of slashes, hyphens, hashes or slugs', () => {
    const n = 50_000;
    const budget = cpuBudgetMs(50);
    expect(cpuMsOf(() => filePathOf(`/a${'/'.repeat(n)}b`))).toBeLessThan(budget);
    expect(cpuMsOf(() => nameFrom(`a${'-'.repeat(n)}b`))).toBeLessThan(budget);
    expect(cpuMsOf(() => normaliseHostname('#'.repeat(n)))).toBeLessThan(budget);
    expect(cpuMsOf(() => collectionBase('/[slug]'.repeat(n / 5)))).toBeLessThan(budget);
    expect(cpuMsOf(() => internalPath(`/a${'/'.repeat(n)}b`))).toBeLessThan(budget);
    expect(cpuMsOf(() => internalPath(`/${'?'.repeat(n)}`))).toBeLessThan(budget);
  });
});
