// A project's tabs as the plan read names them (docs/specs/026-plan/plan-agents.md "Reading the plan": tabs): each
// tab's id, name, kind and theme, whether it is a connected tab, and a Sheet tab's sheet ids in canvas order, read from the stored JSON in SQL so no tab
// body leaves the database. A tab-scoped grant reads its own tab only.
import type { PlanTabOutline } from '@liveplanner/api-schema';
import type { PlanEnv } from '../types';

type OutlineRow = {
  id: string;
  name: string;
  kind: string | null;
  theme: string | null;
  connected: number;
};
type SheetRow = { tab_id: string; sheet_id: string };

export async function tabOutlines(
  env: PlanEnv,
  projectId: string,
  onlyTab: string | null,
): Promise<PlanTabOutline[]> {
  const scope = onlyTab === null ? '' : ' AND t.id = ?';
  const binds = onlyTab === null ? [projectId] : [projectId, onlyTab];
  const [tabs, sheets] = await env.PLAN_DB.batch([
    env.PLAN_DB.prepare(
      `SELECT t.id, t.name, json_extract(t.data, '$.kind') AS kind, json_extract(t.data, '$.theme') AS theme,
              t.connection IS NOT NULL AS connected
         FROM tabs t JOIN plan_tabs dt ON dt.tab_id = t.id
        WHERE dt.plan_id = ?${scope}
        ORDER BY dt.order_index, t.id`,
    ).bind(...binds),
    env.PLAN_DB.prepare(
      `SELECT t.id AS tab_id, json_extract(e.value, '$.planSheet.sheetId') AS sheet_id
         FROM tabs t JOIN plan_tabs dt ON dt.tab_id = t.id, json_each(t.data, '$.elements') e
        WHERE dt.plan_id = ?${scope}
          AND json_extract(t.data, '$.kind') = 'sheet'
          AND json_extract(e.value, '$.shape') = 'plan-sheet'
          AND json_extract(e.value, '$.planSheet.sheetId') IS NOT NULL
        ORDER BY dt.order_index, e.key`,
    ).bind(...binds),
  ]);
  const byTab = new Map<string, string[]>();
  for (const row of (sheets?.results ?? []) as SheetRow[]) {
    const list = byTab.get(row.tab_id) ?? [];
    list.push(row.sheet_id);
    byTab.set(row.tab_id, list);
  }
  return ((tabs?.results ?? []) as OutlineRow[]).map((t) => ({
    id: t.id,
    name: t.name,
    kind: t.kind ?? 'diagram',
    ...(t.theme ? { theme: t.theme } : {}),
    ...(t.connected ? { connected: true as const } : {}),
    ...(byTab.has(t.id) ? { sheetIds: byTab.get(t.id)! } : {}),
  }));
}

// A state's name as the plan's boards name it, the first board in tab order winning (docs/specs/026-plan/
// card-conditions.md "One check": a refusal names the state), or undefined where no board shows it. Read in SQL, only
// when a move is refused.
export async function statusNameIn(
  env: PlanEnv,
  projectId: string,
  status: string,
): Promise<string | undefined> {
  const row = await env.PLAN_DB.prepare(
    `SELECT json_extract(c.value, '$.name') AS name
       FROM tabs t JOIN plan_tabs dt ON dt.tab_id = t.id,
            json_each(t.data, '$.elements') e, json_each(e.value, '$.planBoard.columns') c
      WHERE dt.plan_id = ?
        AND json_extract(e.value, '$.shape') = 'plan-board'
        AND json_extract(c.value, '$.status') = ?
      ORDER BY dt.order_index, t.id, e.key, c.key
      LIMIT 1`,
  )
    .bind(projectId, status)
    .first<{ name: unknown }>();
  return typeof row?.name === 'string' && row.name ? row.name : undefined;
}

// Every state's name as the plan's boards name it, the first board in tab order winning, for the states asked: what a
// card move tells the Inbox (liveworkspace/docs/specs/004-index/inbox-reading.md "Status-move notices"). One read, only
// for a write that moved a card.
export async function statusNamesIn(
  db: PlanEnv['PLAN_DB'],
  projectId: string,
  statuses: readonly string[],
): Promise<Map<string, string>> {
  const names = new Map<string, string>();
  if (statuses.length === 0) return names;
  const res = await db
    .prepare(
      `SELECT json_extract(c.value, '$.status') AS status, json_extract(c.value, '$.name') AS name
         FROM tabs t JOIN plan_tabs dt ON dt.tab_id = t.id,
              json_each(t.data, '$.elements') e, json_each(e.value, '$.planBoard.columns') c
        WHERE dt.plan_id = ?
          AND json_extract(e.value, '$.shape') = 'plan-board'
          AND json_extract(c.value, '$.status') IN (SELECT value FROM json_each(?))
        ORDER BY dt.order_index, t.id, e.key, c.key`,
    )
    .bind(projectId, JSON.stringify([...new Set(statuses)]))
    .all<{ status: unknown; name: unknown }>();
  for (const r of res.results ?? []) {
    if (typeof r.status !== 'string' || typeof r.name !== 'string' || !r.name) continue;
    if (!names.has(r.status)) names.set(r.status, r.name);
  }
  return names;
}
