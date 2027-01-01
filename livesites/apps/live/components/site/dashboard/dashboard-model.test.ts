import { describe, expect, it } from 'vitest';
import { dayPlus, type PageVisits, type SiteVisits } from '@livesites/api-schema/site-visits';
import type { SitePage } from '@livesites/design/site';
import type { PublishStatus } from '@livesites/api-schema/publish';
import { liveStatus } from '@/components/publish/publish-testing';
import {
  changeOnWords,
  changeRows,
  dayWords,
  editedPages,
  headline,
  last30,
  pageRows,
  publishingTag,
  shareWords,
  sinceWords,
  sourcesOf,
  spanOf,
} from './dashboard-model';

// docs/specs/040-publishing/site-dashboard.md "What it shows, in order" and "Comparing".
const TODAY = '2027-01-10';
const visits = (over: Partial<SiteVisits> = {}): SiteVisits => ({
  today: TODAY,
  since: null,
  days: [],
  pages: [],
  from: [],
  ...over,
});
const daily = (n: number, count: (back: number) => number) =>
  Array.from({ length: n }, (_, i) => n - 1 - i).map((back) => ({
    day: dayPlus(TODAY, -back),
    visits: count(back),
    views: count(back) * 2,
  }));
const seen = (page: string, views30: number, over: Partial<PageVisits> = {}): PageVisits => ({
  page,
  views7: 0,
  views30,
  visits7: 0,
  visits30: 0,
  from: [],
  ...over,
});
const page = (id: string, route: string, title = id): SitePage => ({ id, route, title });

describe('the last 7 and 30 days', () => {
  it('end today, each against the same number of days before', () => {
    const v = visits({
      since: dayPlus(TODAY, -59),
      days: daily(60, (b) => (b < 7 ? 12 : b < 30 ? 10 : 5)),
    });
    expect(spanOf(v, 7)).toEqual({ visits: 84, views: 168, change: 20 });
    expect(spanOf(v, 30)).toMatchObject({ visits: 314, change: 109 });
  });

  it('say no change until both spans have been counted, or with nothing before', () => {
    const short = visits({ since: dayPlus(TODAY, -12), days: daily(13, () => 3) });
    expect(spanOf(short, 7).change).toBeNull();
    const enough = visits({ since: dayPlus(TODAY, -13), days: daily(14, () => 3) });
    expect(spanOf(enough, 7).change).toBe(0);
    expect(spanOf(enough, 30).change).toBeNull();
    const quiet = visits({
      since: dayPlus(TODAY, -40),
      days: [
        { day: dayPlus(TODAY, -40), views: 1, visits: 1 },
        { day: TODAY, views: 2, visits: 2 },
      ],
    });
    expect(spanOf(quiet, 7)).toMatchObject({ visits: 2, change: null });
  });

  it('are worded', () => {
    expect(changeOnWords(18, 7)).toBe('+18% on the 7 before');
    expect(changeOnWords(-4, 30)).toBe('−4% on the 30 before');
    expect(changeOnWords(0, 7)).toBe('Same as the 7 before');
  });

  it('draw every day, one with nothing counted as none', () => {
    const line = last30(visits({ days: [{ day: '2027-01-01', views: 3, visits: 2 }] }));
    expect(line).toHaveLength(30);
    expect(line[0]!.day).toBe('2026-12-12');
    expect(line.at(-1)).toEqual({ day: TODAY, views: 0, visits: 0 });
    expect(line.find((d) => d.day === '2027-01-01')!.visits).toBe(2);
  });

  it('name a day, with its year when it is another', () => {
    expect(dayWords('2027-01-03', TODAY)).toBe('3 January');
    expect(dayWords('2026-10-12', TODAY)).toBe('12 October 2026');
    expect(sinceWords(visits({ since: '2026-10-12' }))).toMatch(
      /^Counted since 12 October 2026\. A visit is/,
    );
    expect(sinceWords(visits())).toMatch(/^A visit is one arrival/);
  });
});

describe('where visits came from', () => {
  it('names each website, and what named none', () => {
    expect(
      sourcesOf(
        [
          { name: 'google.com', visits: 30 },
          { name: 'news.example', visits: 10 },
        ],
        100,
      ).map((s) => [s.name, s.visits, s.share]),
    ).toEqual([
      ['Typed In or Unknown', 60, 0.6],
      ['google.com', 30, 0.3],
      ['news.example', 10, 0.1],
    ]);
    expect(sourcesOf([], 0)).toEqual([]);
  });

  it('puts the rest together in the last row, adding up to every visit', () => {
    const from = [
      ...Array.from({ length: 9 }, (_, i) => ({ name: `s${i}.example`, visits: 9 - i })),
      { name: '', visits: 5 },
    ];
    const rows = sourcesOf(from, 50);
    expect(rows).toHaveLength(6);
    expect(rows.at(-1)!.name).toBe('Other Websites');
    expect(rows.reduce((n, r) => n + r.visits, 0)).toBe(50);
  });

  it('words a share', () =>
    expect([0.424, 0.004, 1].map(shareWords)).toEqual(['42%', '<1%', '100%']));
});

describe('the pages', () => {
  const site = {
    pages: [
      page('home', '/'),
      page('journal', '/journal'),
      page('post', '/journal/[slug]'),
      page('menu', '/menu'),
    ],
  };
  it('are most viewed first, a collection holding its posts, and old addresses apart', () => {
    const { rows, elsewhere } = pageRows(
      site,
      visits({
        pages: [
          seen('/menu', 50, { visits30: 9, from: [{ name: 'a.example', visits: 2 }] }),
          seen('/journal/one', 30, { from: [{ name: 'a.example', visits: 1 }] }),
          seen('/journal/two', 40, {
            from: [
              { name: 'a.example', visits: 2 },
              { name: 'b.example', visits: 1 },
            ],
          }),
          seen('/', 20),
          seen('/journal', 5),
          seen('/old', 7),
        ],
      }),
    );
    expect(rows.map((r) => [r.page.id, r.views30])).toEqual([
      ['post', 70],
      ['menu', 50],
      ['home', 20],
      ['journal', 5],
    ]);
    expect(rows[0]!.from).toEqual([
      { name: 'a.example', visits: 3 },
      { name: 'b.example', visits: 1 },
    ]);
    expect(elsewhere).toBe(7);
  });
  it("keep the site's order with nothing counted", () =>
    expect(pageRows(site, null).rows.map((r) => r.page.id)).toEqual([
      'home',
      'journal',
      'post',
      'menu',
    ]));
});

describe('where the site stands', () => {
  const at = (over: Partial<PublishStatus>) => liveStatus(over);
  it('is said in one line and one tag', () => {
    expect(headline(at({ changes: 3 }), 'Bakery', false)).toBe('3 changes are waiting');
    expect(headline(at({ changes: 1 }), 'Bakery', false)).toBe('1 change is waiting');
    expect(headline(at({ changes: 0 }), 'Bakery', false)).toBe('Your site is live and up to date');
    expect(headline(at({ state: 'never' }), 'Bakery', false)).toBe('Put Bakery on the web');
    expect(headline(at({ state: 'never' }), ' ', false)).toBe('Put your site on the web');
    expect(headline(at({}), 'Bakery', true)).toBe('Going live now');
    for (const state of ['unpublished', 'suspended', 'taken-down'] as const)
      expect(headline(at({ state }), 'Bakery', false)).toMatch(/^Your site (is|was) /);
    expect(publishingTag(null)).toBeNull();
    expect(publishingTag(at({ changes: 3 }))).toEqual({ words: '3 Changes', tone: 'pending' });
    expect(publishingTag(at({ changes: 0 }))).toEqual({ words: 'Live', tone: 'live' });
    expect(publishingTag(at({ state: 'never' }))!.words).toBe('Not Live');
    expect(publishingTag(at({ state: 'suspended' }))!.words).toBe('On Hold');
    expect(publishingTag(at({ state: 'taken-down' }))!.words).toBe('Taken Down');
  });
});

describe('what has changed', () => {
  it('names each page or part and what changed of it', () => {
    const rows = changeRows(
      [
        { kind: 'page', pageId: 'menu', title: 'Menu', change: 'edited' },
        { kind: 'page', pageId: 'new', title: 'Visit', change: 'added' },
        { kind: 'page', pageId: 'gone', title: null, change: 'removed' },
        { kind: 'theme', parts: ['colours', 'type', 'shape'] },
        { kind: 'theme', parts: [] },
        { kind: 'header' },
        { kind: 'settings' },
        { kind: 'badge' },
      ],
      [{ key: 'k', name: 'Journal' }],
    );
    expect(rows.map((r) => `${r.name}: ${r.what}`)).toEqual([
      'Menu: Page edited',
      'Visit: New page',
      'A page: Page removed',
      'Theme: Colours, fonts and shapes changed',
      'Theme: Look changed',
      'Header: On every page',
      'Settings: Name, pictures or page order',
      'Built with livesites: Shown or hidden',
      'Journal: Connected content changed',
    ]);
    expect(rows[2]!.picture).toEqual({ kind: 'glyph' });
    expect([
      ...editedPages([
        { kind: 'page', pageId: 'a', title: 'A', change: 'edited' },
        { kind: 'page', pageId: 'b', title: null, change: 'removed' },
        { kind: 'footer' },
      ]),
    ]).toEqual(['a']);
  });
});
