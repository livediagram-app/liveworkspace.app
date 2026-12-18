// The api's check of a write that links a card to another plan's cards (docs/specs/026-plan/item-types.md "Card fields
// across plans" "Writes"; blueprint item-types.md "Cross-plan Card fields"): the writer must be able to open that plan
// (a whole-plan grant from the index, asked on their behalf: 403 `link_plan_unreadable`), and every id the write adds
// must be a card there (400 `link_card_missing`, naming the field). Removing a link is never checked, and a write
// adding none pays for nothing. The same grant check guards a type change pointing a field at a plan (`linkPlanRefused`).
import {
  crossPlanAdded,
  typeIn,
  typesOf,
  type BlockingChange,
  type CustomFieldDef,
  type ItemTypeCatalogue,
} from '@liveplanner/items';
import { requestGrant } from '../index-service';
import { planRoom } from '../plan-client';
import { json } from '../responses';
import { grantCallerOf, type PlanRouteContext } from './context';
import type { ItemCaller } from './item-route-kit';

export const LINK_PLAN_UNREADABLE = "You can't open that plan, so a field can't link to it.";

const unreadable = (projectId: string) => {
  console.info('[cross-plan] write.unreadable', { projectId });
  return json({ error: 'link_plan_unreadable', message: LINK_PLAN_UNREADABLE }, { status: 403 });
};

// Whether the caller may open `plan` whole (never a grant confined to one tab), as the index answers it now.
async function opens(ctx: PlanRouteContext, plan: string): Promise<boolean> {
  try {
    const out = await requestGrant(ctx.env, grantCallerOf(ctx), plan, null);
    return out.ok && out.grant.tabId === null && !out.grant.trashed;
  } catch (err) {
    console.warn('[cross-plan] grant.failed', { error: String(err) });
    return false;
  }
}

/** Null when every link the changes add is to a plan the caller opens and a card it holds; else the refusal. */
export async function crossPlanLinksRefused(
  ctx: PlanRouteContext,
  caller: ItemCaller,
  changes: readonly BlockingChange[],
): Promise<Response | null> {
  const types = typesOf(caller.doc?.itemTypes);
  // Each plan's added ids, with a field naming them for a refusal.
  const byPlan = new Map<string, { ids: Set<string>; fieldOf: Map<string, CustomFieldDef> }>();
  for (const c of changes)
    for (const { field, ids } of crossPlanAdded(typeIn(types, c.next.type), c.before, c.next)) {
      const plan = field.linkPlan!;
      let entry = byPlan.get(plan);
      if (!entry) byPlan.set(plan, (entry = { ids: new Set(), fieldOf: new Map() }));
      for (const id of ids) {
        entry.ids.add(id);
        entry.fieldOf.set(id, field);
      }
    }
  for (const [plan, { ids, fieldOf }] of byPlan) {
    if (plan === caller.projectId || !(await opens(ctx, plan))) return unreadable(caller.projectId);
    const briefs = await planRoom(ctx.env, plan).cardBriefs([...ids]);
    const missing = briefs ? briefs.missing : [...ids];
    if (missing.length) {
      const field = fieldOf.get(missing[0]!)!;
      console.info('[cross-plan] write.missing', {
        projectId: caller.projectId,
        count: missing.length,
      });
      return json(
        {
          error: 'link_card_missing',
          field: field.id,
          message: `${field.label} names a card that plan doesn't hold.`,
        },
        { status: 400 },
      );
    }
  }
  return null;
}

/** A type change pointing a Card field at a plan (a `linkPlan` new or changed): the caller must open it, and it is
 *  never this plan. Null when it passes. */
export async function linkPlanRefused(
  ctx: PlanRouteContext,
  projectId: string,
  before: ItemTypeCatalogue | null,
  next: ItemTypeCatalogue,
): Promise<Response | null> {
  const had = new Map<string, string | undefined>();
  for (const t of before?.types ?? [])
    for (const f of t.custom ?? []) if (f.kind === 'card') had.set(`${t.id}\n${f.id}`, f.linkPlan);
  const plans = new Set<string>();
  for (const t of next.types)
    for (const f of t.custom ?? [])
      if (f.kind === 'card' && f.linkPlan && had.get(`${t.id}\n${f.id}`) !== f.linkPlan)
        plans.add(f.linkPlan);
  for (const plan of plans) {
    if (plan === projectId)
      return json(
        {
          error: 'item_types_invalid',
          reason: 'linkPlan',
          message: 'A field links to this plan without a plan.',
        },
        { status: 400 },
      );
    if (!(await opens(ctx, plan))) return unreadable(projectId);
  }
  return null;
}
