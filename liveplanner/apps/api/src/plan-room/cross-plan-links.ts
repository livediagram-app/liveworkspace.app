// Back-links across plans (docs/specs/026-plan/item-types.md "Back-links"; blueprint item-types.md "Cross-plan Card
// fields"). The plan holding a cross-plan link keeps what each of its cards links to (`cross_plan_out_links`), and
// a moment after an items op tells each linked plan what changed; the linked plan keeps who links to its cards
// (`cross_plan_back_links`) for its back-links door. Whatever path wrote the card (the panel, an agent, an import, a
// rule, an undo), its op passes the room, so every link is told. A card without a cross-plan field costs one type
// lookup per op and nothing else. Never polled. Both tables are made on first use, as sent_cards is.
import {
  crossPlanLinksOf,
  hasCrossPlanFields,
  typeIn,
  typesOf,
  type CrossPlanLink,
  type Item,
} from '@liveplanner/items';
import type { PlanEnv } from '../types';
import { isItemsOp } from './items-op-split';
import { readPlanOutline } from './plan-content';

// The pause that gathers a burst of writes into one tell per linked plan.
export const CROSS_PLAN_SETTLE_MS = 2_000;

const OUT_SCHEMA = `CREATE TABLE IF NOT EXISTS cross_plan_out_links (
  item_id TEXT NOT NULL, field TEXT NOT NULL, plan TEXT NOT NULL, target TEXT NOT NULL,
  PRIMARY KEY (item_id, field, target))`;
const BACK_SCHEMA = `CREATE TABLE IF NOT EXISTS cross_plan_back_links (
  target TEXT NOT NULL, from_plan TEXT NOT NULL, from_item TEXT NOT NULL, field TEXT NOT NULL,
  PRIMARY KEY (target, from_plan, from_item, field))`;

// One link as the linked plan records it: its card, and the linking card and field.
export interface BackLinkChange {
  target: string;
  item: string;
  field: string;
}

// The linked plan's room, told what changed (plan-client.ts `crossPlanLinked`).
export type TellLinked = (
  plan: string,
  from: string,
  adds: readonly BackLinkChange[],
  removes: readonly BackLinkChange[],
) => Promise<void>;

type OutRow = { item_id: string; field: string; plan: string; target: string };
const keyOf = (l: { field: string; id: string }) => `${l.field}\n${l.id}`;

export class CrossPlanLinks {
  // A card's newest state, or null for one deleted for good.
  private readonly pending = new Map<string, Item | null>();
  private timer: ReturnType<typeof setTimeout> | null = null;
  // Set once a flush found no cross-plan field and nothing recorded: items ops are then let by unread until the
  // catalogue changes (an `item-types` op), so a plan that never links across plans pays for nothing after its first.
  private idle = false;

  private readonly env: () => PlanEnv | undefined;
  private readonly planId: () => string | null;
  private readonly tell: () => TellLinked | null;
  private readonly settleMs: number;

  constructor(
    env: () => PlanEnv | undefined,
    planId: () => string | null,
    tell: () => TellLinked | null,
    settleMs = CROSS_PLAN_SETTLE_MS,
  ) {
    this.env = env;
    this.planId = planId;
    this.tell = tell;
    this.settleMs = settleMs;
  }

  // An op the room relayed: its cards are gathered, every one (a card may have just lost its last cross-plan link).
  changed(op: unknown): void {
    if ((op as { kind?: unknown } | null)?.kind === 'item-types') this.idle = false;
    if (this.idle || !isItemsOp(op)) return;
    let any = false;
    for (const item of op.upserts) {
      if (typeof item?.id !== 'string') continue;
      this.pending.set(item.id, item);
      any = true;
    }
    for (const id of op.removed as unknown[]) {
      if (typeof id !== 'string') continue;
      this.pending.set(id, null);
      any = true;
    }
    if (any && this.timer === null) this.timer = setTimeout(() => void this.flush(), this.settleMs);
  }

  // Diff the gathered cards against what was recorded, record them, and tell each linked plan once.
  async flush(): Promise<void> {
    this.timer = null;
    const entries = [...this.pending];
    this.pending.clear();
    const env = this.env();
    const from = this.planId();
    const tell = this.tell();
    if (entries.length === 0 || !env || !from || !tell) return;
    try {
      const types = typesOf((await readPlanOutline(env, from)).itemTypes);
      const db = env.PLAN_DB;
      await db.prepare(OUT_SCHEMA).run();
      const ids = entries.map(([id]) => id);
      const had = (
        await db
          .prepare(
            'SELECT item_id, field, plan, target FROM cross_plan_out_links WHERE item_id IN (SELECT value FROM json_each(?))',
          )
          .bind(JSON.stringify(ids))
          .all<OutRow>()
      ).results;
      // A plan with no cross-plan field, and none recorded, has nothing to tell.
      if (had.length === 0 && !hasCrossPlanFields(types)) {
        const any = await db.prepare('SELECT 1 FROM cross_plan_out_links LIMIT 1').first();
        if (!any) this.idle = true;
        return;
      }
      // Each linked plan's changes, and the rows that record them here.
      type Told = {
        adds: BackLinkChange[];
        removes: BackLinkChange[];
        writes: ReturnType<typeof db.prepare>[];
      };
      const byPlan = new Map<string, Told>();
      const forPlan = (plan: string) => {
        let entry = byPlan.get(plan);
        if (!entry) byPlan.set(plan, (entry = { adds: [], removes: [], writes: [] }));
        return entry;
      };
      for (const [id, item] of entries) {
        // A card in the Trash keeps its links (its back-links hide while it is there); one deleted for good has none.
        const now: CrossPlanLink[] = item ? crossPlanLinksOf(item, typeIn(types, item.type)) : [];
        const was = had.filter((r) => r.item_id === id);
        const nowKeys = new Set(now.map(keyOf));
        const wasKeys = new Set(was.map((r) => keyOf({ field: r.field, id: r.target })));
        for (const r of was) {
          if (nowKeys.has(keyOf({ field: r.field, id: r.target }))) continue;
          const told = forPlan(r.plan);
          told.removes.push({ target: r.target, item: id, field: r.field });
          told.writes.push(
            db
              .prepare(
                'DELETE FROM cross_plan_out_links WHERE item_id = ? AND field = ? AND target = ?',
              )
              .bind(id, r.field, r.target),
          );
        }
        for (const l of now) {
          if (wasKeys.has(keyOf(l))) continue;
          const told = forPlan(l.plan);
          told.adds.push({ target: l.id, item: id, field: l.field });
          told.writes.push(
            db
              .prepare(
                'INSERT OR REPLACE INTO cross_plan_out_links (item_id, field, plan, target) VALUES (?, ?, ?, ?)',
              )
              .bind(id, l.field, l.plan, l.id),
          );
        }
      }
      // Each plan told first, its rows written only once it was: a plan that could not be told keeps the rows as they
      // were, so the card's next write finds the same difference and tries again.
      let told = 0;
      for (const [plan, change] of byPlan) {
        try {
          await tell(plan, from, change.adds, change.removes);
          await db.batch(change.writes);
          told += 1;
        } catch (err) {
          console.warn('[cross-plan] back-links.failed', { error: String(err) });
        }
      }
      if (byPlan.size) console.info('[cross-plan] back-links.told', { plans: told });
    } catch (err) {
      console.warn('[cross-plan] back-links.failed', { error: String(err) });
    }
  }
}

/** The linked plan's side: record what another plan's cards now link to here. */
export async function recordBackLinks(
  env: PlanEnv,
  from: string,
  adds: readonly BackLinkChange[],
  removes: readonly BackLinkChange[],
): Promise<void> {
  const db = env.PLAN_DB;
  await db.prepare(BACK_SCHEMA).run();
  const writes = [
    ...removes.map((c) =>
      db
        .prepare(
          'DELETE FROM cross_plan_back_links WHERE target = ? AND from_plan = ? AND from_item = ? AND field = ?',
        )
        .bind(c.target, from, c.item, c.field),
    ),
    ...adds.map((c) =>
      db
        .prepare(
          'INSERT OR REPLACE INTO cross_plan_back_links (target, from_plan, from_item, field) VALUES (?, ?, ?, ?)',
        )
        .bind(c.target, from, c.item, c.field),
    ),
  ];
  if (writes.length) await db.batch(writes);
  console.info('[cross-plan] back-links.recorded', { adds: adds.length, removes: removes.length });
}

/** The cards of other plans linking to one card here, oldest first, at most `max`. */
export async function backLinksOf(
  env: PlanEnv,
  target: string,
  max: number,
): Promise<{ plan: string; item: string; field: string }[]> {
  const db = env.PLAN_DB;
  await db.prepare(BACK_SCHEMA).run();
  const rows = (
    await db
      .prepare(
        'SELECT from_plan, from_item, field FROM cross_plan_back_links WHERE target = ? ORDER BY rowid LIMIT ?',
      )
      .bind(target, max)
      .all<{ from_plan: string; from_item: string; field: string }>()
  ).results;
  return rows.map((r) => ({ plan: r.from_plan, item: r.from_item, field: r.field }));
}
