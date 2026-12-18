// Card fields across plans as agents read and set them (docs/specs/026-plan/item-types.md "Card fields across plans"
// "Agents"; blueprint item-types.md "Cross-plan Card fields"). Every read of another plan goes through its own card
// briefs door with the token's own access, so an agent never learns more of a plan than its person could open: a
// refusal reads as "a card in a plan you can't open". Only a plan whose types hold a cross-plan field asks anything.
import type { ApiClient } from '@liveworkspace/api-client';
import {
  CARD_BRIEFS_IDS_MAX,
  type CardBrief,
  type CardBriefType,
  type CardBriefsResponse,
  type PlanResponse,
} from '@liveplanner/api-schema';
import {
  CROSS_PLAN_UNREADABLE,
  cardRefKey,
  crossPlanFieldsOf,
  crossPlanIdsOf,
  crossPlanKey,
  hasCrossPlanFields,
  resolveType,
  storedLinkTypesOf,
  statusKey,
  typeIn,
  type CrossPlanNaming,
  type ExternalBlocker,
  type Item,
  type ItemTypeDef,
} from '@liveplanner/items';

export interface CrossPlanPlan {
  // Whether the token opens the plan (false: every card of it reads as unreadable).
  readable: boolean;
  name: string;
  types: readonly CardBriefType[];
  cards: ReadonlyMap<string, CardBrief>;
}

// Each linked plan as this call read it.
export type CrossPlanReads = ReadonlyMap<string, CrossPlanPlan>;

const briefsPath = (plan: string, query: string) =>
  `/projects/${encodeURIComponent(plan)}/card-briefs?${query}`;

const UNREADABLE_PLAN: CrossPlanPlan = { readable: false, name: '', types: [], cards: new Map() };

// One plan's briefs of `ids`, a page of CARD_BRIEFS_IDS_MAX at a time; a refusal (no access, gone) is unreadable.
async function readPlan(
  api: ApiClient,
  plan: string,
  ids: readonly string[],
): Promise<CrossPlanPlan> {
  const cards = new Map<string, CardBrief>();
  const types = new Map<string, CardBriefType>();
  let name = '';
  try {
    for (let at = 0; at < ids.length; at += CARD_BRIEFS_IDS_MAX) {
      const page = ids
        .slice(at, at + CARD_BRIEFS_IDS_MAX)
        .map(encodeURIComponent)
        .join(',');
      const out = await api.json<CardBriefsResponse>(briefsPath(plan, `ids=${page}`));
      name = out.plan.name;
      for (const c of out.cards) cards.set(c.id, c);
      for (const t of out.types) types.set(t.id, t);
    }
  } catch {
    return UNREADABLE_PLAN;
  }
  return { readable: true, name, types: [...types.values()], cards };
}

/** Every linked plan's briefs of the cards `items` link to there, with its name and the card types its fields link to;
 *  undefined when no type holds a cross-plan field. */
export async function readCrossPlan(
  api: ApiClient,
  items: readonly Item[],
  types: readonly ItemTypeDef[],
): Promise<CrossPlanReads | undefined> {
  if (!hasCrossPlanFields(types)) return undefined;
  const ids = crossPlanIdsOf(items, (id) => typeIn(types, id));
  // Each plan's linked types, so a field with no card linked yet still names its plan and types.
  const typeIds = new Map<string, Set<string>>();
  for (const t of types)
    for (const f of crossPlanFieldsOf(t)) {
      const set = typeIds.get(f.linkPlan!) ?? new Set<string>();
      for (const id of storedLinkTypesOf(f)) set.add(id);
      typeIds.set(f.linkPlan!, set);
    }
  const plans = [...typeIds.keys()];
  const read = await Promise.all(
    plans.map(async (plan) => {
      const [named, linked] = await Promise.all([
        readPlanTypes(api, plan, [...typeIds.get(plan)!]),
        ids.get(plan)?.size ? readPlan(api, plan, [...ids.get(plan)!]) : null,
      ]);
      if (!named.readable || (linked && !linked.readable)) return UNREADABLE_PLAN;
      const byId = new Map(named.types.map((t) => [t.id, t]));
      for (const t of linked?.types ?? []) byId.set(t.id, t);
      return { ...named, types: [...byId.values()], cards: linked?.cards ?? new Map() };
    }),
  );
  return new Map(plans.map((plan, i) => [plan, read[i]!]));
}

// A plan's name and the card types asked (an empty search of them): whether the token opens it at all.
async function readPlanTypes(
  api: ApiClient,
  plan: string,
  typeIds: readonly string[],
): Promise<CrossPlanPlan> {
  try {
    const query = `q=&types=${typeIds.map(encodeURIComponent).join(',')}`;
    const out = await api.json<CardBriefsResponse>(briefsPath(plan, query));
    return { readable: true, name: out.plan.name, types: out.types, cards: new Map() };
  } catch {
    return UNREADABLE_PLAN;
  }
}

/** A cross-plan card as list_items reads it: "WI-1908 Fix login (Done) in Work Tracker", "Missing card", or the
 *  unreadable words. */
export function crossPlanText(reads: CrossPlanReads | undefined, plan: string, id: string): string {
  const p = reads?.get(plan);
  if (!p || !p.readable)
    return CROSS_PLAN_UNREADABLE.charAt(0).toLowerCase() + CROSS_PLAN_UNREADABLE.slice(1);
  const c = p.cards.get(id);
  if (!c) return 'Missing card';
  const state = c.trashed ? 'In the Trash' : c.archived ? 'Archived' : c.column || null;
  return `${c.ref} ${c.title}${state ? ` (${state})` : ''}${p.name ? ` in ${p.name}` : ''}`;
}

/** A cross-plan blocker's state as the briefs read it (item-types.md "Blocked By across plans"). */
export function crossPlanBlockers(reads: CrossPlanReads | undefined): ExternalBlocker | undefined {
  if (!reads) return undefined;
  return (plan, id) => {
    const c = reads.get(plan)?.cards.get(id);
    if (!c || c.trashed || c.archived) return null;
    return !c.done;
  };
}

// The parts an agent gave a field: a list's items or a comma list's, trimmed, blanks dropped.
function partsOf(value: unknown): string[] {
  const list = Array.isArray(value) ? value : typeof value === 'string' ? value.split(',') : [];
  return list.map((p) => String(p).trim()).filter(Boolean);
}

/** What change_items' values name in other plans (the plan-names `crossPlan` naming): every text given to a field
 *  named as a cross-plan field of any type, searched in its plan with the token's access. A text found nowhere is
 *  left out, so resolveFields refuses it by name. */
export async function crossPlanNaming(
  api: ApiClient,
  changes: readonly object[],
  types: readonly ItemTypeDef[],
): Promise<CrossPlanNaming | undefined> {
  if (!hasCrossPlanFields(types)) return undefined;
  const fields = types.flatMap((t) => crossPlanFieldsOf(t));
  const wanted = new Map<string, Set<string>>();
  for (const c of changes)
    for (const [key, value] of Object.entries(
      (c as { fields?: Readonly<Record<string, unknown>> }).fields ?? {},
    )) {
      const field = fields.find((f) => f.id === key || statusKey(f.label) === statusKey(key));
      if (!field) continue;
      const set = wanted.get(field.linkPlan!) ?? new Set<string>();
      for (const p of partsOf(value)) set.add(p);
      wanted.set(field.linkPlan!, set);
    }
  const out = new Map<string, Map<string, string>>();
  for (const [plan, texts] of wanted) {
    const found = new Map<string, string>();
    for (const text of texts) {
      try {
        const res = await api.json<CardBriefsResponse>(
          briefsPath(plan, `q=${encodeURIComponent(text)}`),
        );
        const key = cardRefKey(text);
        const exact = res.cards.find(
          (c) =>
            c.ref.toLowerCase() === crossPlanKey(text) ||
            (key !== null && c.key === key) ||
            c.title.toLowerCase() === crossPlanKey(text),
        );
        const one = exact ?? (res.cards.length === 1 ? res.cards[0] : undefined);
        if (one) found.set(crossPlanKey(text), one.id);
      } catch {
        // No access, or the plan is gone: nothing found, so the write is refused naming the text.
      }
    }
    out.set(plan, found);
  }
  return out;
}

/** Another plan's card types, for change_card_types' linkTypes by name; null when the token can't open it. */
export async function linkPlanTypes(
  api: ApiClient,
  plan: string,
): Promise<readonly ItemTypeDef[] | null> {
  try {
    const out = await api.json<PlanResponse>(`/projects/${encodeURIComponent(plan)}/plan`);
    return out.types;
  } catch {
    return null;
  }
}

type CustomIn = { linkPlan?: string; linkType?: string; linkTypes?: readonly string[] };
type EditIn = { field: string; linkPlan?: string; linkTypes?: readonly string[] };
type ChangeIn = {
  type?: string;
  custom?: readonly CustomIn[];
  addCustom?: readonly CustomIn[];
  editCustom?: readonly EditIn[];
};

const thisPlan = (plan: string | undefined) =>
  plan === undefined || plan.trim() === '' || plan.trim().toLowerCase() === 'this';

/** change_card_types' card types named in another plan, as that plan's type ids (item-types.md "Card fields across
 *  plans" "Agents"): each `linkPlan` read once with the token's access. Answers the changes to apply, or the
 *  refusal's words (a plan the token can't open, a type that plan has not). */
export async function withCrossPlanTypeIds<C extends object>(
  api: ApiClient,
  changes: readonly C[],
  types: readonly ItemTypeDef[],
): Promise<{ ok: true; changes: C[] } | { ok: false; message: string }> {
  const cache = new Map<string, readonly ItemTypeDef[] | null>();
  const typesIn = async (plan: string) => {
    if (!cache.has(plan)) cache.set(plan, await linkPlanTypes(api, plan));
    return cache.get(plan)!;
  };
  const idsIn = async (plan: string, names: readonly string[]) => {
    const there = await typesIn(plan);
    if (!there) throw new Error(`You can't open plan ${plan}, so a field can't link to it.`);
    return names.map((n) => {
      const hit = resolveType(n, there);
      if (!hit.ok) throw new Error(`That plan has no card type "${n}".`);
      return hit.type.id;
    });
  };
  // The plan a field already links to, for an edit naming types without a plan.
  const planOf = (field: string) =>
    types
      .flatMap((t) => t.custom ?? [])
      .find((f) => f.id === field || statusKey(f.label) === statusKey(field))?.linkPlan;
  try {
    const out: C[] = [];
    for (const given of changes) {
      const change = given as ChangeIn;
      const custom = async (list: readonly CustomIn[] | undefined) =>
        list &&
        (await Promise.all(
          list.map(async (c) => {
            if (thisPlan(c.linkPlan)) return c;
            const plan = c.linkPlan!.trim();
            const named = [...(c.linkType ? [c.linkType] : []), ...(c.linkTypes ?? [])];
            const ids = await idsIn(plan, named);
            const { linkType: _one, ...rest } = c;
            return { ...rest, linkPlan: plan, linkTypes: ids };
          }),
        ));
      const edits =
        change.editCustom &&
        (await Promise.all(
          change.editCustom.map(async (e) => {
            const plan =
              e.linkPlan !== undefined
                ? thisPlan(e.linkPlan)
                  ? undefined
                  : e.linkPlan.trim()
                : planOf(e.field);
            if (!plan || !e.linkTypes) return e;
            return { ...e, linkTypes: await idsIn(plan, e.linkTypes) };
          }),
        ));
      const [c1, c2] = await Promise.all([custom(change.custom), custom(change.addCustom)]);
      out.push({
        ...given,
        ...(c1 ? { custom: c1 } : {}),
        ...(c2 ? { addCustom: c2 } : {}),
        ...(edits ? { editCustom: edits } : {}),
      } as C);
    }
    return { ok: true, changes: out };
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : String(err) };
  }
}
