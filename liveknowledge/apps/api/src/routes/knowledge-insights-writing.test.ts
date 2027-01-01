import { beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('../person/profiles', () => import('../test-profiles'));
import { cpuBudgetMs, cpuMsOfAsync } from '@liveworkspace/vitest-config/cpu-time';
import { ACTIVITY_ROWS_MAX, type KnowledgeOverviewResponse } from '@liveknowledge/api-schema';
import { clearTestProfiles, setTestProfile } from '../test-profiles';
import {
  dailyEditsRead,
  editsTrend,
  oneWriterRead,
  topWritersRead,
} from '../knowledge/insights-writing';
import { knowledgeKit, page, type Kit, type Who } from './knowledge-test-kit';

// Insights' writing (docs/specs/030-knowledgebase/insights.md "Edits Over 14 Days", "Top Contributors and Pages With
// One Writer"; Work Tracker 1699, 1700): in the overview's one read, for every role that sees Insights, with no account
// id on the wire.

const DAY = 86_400_000;
let kit: Kit;
beforeEach(async () => {
  clearTestProfiles();
  kit = await knowledgeKit();
  await overview();
});

async function overview(who: Who = 'editor') {
  return (
    await kit.call(who, 'GET', '/api/documents/kb/knowledge')
  ).json<KnowledgeOverviewResponse>();
}

const activity = (
  k: Kit,
  {
    tab = 'deploys',
    kind = 'saved',
    agent = '',
    count = 1,
    at,
  }: Partial<{
    tab: string;
    kind: string;
    agent: string;
    count: number;
  }> & { at: number },
) =>
  k.db.sql
    .prepare(
      `INSERT INTO page_activity (tab, tab_name, kind, actor_id, actor_name, agent, count, first_at, at)
       VALUES (?, '', ?, 'user_o', '', ?, ?, ?, ?)`,
    )
    .run(tab, kind, agent, count, at, at);

const editor = (k: Kit, tab: string, by: string, lastAt: number, agent: string | null = null) =>
  k.db.sql
    .prepare(
      `INSERT INTO page_editors (tab, who, by, kind, agent, first_at, last_at) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(tab, agent ? `ai:${agent}` : by, by, agent ? 'ai' : 'human', agent, lastAt, lastAt);

describe('Edits Over 14 Days', () => {
  it('sums each row’s count by day, people and agents apart, saves alone, the 14 days filled', async () => {
    kit.db.sql.exec('DELETE FROM page_activity');
    const now = Date.now();
    activity(kit, { at: now, count: 3 });
    activity(kit, { at: now, count: 2, agent: 'Claude' });
    activity(kit, { at: now - DAY, count: 4 });
    // Not an edit, and past the window.
    activity(kit, { at: now, kind: 'verified', count: 9 });
    activity(kit, { at: now - 20 * DAY, count: 7 });
    // A page deleted to the Trash keeps its rows (the log has no join): still counted.
    activity(kit, { at: now, tab: 'trashed-page', count: 1 });
    for (const who of ['editor', 'participant', 'viewer'] as const) {
      const { edits } = await overview(who);
      expect(edits!.days).toHaveLength(14);
      expect(edits!.days.at(-1)).toMatchObject({ people: 4, agents: 2 });
      expect(edits!.days.at(-2)).toMatchObject({ people: 4, agents: 0 });
      expect(edits!.days.slice(0, -2).every((d) => d.people + d.agents === 0)).toBe(true);
      expect(edits!.keptSince).toBeUndefined();
    }
  });

  it('says the first day kept when the log is full and holds fewer than 14 days', async () => {
    const now = Date.UTC(2026, 11, 11, 12);
    const rows = await (async () => {
      kit.db.sql.exec('DELETE FROM page_activity');
      kit.db.sql.exec('BEGIN');
      for (let at = 0; at < ACTIVITY_ROWS_MAX; at++)
        activity(kit, { at: now - 7 * DAY + at * 1000, tab: `p${at % 5}` });
      kit.db.sql.exec('COMMIT');
      return dailyEditsRead(kit.db.env, now);
    })();
    const trend = editsTrend(rows, now);
    expect(trend.keptSince).toBe('2026-12-04');
    expect(trend.days.reduce((sum, d) => sum + d.people, 0)).toBe(ACTIVITY_ROWS_MAX);
    // Not full: nothing to say, whatever its oldest.
    expect(
      editsTrend(
        rows.map((r) => ({ ...r, kept: 10 })),
        now,
      ).keptSince,
    ).toBeUndefined();
    // Full, but holding the whole window: nothing to say.
    expect(
      editsTrend(
        rows.map((r) => ({ ...r, oldest: now - 20 * DAY })),
        now,
      ).keptSince,
    ).toBeUndefined();
    expect(editsTrend([], now)).toEqual({ days: expect.any(Array) });
  });
});

describe('Top Contributors', () => {
  it('ranks writers by pages written in 90 days, agents for their person, no account id', async () => {
    kit.db.sql.exec('DELETE FROM page_editors');
    setTestProfile('user_o', 'Thomas Owner');
    setTestProfile('user_p', 'Priya Raman');
    const now = Date.now();
    editor(kit, 'deploys', 'user_o', now - DAY);
    editor(kit, 'rollbacks', 'user_o', now - 2 * DAY);
    editor(kit, 'holidays', 'user_o', now - 100 * DAY);
    editor(kit, 'deploys', 'user_p', now, 'Claude Code');
    editor(kit, 'holidays', 'user_p', now - 3 * DAY);
    // A page no longer in the knowledgebase is not counted.
    editor(kit, 'gone', 'user_p', now - 3 * DAY);
    editor(kit, 'rollbacks', 'user_gone', now - 5 * DAY);
    for (const who of ['editor', 'participant', 'viewer'] as const) {
      const { writers } = await overview(who);
      expect(writers).toEqual([
        { person: { name: 'Thomas Owner', color: '#0ea5e9' }, pages: 2, lastAt: now - DAY },
        {
          agent: 'Claude Code',
          person: { name: 'Priya Raman', color: '#0ea5e9' },
          pages: 1,
          lastAt: now,
        },
        { person: { name: 'Priya Raman', color: '#0ea5e9' }, pages: 1, lastAt: now - 3 * DAY },
        { pages: 1, lastAt: now - 5 * DAY },
      ]);
      expect(JSON.stringify(writers)).not.toContain('user_');
    }
  });

  it('counts a guest once by who they are, not by the name their row shows, and sends no id', async () => {
    kit.db.sql.exec('DELETE FROM page_editors');
    setTestProfile('guest_1', 'Sam Twin');
    setTestProfile('guest_2', 'Sam Twin');
    const saved = kit.db.sql.prepare(
      `INSERT INTO page_editors (tab, who, by, kind, agent, first_at, last_at)
       VALUES (?, ?, 'guest:Sam Twin (Guest)', 'human', NULL, ?, ?)`,
    );
    const now = Date.now();
    saved.run('deploys', 'guest_1', now, now);
    saved.run('rollbacks', 'guest_1', now - 1, now - 1);
    saved.run('deploys', 'guest_2', now - 2, now - 2);
    const sam = { name: 'Sam Twin', color: '#0ea5e9' };
    const { writers, oneWriter } = await overview();
    expect(writers).toEqual([
      { person: sam, pages: 2, lastAt: now },
      { person: sam, pages: 1, lastAt: now - 2 },
    ]);
    expect(oneWriter!.pages).toMatchObject([{ tab: 'rollbacks', writer: sam }]);
    expect(JSON.stringify({ writers, oneWriter })).not.toContain('guest_');
  });

  it('answers none with no writers', async () => {
    kit.db.sql.exec('DELETE FROM page_editors');
    expect((await overview()).writers).toEqual([]);
    expect((await overview()).oneWriter).toEqual({ pages: [], total: 0 });
  });
});

describe('Pages With One Writer', () => {
  it('lists pages one person alone wrote, agents no second writer, the longest untouched first', async () => {
    kit.db.sql.exec('DELETE FROM page_editors');
    setTestProfile('user_o', 'Thomas Owner');
    // Deploys: one person and an agent: one writer.
    editor(kit, 'deploys', 'user_o', 500);
    editor(kit, 'deploys', 'user_o', 900, 'Claude Code');
    // Rollbacks: two people.
    editor(kit, 'rollbacks', 'user_o', 100);
    editor(kit, 'rollbacks', 'user_p', 200);
    // Holidays: one person with no name kept.
    editor(kit, 'holidays', 'user_x', 300);
    // Only an agent: nobody's.
    editor(kit, 'start', 'user_o', 50, 'Cursor');
    const { oneWriter } = await overview('viewer');
    expect(oneWriter).toEqual({
      total: 2,
      pages: [
        { tab: 'holidays', title: 'Holidays', lastAt: 300 },
        {
          tab: 'deploys',
          title: 'Deploys',
          writer: { name: 'Thomas Owner', color: '#0ea5e9' },
          lastAt: 900,
        },
      ],
    });
  });
});

describe('at 500 pages', () => {
  it('reads edits and writers in one statement each, within budget', async () => {
    const many = Array.from({ length: 500 }, (_, at) => page(`p${at}`, `Page ${at}`, []));
    const big = await knowledgeKit({}, many);
    await big.call('editor', 'GET', '/api/documents/kb/knowledge');
    const now = Date.now();
    big.db.sql.exec('DELETE FROM page_editors');
    big.db.sql.exec('BEGIN');
    for (let at = 0; at < 500; at++) {
      editor(big, `p${at}`, `user_${at % 40}`, now - at * 1000);
      editor(big, `p${at}`, `user_${at % 40}`, now - at * 1000, 'Claude Code');
    }
    for (let at = 0; at < ACTIVITY_ROWS_MAX; at++)
      activity(big, { tab: `p${at % 500}`, at: now - at * 60_000, agent: at % 3 ? '' : 'Claude' });
    big.db.sql.exec('COMMIT');
    const prepare = vi.spyOn(big.db.env.DOCUMENT_DB, 'prepare');
    let one: Awaited<ReturnType<typeof oneWriterRead>> = [];
    const spent = await cpuMsOfAsync(async () => {
      await dailyEditsRead(big.db.env, now);
      await topWritersRead(big.db.env, 'kb', now);
      one = await oneWriterRead(big.db.env, 'kb');
    });
    console.info('[insights] writing at 500 pages in', spent.toFixed(1), 'ms CPU');
    expect(prepare).toHaveBeenCalledTimes(3);
    expect(one).toHaveLength(10);
    expect(one[0]!.total).toBe(500);
    expect(spent).toBeLessThan(cpuBudgetMs(150));
  });
});
