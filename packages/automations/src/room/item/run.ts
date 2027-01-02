// One rule answering one trigger, for an item with no cards (liveworkspace/docs/specs/018-automations/automations.md
// "Runs, limits and loops", "Steps every app has", "Test Rule and Run Rule"; blueprint item-engine.md "A wake"). The
// same guarantees as the first app's runner: the run's id is a hash of the trigger and the rule, claimed on the
// Audit Trail before anything is done, so a retry never runs a rule twice for one trigger; then the day's budget,
// the chain (never its own change; a rule that keeps its changes to itself starts nothing; five rules deep), the
// conditions, with Pro on one of the owner's Automation Runs for the month, and the steps in order, a failed one stopping the run with those before it done. A Wait holds the
// rest for a run of its own; ten failures in a row pause the rule. A run never throws: anything unexpected is a
// failed run. A dry run (Test Rule) claims nothing, changes nothing and says what each step would do.
import { Failed, allHold } from '../../failed';
import {
  ITEM_RESUME_EVENT,
  ITEM_SETTLED_EVENT,
  eventTabName,
  itemNames,
  itemTriggerLine,
  itemValueResolver,
  sentenceText,
  stepWords,
  type ItemEvent,
  type ItemFillContext,
  type ItemHoldContext,
  type ItemIf,
  type ItemNames,
  type ItemOutline,
  type ItemPart,
  type ItemRule,
  type ItemRun,
  type ItemSummarise,
} from '../../item';
import { AUTOMATION_CHAIN_MAX } from '../../limits';
import type {
  AutomationActionLine,
  AutomationGone,
  AutomationOutgoing,
  AutomationResult,
  AutomationStepLine,
  AutomationSubject,
  AutomationWait,
} from '../../types';
import { fillValues } from '../../values';
import { sha256Hex } from '../automation-incoming';
import {
  budgetLineId,
  claimRun,
  dropRun,
  handRunId,
  monthLineId,
  noteLineOnce,
  runsToday,
  settleRun,
  settleWaiting,
} from '../automation-log';
import { sendMessages } from '../automation-sends';
import type { AutomationTally } from '../automation-telemetry';
import { WAIT_CONDITIONS, WAIT_RULE_CHANGED, holdRun, waitFullWords } from '../automation-waits';
import { SHARED_RUNNERS } from './actions';
import { chainOf } from '../../cross-app/chain';
import { CROSS_APP_LOOP } from '../../cross-app/words';
import { fillCrossAppStep, runCrossAppStep } from '../cross-app';
import {
  ANONYMISED_PERSON,
  isCrossAppKind,
  ruleKeyOf,
  type CrossAppChain,
  type CrossAppStep,
} from '@liveworkspace/index-client';
import { runSummarise, type AiCount } from './ai';
import type { ItemActionContext, ItemDeps, ItemSource, StepOutcome } from './kit';
import { stampLastSave } from './schema';
import { ITEM_TELEMETRY_ACTION, tallyItemRun } from './telemetry';
import type { RunWatch, WatchedOutcome } from './watch';
import { withItemWriter } from './writer';
import { RUNS_USED, runsOfMonthUsed } from '../tier';

export const CHAIN_STOPPED = `Chain stopped after ${AUTOMATION_CHAIN_MAX} rules`;
export const CHAIN_KEPT = 'Started by another rule’s change';
export const BUDGET_SPENT = 'Daily limit reached: rules run again tomorrow';
export const WENT_WRONG = 'Something went wrong';

// What one wake (or one request) reads once: the item, the runs started today and the AI asks made today.
export type ItemRunState = AiCount & {
  outline: ItemOutline | null;
  today: number;
  // The room's claims (AutomationStore.claims) when `today` was last right; absent, `today` is read at the claim.
  claims?: number;
  // A wake's counts; absent for Test Rule and Run Rule, which the browser counts.
  tally?: AutomationTally;
  // Set when a run never started for the day's budget (Run Rule answers 429 for it, any other null 500).
  spent?: boolean;
  // The rules whose budget line this state has seen written or there already, so a wake writes each once.
  noted?: Set<string>;
  // Set once a run was refused for the owner's month: the rest of the wake asks the service nothing more (Run Rule
  // answers 429 automation_runs_used for it).
  monthUsed?: boolean;
  // The rules whose month line this state has seen written or there already.
  monthNoted?: Set<string>;
};

// `hand`: a person asked for this run of a rule's steps (an app's own door, never Run Rule): no run is spent or counted
// against the day, and how it ends says nothing of the rule.
export type ItemRunOptions = { dry?: boolean; hand?: boolean };

// A message the connection holds too many of is tried again this much later.
const FULL_RETRY_MS = 60 * 60 * 1000;

export const itemRunId = (eventId: string, ruleId: string): Promise<string> =>
  sha256Hex(`${eventId}:${ruleId}`);

// The rule as a chain names it (`<app>:<item>:<rule>`).
const ownKey = (deps: ItemDeps, ruleId: string): string =>
  ruleKeyOf(deps.kit.crossApp?.app ?? 'livediagram', deps.kit.itemId, ruleId);

// Why a rule's change starts no further rule, or null when it may.
function chainStop(event: ItemEvent, deps: ItemDeps, rule: ItemRule): string | null {
  const heard = deps.kit.kinds.trigger(rule.trigger.kind)?.fromRules === true;
  // Always heard, so what stops it is the chain itself: this rule is in it already.
  if (
    event.cross?.rules.includes(ownKey(deps, rule.id)) &&
    (heard || event.kind === ITEM_SETTLED_EVENT)
  )
    return CROSS_APP_LOOP;
  if (event.role !== 'automation' || event.rule === undefined) return null;
  if (!heard && !deps.store.get(event.rule)?.chain) return CHAIN_KEPT;
  return (event.chain ?? 0) >= AUTOMATION_CHAIN_MAX ? CHAIN_STOPPED : null;
}

const action = (ok: boolean, text: string, gone?: AutomationGone): AutomationActionLine => ({
  kind: 'action',
  ok,
  text,
  ...(gone ? { gone } : {}),
});

// The day's budget spent: the rule's one Audit Trail line for the day, written if it is not there yet (one
// statement a rule a wake, never one a trigger).
function noteBudgetSpent(sql: ItemDepsSql, state: ItemRunState, rule: ItemRule, at: number): void {
  state.spent = true;
  state.noted ??= new Set();
  if (state.noted.has(rule.id)) return;
  state.noted.add(rule.id);
  noteLineOnce(sql, {
    id: budgetLineId(rule.id, at),
    ruleId: rule.id,
    ruleName: rule.name,
    subject: null,
    at,
    result: 'skipped',
    reason: BUDGET_SPENT,
    tookMs: 0,
    steps: [],
  } satisfies ItemRun);
}

// A step in another app's telemetry event (spec "Steps in other apps" "Telemetry").
export const crossAppEvent = (out: { ok: boolean; pause?: true; skip?: true; text: string }) =>
  out.ok
    ? 'CrossAppDone'
    : out.pause
      ? 'CrossAppNoAccess'
      : out.skip
        ? out.text.startsWith('Skipped') || out.text.startsWith('Stopped after')
          ? 'CrossAppLoop'
          : 'CrossAppCapped'
        : 'CrossAppFailed';
// The owner's month used: the rule's one Audit Trail line for the UTC day, as the budget's is written.
function noteMonthUsed(sql: ItemDepsSql, state: ItemRunState, rule: ItemRule, at: number): void {
  state.monthUsed = true;
  state.monthNoted ??= new Set();
  if (state.monthNoted.has(rule.id)) return;
  state.monthNoted.add(rule.id);
  noteLineOnce(sql, {
    id: monthLineId(rule.id, at),
    ruleId: rule.id,
    ruleName: rule.name,
    subject: null,
    at,
    result: 'skipped',
    reason: RUNS_USED,
    tookMs: 0,
    steps: [],
  } satisfies ItemRun);
}

// The owner's month of runs, spent for a run about to act (tier.ts).
async function monthOfRunsUsed(
  deps: Pick<ItemDeps, 'store' | 'tier'>,
  state: ItemRunState,
  at: number,
): Promise<boolean> {
  if (state.monthUsed) return true;
  return runsOfMonthUsed(deps.store, deps.tier, at);
}

type ItemDepsSql = ReturnType<ItemDeps['sql']>;

// A value in a step's own words, which a visitor's run leaves unfilled.
const VALUES = /\{\{[^{}]*\}\}/g;

/** One rule answering one trigger: the run, or null when it never started (its own change, the budget spent, the
 *  owner's month used, ran already, or a chain stop whose conditions did not hold). The budget spent sets
 *  `state.spent`, the month used `state.monthUsed`, and each writes the rule's one line for the day. */
export async function runItemRule(
  deps: ItemDeps,
  state: ItemRunState,
  rule: ItemRule,
  event: ItemEvent,
  opts: ItemRunOptions = {},
): Promise<ItemRun | null> {
  const watch = opts.dry ? null : (deps.kit.watch?.(rule, event) ?? null);
  const held: { why?: 'day' | 'month' } = {};
  const run = await runOne(deps, state, rule, event, opts, watch, held);
  watch?.over(run, held.why);
  return run;
}

async function runOne(
  deps: ItemDeps,
  state: ItemRunState,
  rule: ItemRule,
  event: ItemEvent,
  opts: ItemRunOptions,
  watch: RunWatch | null,
  held: { why?: 'day' | 'month' },
): Promise<ItemRun | null> {
  if (event.rule === rule.id) return null;
  const { kit, store } = deps;
  const { kinds } = kit;
  const sql = deps.sql();
  const at = Date.now();
  const dry = opts.dry === true;
  const hand = opts.hand === true;
  const hashed = await itemRunId(event.id, rule.id);
  const id = hand ? handRunId(hashed) : hashed;
  const def = kinds.trigger(rule.trigger.kind);
  // The steps are separate things to do, so one that fails is kept here and the rest go on.
  const keepsGoing = def?.keepsGoing === true;
  if (!dry) {
    // The day's count read again when another request claimed a run since this one last did, with no await before
    // the claim: runs at once never pass the day between them, and a wake alone reads it once.
    if (state.claims !== store.claims) state.today = runsToday(sql, at);
    if (!hand && state.today >= store.runsPerDay) {
      held.why = 'day';
      return (noteBudgetSpent(sql, state, rule, at), null);
    }
    if (!claimRun(sql, id, rule.id, at)) return null;
    store.claims += 1;
    state.claims = store.claims;
  }
  const lines: AutomationStepLine[] = [];
  let subject: AutomationSubject | null = null;
  let webhook: string | undefined;
  let waitsUntil: number | undefined;
  const resume = event.kind === ITEM_RESUME_EVENT;
  const end = (result: AutomationResult, reason?: string, gone?: AutomationGone): ItemRun => {
    const run: ItemRun = {
      id,
      ruleId: rule.id,
      ruleName: rule.name,
      subject,
      at,
      result,
      ...(reason ? { reason } : {}),
      ...(reason && gone ? { gone } : {}),
      tookMs: Date.now() - at,
      steps: lines,
      ...(waitsUntil !== undefined ? { waitsUntil } : {}),
      ...(resume && event.waited ? { afterWait: event.waited } : {}),
    };
    if (dry) return run;
    settleRun(sql, run);
    // The run a Wait held went on: its own row is done (what it did before the Wait stays).
    if (resume && event.origin) settleWaiting(sql, event.origin, 'done');
    // The day's budget counts what ran: a No Match is logged but costs nothing.
    if (result !== 'no_match') state.today += 1;
    if (
      !hand &&
      (result === 'done' || result === 'failed' || result === 'waiting') &&
      store.settle(rule.id, result === 'waiting' ? 'done' : result, reason ?? '', at, {
        ...(webhook ? { webhook } : {}),
        ...(reason && gone ? { gone } : {}),
      })
    )
      state.tally?.track(kit.category, ITEM_TELEMETRY_ACTION, 'AutomationPaused');
    if (state.tally) tallyItemRun(state.tally, kit.category, result, rule.trigger.kind);
    console.info('[automations] run', { result, trigger: rule.trigger.kind, tookMs: run.tookMs });
    return run;
  };
  try {
    if (!state.outline) {
      state.outline = await kit.outline();
      if (!dry) stampLastSave(sql, state.outline.editedAt);
    }
    const outline = state.outline;
    const names: ItemNames = itemNames(kit.itemWord, outline);
    lines.push(itemTriggerLine(rule, event, kinds, names));
    if (resume && rule.edited.at !== event.edited) return end('skipped', WAIT_RULE_CHANGED);
    const stop = chainStop(event, deps, rule);
    const open = event.tab === undefined ? undefined : outline.tabs.find((t) => t.id === event.tab);
    const tab = open ? { id: open.id, name: open.name, url: kit.tabUrl(open.id) } : null;
    // A tab since removed is still what the run is about, by the name its event kept.
    if (event.tab !== undefined)
      subject = {
        id: event.tab,
        title: tab?.name ?? eventTabName(event, names),
        ...(tab ? { url: tab.url } : {}),
      };
    const own = kit.values ? await kit.values(event, rule) : undefined;
    const carried = event.data?.['summary'];
    const filling: ItemFillContext = {
      event,
      outline,
      tab,
      // What a Summarise step before a Wait made rides the held event.
      summary: resume && typeof carried === 'string' ? carried : '',
      rule,
      now: at,
      timeZone: rule.timeZone,
      ...(own ? { own } : {}),
    };
    const resolve = itemValueResolver(kinds, filling);
    const fill = (text: string) => fillValues(text, resolve);
    const holding: ItemHoldContext = {
      event,
      now: at,
      timeZone: rule.timeZone,
      names,
      value: resolve,
    };
    const check = (conditions: readonly ItemPart[]) => {
      const all = allHold(conditions, (c) => {
        const def = kinds.condition(c.kind);
        return def
          ? def.holds(c, holding)
          : { ok: false, text: `${c.kind} is not a condition here` };
      });
      for (const line of all.lines) lines.push({ kind: 'condition', ...line });
      return all.ok;
    };
    const holds = check(rule.conditions);
    if (stop) {
      if (!holds) return (dropRun(sql, id), null);
      return end('skipped', stop);
    }
    if (!holds) return resume ? end('no_match', WAIT_CONDITIONS) : end('no_match');
    // The app may know the run would do nothing, or put it off: free either way.
    const before = !dry && !resume && !hand ? ((await kit.before?.(rule, event)) ?? null) : null;
    if (before && 'later' in before) return (dropRun(sql, id), null);
    if (before && 'skip' in before) {
      lines.push(action(false, before.skip));
      return end('skipped', before.skip);
    }
    if (before && 'pause' in before) {
      lines.push(action(false, before.pause));
      if (store.pauseNow(rule.id, before.pause, at))
        state.tally?.track(kit.category, ITEM_TELEMETRY_ACTION, 'AutomationPaused');
      return end('skipped', before.pause);
    }
    // The run acts: one of the owner's runs this month, spent before its first step (a run going on after a Wait
    // spent when it started). The month used drops the claim, so the run never started.
    if (!dry && !resume && !hand && !before && (await monthOfRunsUsed(deps, state, at))) {
      held.why = 'month';
      return (dropRun(sql, id), noteMonthUsed(sql, state, rule, at), null);
    }

    // The chain across apps this run goes on in: its event's, or one it starts.
    const cross: CrossAppChain = chainOf(event.cross, id);
    const source: ItemSource = {
      role: 'automation',
      rule: rule.id,
      chain: (event.chain ?? 0) + 1,
      ...(event.cross ? { cross } : {}),
    };
    const ctx: ItemActionContext = {
      rule,
      event,
      outline,
      names,
      tab,
      fill,
      source,
      cross,
      now: at,
    };
    // A step the day's limit held back skips only itself: the run goes on and is Skipped once the rest is done.
    let capped: string | undefined;
    const cap = (reason: string) => {
      capped ??= reason;
    };
    // The first failure of a run whose steps go on past one.
    let broke: { text: string; gone?: AutomationGone; webhook?: string } | undefined;
    // A failed step: the run ends here, or goes on and ends with it. Null: it goes on.
    const fail = (text: string, gone?: AutomationGone, about?: string): ItemRun | null => {
      if (!keepsGoing) {
        webhook = about;
        return end('failed', text, gone);
      }
      broke ??= { text, ...(gone ? { gone } : {}), ...(about ? { webhook: about } : {}) };
      return null;
    };
    const finish = (): ItemRun => {
      if (broke) {
        webhook = broke.webhook;
        return end('failed', broke.text, broke.gone);
      }
      return capped === undefined ? end('done') : end('skipped', capped);
    };
    // What a step says once it is done. A run someone outside set off never repeats their words here: the step's name
    // stands for the line its texts would fill.
    const doneText = (step: ItemPart, text: string): string =>
      def?.visitor === undefined
        ? text
        : `Done: ${sentenceText(stepWords(kinds, step, names)).replace(VALUES, '…')}`;
    // A watched step's start: what it is to pass over (null: nothing), or true when it is done already.
    const begun = (step: ItemPart, place: string): true | { except?: readonly string[] } => {
      const start = dry ? null : (watch?.begin(step, place) ?? null);
      if (!start) return {};
      if ('except' in start) return start;
      lines.push(action(true, start.skip));
      return true;
    };
    const ended = (step: ItemPart, place: string, outcome: WatchedOutcome) =>
      watch?.ended(step, place, outcome);
    // One action: what it would do (a dry run), or done through its runner inside the rule's own write window.
    // `answered`: what a step of the app's own said beside its line (nothing to do, or its author's right lost).
    let answered: Partial<Extract<StepOutcome, { ok: false }>> = {};
    const act = async (
      step: ItemPart,
      place: string,
      except?: readonly string[],
    ): Promise<AutomationActionLine> => {
      answered = {};
      const kind = kinds.action(step.kind);
      if (!kind) return action(false, `${step.kind} is not a step here`);
      if (dry) return action(true, kind.would(step, { fill, names }));
      const runner = SHARED_RUNNERS.get(step.kind);
      const mine = Object.hasOwn(kit.run, step.kind) ? kit.run[step.kind] : undefined;
      if (!runner && !mine) return action(false, `${kind.name} can’t run here`);
      try {
        const outcome = await withItemWriter(
          sql,
          { who: source, own: true },
          () =>
            runner
              ? runner(step, ctx, { deps, cap, ...(except ? { except } : {}) })
              : mine!(step, ctx),
          kind.writes !== false && deps.fed(),
        );
        if (!outcome.ok) answered = outcome;
        ended(step, place, outcome);
        return outcome.ok
          ? action(true, doneText(step, outcome.text))
          : action(false, outcome.text, outcome.gone);
      } catch (error) {
        if (error instanceof Failed) {
          ended(step, place, { ok: false, text: error.message });
          return action(false, error.message, (error as Failed).gone);
        }
        ended(step, place, { ok: false, text: WENT_WRONG });
        if (keepsGoing) {
          console.warn('[automations] step.threw', { kind: step.kind, error: String(error) });
          return action(false, WENT_WRONG);
        }
        throw error;
      }
    };
    let asked = 0;
    for (let i = resume ? (event.step ?? 0) : 0; i < rule.steps.length; i += 1) {
      const step = rule.steps[i]!;
      if (step.kind === 'wait') {
        const wait = step as unknown as AutomationWait;
        // A test plans past every Wait.
        if (dry) {
          lines.push(await act(step, String(i)));
          continue;
        }
        const going: ItemEvent = filling.summary
          ? { ...event, data: { ...event.data, summary: filling.summary } }
          : event;
        const until = holdRun(
          sql,
          id,
          rule.id,
          going,
          rule.edited.at,
          { hours: wait.hours, from: i + 1 },
          Date.now(),
        );
        if (until === null) {
          const full = waitFullWords(kit.itemWord);
          lines.push(action(false, full));
          return fail(full) ?? finish();
        }
        waitsUntil = until;
        // The room's alarm asks again: this run may be the earliest to go on.
        deps.wake();
        return end('waiting');
      }
      if (step.kind === 'notify' && !dry) {
        const message = step as unknown as AutomationOutgoing;
        const place = String(i);
        if (begun(step, place) === true) continue;
        const sent: AutomationActionLine[] = [];
        const out = await sendMessages(
          {
            client: kit.sends,
            itemId: kit.itemId,
            runId: watch?.key(step, place) ?? id,
            rule: rule.name,
            subject: tab ? { title: tab.name, url: tab.url } : null,
            at,
            // With Pro on, one of the owner's Automation Runs for the message, spent before it is pushed.
            ...(deps.tier && !hand
              ? { spend: (n: number) => deps.tier!.spend('automationRuns', n) }
              : {}),
          },
          [
            {
              step: i,
              line: 0,
              webhook: message.webhook,
              ...(message.name !== undefined ? { name: message.name } : {}),
              text: fill(message.text),
            },
          ],
          sent,
          0,
        );
        lines.push(sent[0]!);
        ended(step, place, {
          ok: sent[0]!.ok,
          text: sent[0]!.text,
          ...(out.full ? { limit: { until: Date.now() + FULL_RETRY_MS } } : {}),
          ...(out.skipped !== undefined ? { month: true as const } : {}),
        });
        // Held back for the owner's month, with nothing wrong with the rule: the run goes on and is Skipped.
        if (out.skipped !== undefined) cap(out.skipped);
        else if (out.failed !== undefined) {
          const over = fail(out.failed, undefined, out.webhook);
          if (over) return over;
        }
        continue;
      }
      if (step.kind === 'ai' && !dry) {
        const summarised = await runSummarise(deps, state, step as unknown as ItemSummarise, {
          id,
          asked,
          tab: event.tab,
          now: at,
        });
        lines.push(summarised.line);
        if (summarised.line.ai) asked += 1;
        if (summarised.capped) cap(summarised.capped);
        else if (!summarised.line.ok) {
          const over = fail(summarised.line.text);
          if (over) return over;
        }
        filling.summary = summarised.summary ?? '';
        continue;
      }
      if (isCrossAppKind(step.kind) && !dry) {
        const place = String(i);
        if (begun(step, place) === true) continue;
        const out = await runCrossAppStep(
          {
            client: kit.crossApp?.client ?? null,
            sql,
            app: kit.crossApp?.app ?? 'livediagram',
            itemId: kit.itemId,
            rule: { id: rule.id, name: rule.name, timeZone: rule.timeZone },
            // A closed account is nobody to act as: the rule waits for someone to take it over.
            author: rule.edited.by.id === ANONYMISED_PERSON ? null : rule.edited.by.id,
            from: { title: outline.name, url: tab?.url ?? outline.url },
            chain: cross,
            key: watch?.key(step, place) ?? `${id}:${i}`,
            now: at,
          },
          kit.crossApp ? fillCrossAppStep(step as unknown as CrossAppStep, fill) : null,
        );
        lines.push(action(out.ok, out.ok ? doneText(step, out.text) : out.text));
        ended(step, place, out);
        state.tally?.track(kit.category, ITEM_TELEMETRY_ACTION, crossAppEvent(out));
        if (out.ok) continue;
        if (out.skip) {
          cap(out.text);
          continue;
        }
        if (out.pause && !keepsGoing && !hand && store.pauseNow(rule.id, out.text, at))
          state.tally?.track(kit.category, ITEM_TELEMETRY_ACTION, 'AutomationPaused');
        const over = fail(out.text);
        if (over) return over;
        continue;
      }
      const branch = step.kind === 'if' ? (step as unknown as ItemIf) : null;
      const held = branch ? check(branch.conditions) : true;
      const list = branch ? (held ? branch.then : branch.else) : [step];
      for (const [j, one] of list.entries()) {
        const place = branch ? `${i}.${held ? 'then' : 'else'}.${j}` : String(i);
        // A step this app no longer offers is never run: its line says why, the rest goes on, and the run ends
        // Skipped with the reason (automations.md "A step an app no longer offers").
        const gone = kinds.action(one.kind) ? undefined : kinds.unavailable(one.kind);
        if (gone) {
          lines.push(action(false, gone.reason));
          cap(gone.reason);
          continue;
        }
        const start = begun(one, place);
        if (start === true) continue;
        const line = await act(one, place, start.except);
        lines.push(line);
        if (line.ok) continue;
        if (answered.skip) {
          cap(line.text);
          continue;
        }
        if (answered.pause && !keepsGoing && !hand && store.pauseNow(rule.id, line.text, at))
          state.tally?.track(kit.category, ITEM_TELEMETRY_ACTION, 'AutomationPaused');
        const over = fail(line.text, line.gone);
        if (over) return over;
      }
    }
    return finish();
  } catch (error) {
    console.warn('[automations] run.threw', { error: String(error) });
    state.tally?.track(kit.category, ITEM_TELEMETRY_ACTION, 'AutomationCrashed');
    try {
      return end('failed', WENT_WRONG);
    } catch (settling) {
      console.warn('[automations] run.unsettled', { error: String(settling) });
      return null;
    }
  }
}
