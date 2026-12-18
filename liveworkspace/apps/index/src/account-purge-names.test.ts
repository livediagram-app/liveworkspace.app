import { describe, expect, it } from 'vitest';
import { cpuBudgetMs, cpuNowMs } from '@liveworkspace/vitest-config/cpu-time';
import {
  mentionTokens,
  namesOf,
  readPurgeNames,
  scrubMentions,
  scrubThreadMentions,
} from './account-purge-names';
import { h, useHarness } from './test-support';

// A closed account's name where no id stands beside it (Work Tracker 1947): the pieces account-purge.test.ts runs
// through the door, on their own.

useHarness();

const ADA = 'user_ada';
const run = (query: string, ...args: (string | number | null)[]) =>
  h.db.sql.prepare(query).run(...args);

describe('readPurgeNames', () => {
  it('takes none, or up to eight trimmed names, once each', () => {
    expect(readPurgeNames(undefined)).toEqual([]);
    expect(readPurgeNames([' Ada ', 'Ada', 'Ada L'])).toEqual(['Ada', 'Ada L']);
    expect(readPurgeNames(null)).toBeNull();
    expect(readPurgeNames(['ok', 3])).toBeNull();
    expect(readPurgeNames(Array.from({ length: 9 }, (_, i) => `n${i}`))).toBeNull();
  });
});

describe('scrubMentions', () => {
  const tokens = mentionTokens(['Ada Lovelace', 'Al']);

  it('replaces whole mentions by name and by handle, and nothing that only starts the same', () => {
    expect(
      scrubMentions(
        '@Ada Lovelace, @ada-lovelace: see @al and @Al. Not @alice, @al-2, @Ada Lovelaces, ada@al.com or al@x',
        tokens,
      ),
    ).toBe(
      '@Deleted account, @deleted-account: see @deleted-account and @Deleted account. Not @alice, @al-2, @Ada Lovelaces, ada@al.com or al@x',
    );
  });

  it('leaves text with no mention, or nothing to look for, as it is', () => {
    expect(scrubMentions('no mention here', tokens)).toBe('no mention here');
    expect(scrubMentions('@Ada Lovelace', [])).toBe('@Ada Lovelace');
    expect(mentionTokens(['***'])).toEqual([{ text: '@***', becomes: '@Deleted account' }]);
  });

  it('stays linear on a long run of near misses', () => {
    const long = mentionTokens(['a'.repeat(120), 'b'.repeat(120)]);
    const text = `@${'a'.repeat(119)}`.repeat(2_000) + '@'.repeat(50_000);
    const started = cpuNowMs();
    expect(scrubMentions(text, long)).toBe(text);
    expect(cpuNowMs() - started).toBeLessThan(cpuBudgetMs(500));
  });
});

describe('namesOf', () => {
  it("puts the request's names first and leaves out the placeholders a closed or unnamed person reads as", async () => {
    run(
      `INSERT INTO items (id, app, kind, owner_id, scope, title, created_at, updated_at)
       VALUES ('bea-1', 'liveplanner', 'plan', 'user_bea', 'p:user_bea', 'Plan', 1, 1)`,
    );
    run(
      `INSERT INTO collab_actions (app, item_id, tab_id, element_id, action_id, element_label, name, status,
         assignee_id, assignee_name, assigner_id, assigner_name, created_at, updated_at)
       VALUES ('liveplanner', 'bea-1', 'tab', 'el', 'a1', 'Box', 'Do it', 'open', ?, 'Someone', 'user_bea', 'Bea', 1, 1),
              ('liveplanner', 'bea-1', 'tab', 'el', 'a2', 'Box', 'This', 'open', 'user_bea', 'Bea', ?, ' Ada ', 1, 1)`,
      ADA,
      ADA,
    );
    expect(await namesOf(h.db.env.INDEX_DB, ADA, ['Ada Lovelace', 'Deleted account'])).toEqual([
      'Ada Lovelace',
      'Ada',
    ]);
  });
});

describe('scrubThreadMentions', () => {
  function threads(count: number) {
    run(
      `INSERT INTO items (id, app, kind, owner_id, scope, title, created_at, updated_at)
       VALUES ('bea-1', 'liveplanner', 'plan', 'user_bea', 'p:user_bea', 'Plan', 1, 1)`,
    );
    for (let i = 0; i < count; i++) {
      run(
        `INSERT INTO collab_threads (app, item_id, tab_id, element_id, element_label, resolved, comment_count,
           latest_text, latest_author_name, first_at, latest_at)
         VALUES ('liveplanner', 'bea-1', 'tab', ?, 'Box', 0, 1, ?, 'Bea', 1, 1)`,
        `el-${i}`,
        i % 2 === 0 ? `hi @ada ${i}` : `hi ${i}`,
      );
      run(
        `INSERT INTO collab_thread_people (app, item_id, tab_id, element_id, person_id)
         VALUES ('liveplanner', 'bea-1', 'tab', ?, ?)`,
        `el-${i}`,
        ADA,
      );
    }
  }
  const texts = () =>
    (
      h.db.sql.prepare('SELECT latest_text FROM collab_threads ORDER BY element_id').all() as {
        latest_text: string;
      }[]
    ).map((r) => r.latest_text);

  it('pages through every thread they are in, rewriting only what changed', async () => {
    threads(5);
    const budget = { deadline: Date.now() + 60_000, calls: 100 };
    expect(await scrubThreadMentions(h.db.env.INDEX_DB, budget, ADA, ['Ada'], 2)).toBe(true);
    expect(texts()).toEqual([
      'hi @deleted-account 0',
      'hi 1',
      'hi @deleted-account 2',
      'hi 3',
      'hi @deleted-account 4',
    ]);
  });

  it('stops when the budget runs out, and a later pass finishes', async () => {
    threads(5);
    const db = h.db.env.INDEX_DB;
    expect(
      await scrubThreadMentions(db, { deadline: Date.now() + 60_000, calls: 1 }, ADA, ['Ada'], 2),
    ).toBe(false);
    // The first read's two threads were rewritten; the third waits.
    expect(texts().filter((t) => t.includes('@ada'))).toHaveLength(1);
    expect(
      await scrubThreadMentions(db, { deadline: Date.now() + 60_000, calls: 100 }, ADA, ['Ada'], 2),
    ).toBe(true);
    expect(texts().filter((t) => t.includes('@ada'))).toHaveLength(0);
    expect(await scrubThreadMentions(db, { deadline: 0, calls: 100 }, ADA, ['Ada'], 2)).toBe(false);
    expect(await scrubThreadMentions(db, { deadline: 0, calls: 100 }, ADA, [], 2)).toBe(true);
  });
});
