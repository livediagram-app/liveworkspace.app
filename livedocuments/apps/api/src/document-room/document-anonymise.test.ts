import { describe, expect, it } from 'vitest';
import { recordReaderOpen } from '../reader-insights/reader-store';
import { sqliteD1 } from '../test-sqlite-d1';
import { anonymiseDocument } from './document-anonymise';

// A closed account's opens in Reader Insights (docs/specs/012-collaboration/reader-insights.md "Keeping"): the numbers
// stay, and nothing of the reader does.
describe('anonymiseDocument, the readers', () => {
  it('keeps their opens as one anonymous reader, and names nobody', async () => {
    const db = sqliteD1();
    const read = (view: string, person: string) =>
      recordReaderOpen(
        db.env,
        {
          view,
          kind: 'named',
          person,
          readerKey: null,
          pages: [{ tab: 't1', page: 'p1', ms: 2500 }],
          ended: false,
          longer: true,
        },
        1_000,
      );
    await read('rv_1', 'user_ada');
    await read('rv_2', 'user_ada');
    await read('rv_3', 'user_bo');

    await anonymiseDocument(db.env, 'd1', 'user_ada');

    const views = db.sql
      .prepare('SELECT id, kind, person, reader_key FROM reader_views ORDER BY id')
      .all() as { id: string; kind: string; person: string | null; reader_key: string | null }[];
    expect(views.map((v) => [v.id, v.kind, v.person])).toEqual([
      ['rv_1', 'anonymous', null],
      ['rv_2', 'anonymous', null],
      ['rv_3', 'named', 'user_bo'],
    ]);
    expect(views[0]!.reader_key).toMatch(/^[0-9a-f]{32}$/);
    expect(views[1]!.reader_key).toBe(views[0]!.reader_key);
    expect(db.sql.prepare('SELECT COUNT(*) AS n FROM reader_view_pages').get()).toEqual({ n: 3 });
    expect(await anonymiseDocument(db.env, 'd1', 'user_ada')).toBe(0);
  });
});
