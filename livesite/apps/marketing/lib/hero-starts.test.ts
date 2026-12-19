import { TEMPLATE_CATEGORIES } from '@livesite/templates';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { describe, expect, it } from 'vitest';
import { seededRandom } from '@livesite/design';
import { galleryTemplates } from './template-gallery';
import {
  HERO_FAN_OPENING,
  HERO_FAN_POOL,
  HERO_FAN_SLOTS,
  HERO_SEARCH_LIMIT,
  heroSearch,
  heroTemplate,
  nextFanKind,
  shuffleFan,
} from './hero-starts';

// docs/specs/019-marketing/marketing-site.md "Hero": the search's matches, and the fan's deal.
describe('heroSearch', () => {
  it('still lists a template for a query one typo away', () => {
    expect(heroSearch('wirefrme').length).toBeGreaterThan(0);
    expect(heroSearch('qqqqzzzz')).toEqual([]);
  });

  it('searches every template for each keystroke of a typo, and a long query, within a CPU budget', () => {
    const typed = ['wirefrme', ...Array.from({ length: 8 }, (_, n) => 'wirefrme'.slice(0, n + 1))];
    const ms = cpuMsOf(() => {
      for (const query of [...typed, `wirefrme ${'x'.repeat(20000)}`]) heroSearch(query);
    });
    expect(ms).toBeLessThan(cpuBudgetMs(1000));
  });

  it('lists nothing until something is typed', () => {
    expect(heroSearch('')).toEqual([]);
    expect(heroSearch('   ')).toEqual([]);
  });

  it('lists at most the limit', () => {
    expect(heroSearch('a').length).toBe(HERO_SEARCH_LIMIT);
  });

  it('puts a title match before one found only through its description or category', () => {
    // A blank desktop page is found by its search word "website" and comes first in the catalogue, but the
    // templates with Site in their title rank ahead of it.
    const kinds = heroSearch('site').map((t) => t.kind);
    expect(kinds[0]).not.toBe('blank-wireframe-browser');
    const titled = heroSearch('site', 50).map((t) => t.title.toLowerCase().includes('site'));
    // Every title match comes before every other match.
    expect(titled.indexOf(false) === -1 || titled.lastIndexOf(true) < titled.indexOf(false)).toBe(
      true,
    );
  });

  it('finds the blanks too, and through search words, as the editor does', () => {
    expect(heroSearch('blank desktop').map((t) => t.kind)).toContain('blank-wireframe-browser');
    expect(heroSearch('iphone').map((t) => t.kind)).toContain('blank-wireframe-phone');
  });

  it('never lists a template twice', () => {
    const kinds = heroSearch('blank', 50).map((t) => t.kind);
    expect(new Set(kinds).size).toBe(kinds.length);
  });
});

describe('the fan', () => {
  it('deals from every listed template but the blanks, each once, across every category', () => {
    expect(new Set(HERO_FAN_POOL).size).toBe(HERO_FAN_POOL.length);
    expect([...HERO_FAN_POOL].sort()).toEqual(
      galleryTemplates()
        .map((t) => t.kind)
        .sort(),
    );
    const categories = new Set(HERO_FAN_POOL.map((k) => heroTemplate(k).category));
    expect([...categories].sort()).toEqual(TEMPLATE_CATEGORIES.map((c) => c.id).sort());
    for (const kind of HERO_FAN_OPENING) expect(HERO_FAN_POOL).toContain(kind);
    expect(HERO_FAN_OPENING).toHaveLength(HERO_FAN_SLOTS);
    // Fewer slots than templates, so a swap always has another one to deal in.
    expect(HERO_FAN_SLOTS).toBeLessThan(HERO_FAN_POOL.length);
  });

  it('shuffles the whole pool, differently for a different random source', () => {
    const a = shuffleFan(seededRandom(1));
    const b = shuffleFan(seededRandom(2));
    expect([...a].sort()).toEqual([...HERO_FAN_POOL].sort());
    expect(a).not.toEqual(b);
    expect(shuffleFan(seededRandom(1))).toEqual(a);
  });

  it('deals the next kind not already showing, wrapping round the pool', () => {
    const pool = ['wireframe-blog', 'wireframe-portfolio', 'wireframe-website'] as const;
    expect(nextFanKind(pool, ['wireframe-blog'], 0)).toEqual({
      kind: 'wireframe-portfolio',
      at: 1,
    });
    expect(nextFanKind(pool, ['wireframe-portfolio'], 0)).toEqual({
      kind: 'wireframe-website',
      at: 2,
    });
    expect(nextFanKind(pool, ['wireframe-portfolio'], 2)).toEqual({
      kind: 'wireframe-blog',
      at: 0,
    });
  });

  it('throws for a kind the catalogue does not list', () => {
    expect(() => heroTemplate('no-such-template' as never)).toThrow();
  });
});
