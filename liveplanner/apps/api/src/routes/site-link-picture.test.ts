// The picture of a plan on a website (liveworkspace/docs/specs/006-media/previews.md "A site's link"): what its visitor
// may see, with no comment count, vote or person, by the export door every preview is drawn through.
import { defaultCatalogue, presetSetup } from '@liveplanner/items';
import { expect, it } from 'vitest';
import type { PlanRoom } from '../plan-room/plan-room';
import { exportImage } from '../plan-room/plan-room-doors';
import { sqliteD1 } from '../test-sqlite-d1';

const ADA = { id: 'p-ada', name: 'Ada Lovelace', color: '#f97316' };

it('draws a website’s visitor no comment count and nobody', async () => {
  const { sql, env } = sqliteD1();
  sql
    .prepare(
      "INSERT INTO test_plans (id, owner_id, name, created_at) VALUES ('p1', 'user_a', 'Plan', 1)",
    )
    .run();
  sql.prepare('UPDATE plan SET item_types = ?').run(JSON.stringify(defaultCatalogue()));
  const board = {
    id: 'b1',
    type: 'shape',
    shape: 'plan-board',
    x: 0,
    y: 0,
    width: 1400,
    height: 720,
    planBoard: { ...presetSetup('kanban'), cardFields: ['assignee', 'comments'] },
  };
  sql
    .prepare(
      "INSERT INTO tabs (id, name, data, updated_at, element_count, rev) VALUES ('t1', 'Tab', ?, 1, 1, 1)",
    )
    .run(JSON.stringify({ kind: 'board', elements: [board] }));
  sql
    .prepare(
      "INSERT INTO plan_tabs (plan_id, tab_id, order_index, added_at) VALUES ('p1', 't1', 0, 1)",
    )
    .run();
  sql
    .prepare(
      `INSERT INTO items (plan_id, id, type, item_key, rank, fields, rev, created_at, updated_at, created_by, updated_by)
       VALUES ('p1', 'i1', 'task', 1, 'a', ?, 1, 1, 1, ?, ?)`,
    )
    .run(
      JSON.stringify({
        title: 'Venue',
        status: board.planBoard.columns[0]!.status,
        assignee: ADA,
        comments: 'thread-1',
      }),
      JSON.stringify(ADA),
      JSON.stringify(ADA),
    );
  sql
    .prepare(
      `INSERT INTO card_thread_links (plan_id, item_id, thread_id, home, added_at, open_comments)
       VALUES ('p1', 'i1', 'thread-1', 1, 1, 37)`,
    )
    .run();
  const room = {
    bindPlan: () => {},
    holdsNothing: () => false,
    requireEnv: () => env,
    state: { waitUntil: () => {} },
  } as unknown as PlanRoom;
  const drawn = (site: boolean, tabId: string | null = null) =>
    exportImage(room, 'p1', {
      format: 'svg',
      tabId,
      code: null,
      site,
      appearance: null,
      ifVersion: null,
    });
  const words = async (site: boolean, tabId: string | null) => {
    const out = await drawn(site, tabId);
    return out.status === 'ok' ? String(out.body) : out.status;
  };
  // Its own people's picture counts the comments; a website's, whichever tab its link holds, does not.
  expect(await words(false, null)).toMatch(/💬 37/);
  for (const tabId of [null, 't1']) {
    const visitor = await words(true, tabId);
    expect(visitor).toContain('Venue');
    expect(visitor).not.toMatch(/💬|Ada|>\s*AL\s*</);
  }
  expect((await drawn(true, 'gone')).status).toBe('not_found');
});
