import { describe, expect, it } from 'vitest';
import { dayOf, dayPlus, type PageCount } from '@livesites/api-schema/site-visits';
import { testVisits } from './testing';
import { PAGES_A_DAY, readPageCount, REFERRERS_A_DAY } from './visit-store';

// docs/specs/040-publishing/site-dashboard.md "What is kept", under a pinned clock.
const NOW = Date.UTC(2026, 11, 31, 12);
const DAY = 24 * 60 * 60 * 1000;
const count = (over: Partial<PageCount> = {}): PageCount => ({
  day: '2026-12-31',
  page: '/',
  views: 1,
  visits: 1,
  from: {},
  ...over,
});
function at(now = NOW) {
  let t = now;
  return { ...testVisits(() => t), go: (ms: number) => void (t += ms) };
}

describe('a batch from the host', () => {
  it('is read strictly, so nothing else is ever kept', () => {
    const read = (over: object) => readPageCount({ ...count(), ...over }, '2026-12-31');
    expect(read({})).toEqual(count());
    for (const bad of [
      { day: '2026-12-29' },
      { day: '2027-01-02' },
      { day: 'today' },
      { page: 'menu' },
      { page: `/${'a'.repeat(200)}` },
      { page: 7 },
      { views: 0 },
      { views: 1.5 },
      { views: 1, visits: 2 },
      { visits: -1 },
      { views: 1e9 },
    ])
      expect(read(bad)).toBeNull();
    expect(readPageCount(null, '2026-12-31')).toBeNull();
    // A name that is not a website's is dropped, and so are names that add up to more than the visits.
    expect(
      read({ visits: 1, from: { 'https://a.example/x?y': 1, '10.0.0.1': 1, 'ok.example': 1 } })!
        .from,
    ).toEqual({ 'ok.example': 1 });
    expect(read({ visits: 1, from: { 'a.example': 1, 'b.example': 1 } })!.from).toEqual({});
  });
});

describe('the totals', () => {
  it('add up by day, page and website', () => {
    const t = at();
    t.store.record([count({ views: 3, visits: 2, from: { 'google.com': 1 } })]);
    t.store.record([
      count({ views: 2, visits: 1, from: { 'google.com': 1 } }),
      count({ page: '/menu' }),
      'junk',
    ]);
    expect(t.rows('SELECT * FROM visit_pages ORDER BY page')).toEqual([
      { day: '2026-12-31', page: '/', views: 5, visits: 3 },
      { day: '2026-12-31', page: '/menu', views: 1, visits: 1 },
    ]);
    expect(t.rows('SELECT * FROM visit_referrers')).toEqual([
      { day: '2026-12-31', page: '/', name: 'google.com', visits: 2 },
    ]);
  });

  it('read as the last 7 and 30 days, ending today', () => {
    const t = at(NOW - 59 * DAY);
    for (let i = 0; i < 60; i++) {
      t.store.record([count({ day: dayOf(NOW - (59 - i) * DAY), from: { 'news.example': 1 } })]);
      t.go(DAY);
    }
    t.go(-DAY);
    const read = t.store.read();
    expect(read).toMatchObject({ today: '2026-12-31', since: '2026-11-02' });
    expect(read.days).toHaveLength(60);
    expect(read.pages).toEqual([
      {
        page: '/',
        views30: 30,
        visits30: 30,
        views7: 7,
        visits7: 7,
        from: [{ name: 'news.example', visits: 30 }],
      },
    ]);
    expect(read.from).toEqual([{ name: 'news.example', visits: 30 }]);
  });

  it('say nothing was counted', () =>
    expect(at().store.read()).toEqual({
      today: '2026-12-31',
      since: null,
      days: [],
      pages: [],
      from: [],
    }));

  it('keep 400 days and drop the rest', () => {
    const t = at(NOW - 400 * DAY);
    t.store.record([count({ day: dayOf(NOW - 400 * DAY), from: { 'old.example': 1 } })]);
    t.go(DAY);
    t.store.record([count({ day: dayOf(NOW - 399 * DAY) })]);
    t.go(399 * DAY);
    t.store.record([count()]);
    expect(t.rows('SELECT day FROM visit_pages ORDER BY day')).toEqual([
      { day: dayPlus('2026-12-31', -399) },
      { day: '2026-12-31' },
    ]);
    expect(t.rows('SELECT * FROM visit_referrers')).toEqual([]);
  });

  it('keep at most 100 websites a day, the rest together', () => {
    const t = at();
    const from = Object.fromEntries(
      Array.from({ length: REFERRERS_A_DAY + 50 }, (_, i) => [`s${i}.example`, 1]),
    );
    t.store.record([count({ views: 200, visits: 200, from })]);
    // One already known is still counted by name, on any page.
    t.store.record([count({ page: '/menu', from: { 's1.example': 1 } })]);
    const names = t.rows<{ n: number }>(
      "SELECT COUNT(DISTINCT name) AS n FROM visit_referrers WHERE name <> ''",
    );
    expect(names[0]!.n).toBe(REFERRERS_A_DAY);
    expect(t.rows("SELECT SUM(visits) AS n FROM visit_referrers WHERE name = ''")).toEqual([
      { n: 50 },
    ]);
    expect(t.rows("SELECT visits FROM visit_referrers WHERE page = '/menu'")).toEqual([
      { visits: 1 },
    ]);
    const read = t.store.read();
    expect(read.from).toHaveLength(21);
    expect(read.from.at(-1)).toEqual({ name: '', visits: 50 + 100 - 20 + 0 });
    expect(read.pages[0]!.from).toHaveLength(6);
  });

  it('keep at most 1,000 pages a day', () => {
    const t = at();
    t.store.record(Array.from({ length: PAGES_A_DAY + 20 }, (_, i) => count({ page: `/p${i}` })));
    t.store.record([count({ page: '/p1' })]);
    expect(t.rows('SELECT COUNT(*) AS n FROM visit_pages')).toEqual([{ n: PAGES_A_DAY }]);
    expect(t.rows("SELECT views FROM visit_pages WHERE page = '/p1'")).toEqual([{ views: 2 }]);
  });

  it('take a handful of writes for a thousand views', () => {
    const t = at();
    t.store.record([count({ views: 1000, visits: 400, from: { 'a.example': 300 } })]);
    expect(t.writes()).toBe(2);
  });
});

describe("a Contact form's answers", () => {
  it('are a number, and what each person has seen of it', () => {
    const t = at();
    t.store.noteAnswer('s1');
    t.store.noteAnswer('s1');
    expect(t.store.answers('ana')).toEqual(new Map([['s1', { total: 2, seen: 0 }]]));
    t.store.markSeen('ana', 's1');
    t.store.markSeen('ana', 'nothing');
    t.store.noteAnswer('s1');
    expect(t.store.answers('ana').get('s1')).toEqual({ total: 3, seen: 2 });
    expect(t.store.answers('bo').get('s1')).toEqual({ total: 3, seen: 0 });
    t.store.markSeen('ana', 's1');
    expect(t.store.answers('ana').get('s1')).toEqual({ total: 3, seen: 3 });
    t.store.forgetPeople(['ana']);
    expect(t.rows('SELECT * FROM answers_seen')).toEqual([]);
  });
});

describe('Download Your Data', () => {
  it('has the counts as two tables a spreadsheet can open safely', () => {
    const t = at();
    expect(t.store.tables()).toEqual([]);
    t.store.record([
      count({ page: '/a"b', views: 2, visits: 2, from: { '-x.example': 1, '': 1 } }),
    ]);
    const [visits, from] = t.store.tables();
    expect(visits).toEqual({
      name: 'Visits',
      kind: 'sheet',
      csv: '"Day","Page","Views","Visits"\r\n"2026-12-31","/a""b","2","2"\r\n',
    });
    expect(from!.csv).toContain('"Other Websites","1"');
    expect(from!.csv).toContain(`"'-x.example","1"`);
  });
});
