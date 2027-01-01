// What the steps of a timed change do when a rule runs (docs/specs/040-publishing/timed-changes.md; blueprint
// timed-changes.md "The steps"). A rule's notice and its parts go up in one publish, not one each: each step hands
// over what it puts up, and the last one before a wait, or before steps that may not run, sends them together. At an
// On a Date's end the first takes them all down.
import {
  isDateEnd,
  type ItemEvent,
  type ItemPart,
  type ItemRule,
} from '@liveworkspace/automations/item';
import type {
  ItemActionContext,
  ItemActionRunner,
  StepOutcome,
} from '@liveworkspace/automations/room';
import {
  CHANGE_PART,
  isTimedStep,
  partsOfStep,
  PUT_BACK,
  SHOW_NOTICE,
  stepAsks,
  type PutBack,
} from '@livesites/design/automations';
import type { TimedPart } from '@livesites/design/site';
import { askFirst } from '../../publish/timed/asks';
import type { SiteRoom } from '../site-room';

type Batch = { parts: TimedPart[]; asks: boolean; sent: boolean };

/** Whether another step of the same publish is sure to come after `step`. */
export function moreComes(rule: Pick<ItemRule, 'steps'>, step: ItemPart): boolean {
  const after = (list: readonly ItemPart[], at: number): boolean => {
    for (const next of list.slice(at + 1)) {
      // Past a wait, or steps that may not run, nothing is sure.
      if (next.kind === 'wait' || next.kind === 'if') return false;
      if (isTimedStep(next)) return true;
    }
    return false;
  };
  for (const [i, top] of rule.steps.entries()) {
    if (top === step) return after(rule.steps, i);
    if (top.kind !== 'if') continue;
    for (const branch of [top['then'], top['else']] as (ItemPart[] | undefined)[]) {
      const at = branch?.indexOf(step) ?? -1;
      if (at >= 0) return after(branch!, at) || after(rule.steps, i);
    }
  }
  return false;
}

export function timedRunners(room: SiteRoom): {
  put: ItemActionRunner;
  run: Readonly<Record<string, ItemActionRunner>>;
} {
  const batches = new WeakMap<ItemEvent, Map<string, Batch>>();
  const batchOf = (event: ItemEvent, rule: string): Batch => {
    const byRule = batches.get(event) ?? new Map<string, Batch>();
    batches.set(event, byRule);
    const batch = byRule.get(rule) ?? { parts: [], asks: false, sent: false };
    byRule.set(rule, batch);
    return batch;
  };

  const put = async (step: ItemPart, ctx: ItemActionContext): Promise<StepOutcome> => {
    const { rule, event } = ctx;
    // Told again once this run is written (site-room.ts alarm).
    room.rulesPublished = true;
    if (isDateEnd(event)) return room.timed.lower(rule.id);
    const batch = batchOf(event, rule.id);
    batch.parts.push(...partsOfStep(step, (words) => ctx.fill(words)));
    // Read from the step's own words, whatever the stored rule says of asking.
    batch.asks ||= stepAsks(step);
    if (moreComes(rule, step)) return { ok: true, text: 'Goes up with the next step' };
    const { parts, asks } = batch;
    const adds = batch.sent || event.kind === 'resume';
    Object.assign(batch, { parts: [], asks: false, sent: true });
    if (parts.some((p) => p.kind === 'notice' && !p.notice.words.trim()))
      return { ok: false, text: 'Its words came out empty, so nothing was put up', skip: true };
    const at = { moment: event.at, parts };
    return asks
      ? askFirst(room.requireEnv(), room.siteId!, rule, at)
      : room.timed.put(rule, { ...at, adds });
  };

  const back = async (step: ItemPart, ctx: ItemActionContext): Promise<StepOutcome> => {
    room.rulesPublished = true;
    return room.timed.lower((step as unknown as PutBack).change || ctx.rule.id);
  };

  return { put, run: { [SHOW_NOTICE]: put, [CHANGE_PART]: put, [PUT_BACK]: back } };
}
