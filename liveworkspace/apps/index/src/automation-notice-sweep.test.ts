// Automation messages end when the Inbox stops showing them (one-explorer-contracts.md "Inbox", Automations): the daily
// run deletes those past 30 days and nothing else.
import type { InboxResponse } from '@liveworkspace/index-client';
import { describe, expect, it, vi } from 'vitest';
import { cpuBudgetMs, cpuMsOfAsync } from '@liveworkspace/vitest-config/cpu-time';
import {
  AUTOMATION_NOTICE_DAYS,
  LAPSED_NOTICES_SQL,
  NOTICE_SWEEP_CHUNK,
  NOTICE_SWEEP_ROUNDS,
  sweepAutomationNotices,
} from './automation-step-notices';
import worker from './index';
import { body, call, h, makeItem, person, useHarness } from './test-support';

useHarness();

const NOW = Date.UTC(2027, 0, 2, 4, 23);
const KEPT_MS = AUTOMATION_NOTICE_DAYS * 86_400_000;
const CUT = NOW - KEPT_MS;

const run = (query: string, ...args: (string | number | null)[]) =>
  h.db.sql.prepare(query).run(...args);
const ids = (table = 'automation_notices', column = 'id') =>
  (
    h.db.sql.prepare(`SELECT ${column} AS id FROM ${table} ORDER BY 1`).all() as { id: string }[]
  ).map((r) => r.id);

const notice = (id: string, at: number, { to = 'user_b', item = 'plan-1' } = {}) =>
  run(
    `INSERT INTO automation_notices (id, person_id, app, item_id, rule, text, at)
     VALUES (?, ?, 'liveplanner', ?, 'Weekly Check', 'Look', ?)`,
    id,
    to,
    item,
    at,
  );

async function plan() {
  const ada = await person('user_a');
  const made = await makeItem(ada.auth);
  return { ada, id: made.id };
}

describe('sweepAutomationNotices', () => {
  it('deletes the messages past 30 days and keeps the rest, to the millisecond', async () => {
    const { id: item } = await plan();
    notice('an:old', CUT - 1, { item });
    notice('an:edge', CUT, { item });
    notice('an:new', NOW, { item });
    expect(await sweepAutomationNotices(h.db.env, NOW)).toEqual({ deleted: 1, more: false });
    expect(ids()).toEqual(['an:edge', 'an:new']);
    expect(await sweepAutomationNotices(h.db.env, NOW)).toEqual({ deleted: 0, more: false });
  });

  it('never deletes one the Inbox still lists', async () => {
    const { ada, id: item } = await plan();
    vi.useFakeTimers({ toFake: ['Date'], now: Date.now() });
    try {
      const now = Date.now();
      for (const [id, age] of [
        ['an:past', KEPT_MS + 1],
        ['an:edge', KEPT_MS],
        ['an:young', KEPT_MS - 1],
      ] as const)
        notice(id, now - age, { to: 'user_a', item });
      const listed = async () =>
        (await body<InboxResponse>(await call('/inbox', { auth: ada.auth }))).notices?.map(
          (n) => n.id,
        );
      const before = await listed();
      expect(before).toEqual(['an:young', 'an:edge']);
      await sweepAutomationNotices(h.db.env, now);
      expect(await listed()).toEqual(before);
      expect(ids()).toEqual(['an:edge', 'an:young']);
    } finally {
      vi.useRealTimers();
    }
  });

  it("leaves every other kind of notice, however old: a card's move, a thread replied to, an action still open, an update", async () => {
    const { id: item } = await plan();
    notice('an:old', 1, { item });
    notice('cn:old', 1, { item });
    run(
      `INSERT INTO collab_threads (app, item_id, tab_id, element_id, element_label, resolved, comment_count,
         participant_ids, mentioned_ids, latest_text, latest_author_name, first_at, latest_at)
       VALUES ('liveplanner', ?, 't', 'e', 'Card', 0, 2, '["user_b"]', '[]', 'Done', 'Bea', 1, 1)`,
      item,
    );
    run(
      `INSERT INTO collab_actions (app, item_id, tab_id, element_id, action_id, element_label, name, status,
         assignee_id, assigner_id, team_id, created_at, updated_at)
       VALUES ('liveplanner', ?, 't', 'e', 'a1', 'Card', 'Review', 'open', 'user_b', 'user_a', NULL, 1, 1)`,
      item,
    );
    run(
      `INSERT INTO item_updates (app, item_id, update_id, tab_id, tab_name, kinds, actors, actor_count, count, first_at,
         latest_at) VALUES ('liveplanner', ?, 'u1', 't', 'Tab', '["saved"]', '[]', 1, 1, 1, 1)`,
      item,
    );
    expect(await sweepAutomationNotices(h.db.env, NOW)).toEqual({ deleted: 1, more: false });
    expect(ids()).toEqual(['cn:old']);
    expect(ids('collab_threads', 'element_id')).toEqual(['e']);
    expect(ids('collab_actions', 'action_id')).toEqual(['a1']);
    expect(ids('item_updates', 'update_id')).toEqual(['u1']);
  });

  it('takes the oldest first, whoever they are to, and leaves the rest for the next day at its cap', async () => {
    const { id: item } = await plan();
    for (let n = 0; n < 7; n++)
      notice(`an:${n}`, 100 - n, { to: `user_${n % 2 ? 'b' : 'c'}`, item });
    expect(await sweepAutomationNotices(h.db.env, NOW, { chunk: 2, rounds: 2 })).toEqual({
      deleted: 4,
      more: true,
    });
    expect(ids()).toEqual(['an:0', 'an:1', 'an:2']);
    expect(await sweepAutomationNotices(h.db.env, NOW, { chunk: 2, rounds: 2 })).toEqual({
      deleted: 3,
      more: false,
    });
  });

  it('runs every day with the index’s other clean-ups, and not every quarter hour', async () => {
    const { id: item } = await plan();
    notice('an:old', 1, { item });
    await worker.scheduled({ cron: '*/15 * * * *' } as ScheduledController, h.db.env);
    expect(ids()).toEqual(['an:old']);
    await worker.scheduled({ cron: '23 4 * * *' } as ScheduledController, h.db.env);
    expect(ids()).toEqual([]);
  });

  it('stays in budget on a full day and a worst backlog, reading through the id index past every card move', async () => {
    const { id: item } = await plan();
    const { sql } = h.db;
    const seed = (prefix: string, rows: number, from: number) =>
      sql
        .prepare(
          `WITH RECURSIVE n(i) AS (SELECT 0 UNION ALL SELECT i + 1 FROM n WHERE i < ?1 - 1)
           INSERT INTO automation_notices (id, person_id, app, item_id, rule, text, at)
           SELECT ?2 || printf('%08x', i * 2654435761 % 4294967296) || i, 'user_' || (i % 5000), 'liveplanner', ?3,
             'Rule', 'Card moved', ?4 + i FROM n`,
        )
        .run(rows, prefix, item, from);
    const plans = (
      sql.prepare(`EXPLAIN QUERY PLAN ${LAPSED_NOTICES_SQL}`).all(CUT, 1) as { detail: string }[]
    ).map((r) => r.detail);
    const reads = plans.filter((d) => /automation_notices/.test(d));
    expect(reads).toHaveLength(2);
    for (const d of reads)
      expect(d).toMatch(/^SEARCH automation_notices USING INDEX .*\(id[<>]\?\)/);

    // A day: 2,000 lapse beside a month of 60,000 messages and 100,000 old card moves, which are never read.
    seed('an:k', 60_000, CUT);
    seed('an:o', 2_000, 1);
    seed('cn:', 100_000, 1);
    let swept!: { deleted: number; more: boolean };
    const day = await cpuMsOfAsync(async () => {
      swept = await sweepAutomationNotices(h.db.env, NOW);
    });
    expect(swept).toEqual({ deleted: 2_000, more: false });
    // A backlog twice what one run takes.
    const cap = NOTICE_SWEEP_CHUNK * NOTICE_SWEEP_ROUNDS;
    seed('an:b', cap * 2, 1);
    const backlog = await cpuMsOfAsync(async () => {
      swept = await sweepAutomationNotices(h.db.env, NOW);
    });
    expect(swept).toEqual({ deleted: cap, more: true });
    console.info(
      `[index] notices swept: a day ${day.toFixed(1)} ms, a backlog's ${cap} ${backlog.toFixed(1)} ms of CPU`,
    );
    expect(day).toBeLessThan(cpuBudgetMs(1_000));
    expect(backlog).toBeLessThan(cpuBudgetMs(2_000));
  });
});
