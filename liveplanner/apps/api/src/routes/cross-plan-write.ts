// The api's check of a write that links a card to another plan's cards (docs/specs/026-plan/item-types.md "Card fields
// across plans" "Writes"; blueprint item-types.md "Cross-plan Card fields"): the writer must be able to open that plan
// (a whole-plan grant from the index, asked on their behalf: 403 `link_plan_unreadable`), and every id the write adds
// must be a card there (400 `link_card_missing`, naming the field). Removing a link is never checked, and a write
// adding none pays for nothing. The same grant check guards a type change pointing a field at a plan (`linkPlanRefused`),
// which also keeps the plan to this plan's space (spec "The same space": the same team, or the same owner's own, as
// the two grants name them; 403 `link_plan_other_space`). Card writes into a field already set are not asked the
// space, so a field set before the rule, or across a move since, keeps working.
import { sameItemScope, type ItemScope } from '@liveworkspace/index-client';
import {
  LINK_PLAN_OTHER_SPACE,
  crossPlanAdded,
  typeIn,
  typesOf,
  type BlockingChange,
  type CustomFieldDef,
  type ItemTypeCatalogue,
} from '@liveplanner/items';
import { requestGrant, verifyGrant } from '../index-service';
import { planRoom } from '../plan-client';
import { json } from '../responses';
import { grantCallerOf, type PlanRouteContext } from './context';
import type { ItemCaller } from './item-route-kit';

export const LINK_PLAN_UNREADABLE = "You can't open that plan, so a field can't link to it.";

const unreadable = (projectId: string) => {
  console.info('[cross-plan] write.unreadable', { projectId });
  return json({ error: 'link_plan_unreadable', message: LINK_PLAN_UNREADABLE }, { status: 403 });
};

const otherSpace = (projectId: string) => {
  console.info('[cross-plan] write.other_space', { projectId });
  return json({ error: 'link_plan_other_space', message: LINK_PLAN_OTHER_SPACE }, { status: 403 });
};

// The caller's whole-plan grant on `plan` (never one confined to one tab), as the index answers it now; null when
// they can't open it whole.
async function grantOn(ctx: PlanRouteContext, plan: string): Promise<string | null> {
  try {
    const out = await requestGrant(ctx.env, grantCallerOf(ctx), plan, null);
    return out.ok && out.grant.tabId === null && !out.grant.trashed ? out.grant.grant : null;
  } catch (err) {
    console.warn('[cross-plan] grant.failed', { error: String(err) });
    return null;
  }
}

const opens = async (ctx: PlanRouteContext, plan: string): Promise<boolean> =>
  (await grantOn(ctx, plan)) !== null;

// `plan`'s space as the grant just given names it; null when the grant doesn't verify (never the same space).
async function scopeOf(
  ctx: PlanRouteContext,
  plan: string,
  grant: string,
): Promise<ItemScope | null> {
  try {
    const claims = await verifyGrant(ctx.env, grant, plan);
    return claims ? { team: claims.team ?? null, owner: claims.owner ?? null } : null;
  } catch (err) {
    console.warn('[cross-plan] grant.failed', { error: String(err) });
    return null;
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

/** A type change pointing a Card field at a plan (a `linkPlan` new or changed): the caller must open it, it is in
 *  this plan's space, and it is never this plan. Null when it passes. */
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
    const grant = await grantOn(ctx, plan);
    if (grant === null) return unreadable(projectId);
    // This plan's space, as the grant this request came with names it.
    const held = ctx.grant?.item === projectId ? ctx.grant : null;
    const here = held ? { team: held.team, owner: held.owner ?? null } : null;
    if (!sameItemScope(here, await scopeOf(ctx, plan, grant))) return otherSpace(projectId);
  }
  return null;
}
