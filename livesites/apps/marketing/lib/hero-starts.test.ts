import { describe, expect, it } from 'vitest';
import { seededRandom } from '@livesites/design';
import { galleryTemplates } from './template-gallery';
import {
  HERO_FAN_OPENING,
  HERO_FAN_SLOTS,
  HERO_FAN_START_SLOT,
  HERO_FAN_TEMPLATE_SLOTS,
  HERO_SEARCH_LIMIT,
  heroSearch,
  nextFanId,
  queryWords,
  shuffleFan,
  toHeroTemplate,
} from './hero-starts';

// docs/specs/019-marketing/marketing-site.md "Hero": the search's matches, and the fan's deal, over the site templates.
const TEMPLATES = galleryTemplates().map(toHeroTemplate);
const ids = (query: string, limit?: number) => heroSearch(TEMPLATES, query, limit).map((t) => t.id);

describe('heroSearch', () => {
  it('lists nothing until something is typed', () => {
    expect(heroSearch(TEMPLATES, '')).toEqual([]);
    expect(heroSearch(TEMPLATES, '  , ')).toEqual([]);
  });

  it('finds a template by its name, the kind of site it makes, or what it is for', () => {
    expect(ids('harbour')).toEqual(['bakery']);
    expect(ids('bakery')).toContain('bakery');
    expect(ids('conference')[0]).toBe('event');
    expect(ids('architecture studio')).toEqual(['architect']);
  });

  it('finds a template through its category and its search words', () => {
    expect(ids('conference')).toEqual(['event']);
    expect(ids('cv')).toEqual(['personal', 'cv']);
    expect(ids('newsletter')).toEqual(['journal', 'author']);
    expect(ids('sunday roast')).toEqual(['pub']);
    expect(ids('restaurant')).toEqual(['restaurant', 'bakery']);
  });

  it('needs every word to match, each at the start of a word', () => {
    expect(ids('bakery newsletter')).toEqual([]);
    expect(ids('akery')).toEqual([]);
    expect(ids('qqqqzzzz')).toEqual([]);
  });

  it('puts a template named by every word before one found only through its words', () => {
    // "portfolio" is the designer's title ("Designer Portfolio Website") and a search word of the others: the one
    // named by it comes first, then the rest in the catalogue's order.
    const website = ids('website', 50);
    expect(website.slice(0, 3)).toEqual(['bakery', 'restaurant', 'pub']);
    expect(ids('portfolio')).toEqual([
      'designer',
      'architect',
      'photographer',
      'illustrator',
      'personal',
    ]);
  });

  it('lists at most the limit, each template once', () => {
    expect(ids('a', 50).length).toBeLessThanOrEqual(TEMPLATES.length);
    expect(ids('website').length).toBeLessThanOrEqual(HERO_SEARCH_LIMIT);
    const all = ids('website', 50);
    expect(new Set(all).size).toBe(all.length);
  });

  it('reads a query as lower-case words', () => {
    expect(queryWords('  Bakery,  CAFE ')).toEqual(['bakery', 'cafe']);
  });
});

describe('the fan', () => {
  const POOL = TEMPLATES.map((t) => t.id);

  it('opens on a hand of site templates, one for every slot but the Blank Site’s', () => {
    expect(HERO_FAN_TEMPLATE_SLOTS).toEqual([0, 1, 3, 4]);
    expect(HERO_FAN_TEMPLATE_SLOTS).not.toContain(HERO_FAN_START_SLOT);
    expect(HERO_FAN_OPENING).toHaveLength(HERO_FAN_SLOTS - 1);
    for (const id of HERO_FAN_OPENING) expect(POOL).toContain(id);
    expect(new Set(HERO_FAN_OPENING).size).toBe(HERO_FAN_OPENING.length);
    // Fewer template slots than templates, so a swap always has another one to deal in.
    expect(HERO_FAN_TEMPLATE_SLOTS.length).toBeLessThan(POOL.length);
  });

  it('shuffles the whole pool, differently for a different random source', () => {
    const a = shuffleFan(POOL, seededRandom(1));
    const b = shuffleFan(POOL, seededRandom(2));
    expect([...a].sort()).toEqual([...POOL].sort());
    expect(a).not.toEqual(b);
    expect(shuffleFan(POOL, seededRandom(1))).toEqual(a);
  });

  it('deals the next id not already showing, wrapping round the pool', () => {
    const pool = ['journal', 'architect', 'saas'];
    expect(nextFanId(pool, ['journal'], 0)).toEqual({ id: 'architect', at: 1 });
    expect(nextFanId(pool, ['architect'], 0)).toEqual({ id: 'saas', at: 2 });
    expect(nextFanId(pool, ['architect'], 2)).toEqual({ id: 'journal', at: 0 });
  });
});
