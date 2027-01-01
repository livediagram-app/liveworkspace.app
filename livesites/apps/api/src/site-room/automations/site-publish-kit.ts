// What the site's own kinds do when a rule runs (docs/specs/013-workspace/automations.md; blueprint automations.md
// "The kit"): Publish Site and Show or Hide a Section, the values and conditions a rule names, which runs are free or
// put off, and what a rule counts from. A run reads the site through one RuleSite (publish/rule-publish.ts), as its
// rule's author, so what its condition compared is what its publish sends.

import {
  CARD_COLUMN,
  CARD_TITLE,
  CHANGES_WAITING,
  CONNECTED_CHANGED,
  isTimedRule,
  PROBLEMS_FOUND,
  PROBLEM_COUNT,
  PUBLISH_SITE,
  SHOW_SECTION,
  SITE_ADDRESS,
  SITE_CHANGES,
  SITE_PROBLEMS,
  SITE_UNPUBLISHED,
  WAITING_COUNT,
  stepsOf,
  type ConnectedChanged,
  type ShowSection,
} from '@livesites/design/automations';
import { setSectionShown } from '@livesites/design/site';
import type { AutomationPerson } from '@liveworkspace/automations';
import {
  isDateEnd,
  itemValueNames,
  type ItemEvent,
  type ItemPart,
  type ItemRule,
} from '@liveworkspace/automations/item';
import {
  deferSettle,
  RUNS_USED,
  type ItemActionContext,
  type ItemMailer,
  type ItemRoomKit,
  type RunBefore,
  type StepOutcome,
} from '@liveworkspace/automations/room';
import {
  ANONYMISED_PERSON,
  CROSS_APP_CHAIN_RULES_MAX,
  ruleKeyOf,
  type CrossAppChain,
} from '@liveworkspace/index-client';
import { siteRoomOps } from '../../changesets/site';
import { readStoredTab } from '../../changesets/stored-tab';
import { writeTabAtRev } from '../../changesets/tab-fields';
import { WRITE_ATTEMPTS } from '../../changesets/write';
import { savedSiteRefs } from '../../publish/site-refs';
import { CONNECTED_PUBLISH_EVERY_MS } from '../../publish/constants';
import { ensurePublishSchema, metaDelete, metaGet, metaSet } from '../../publish/publish-schema';
import { publishByRule, publishIdle, RuleSite } from '../../publish/rule-publish';
import { problemWords, SOURCES_EDITED, WAITING_SINCE } from '../../publish/run-publish';
import { partWords } from '../../publish/waiting';
import { relayRoomOps } from '../../room-client';
import type { SiteEnv } from '../../types';
import { readSiteItemOutline } from '../site-content';
import type { SiteRoom } from '../site-room';
import { ownerOfSite } from './site-owner';
import { movedCard, type MovedCard } from './card-moves';
import { timedRunners } from './timed-steps';
import { ANSWER_CARD, CONTACT_ANSWERED } from '@livesites/design/automations';

// When the last publish connected content made went live, and what it was about (the From group's "Last: …").
export const REPUBLISHED = 'republished';

const publishes = (rule: ItemRule): boolean => stepsOf(rule).some((a) => a.kind === PUBLISH_SITE);
const conditionsOf = (rule: ItemRule): ItemPart[] => [
  ...rule.conditions,
  ...rule.steps.flatMap((s) => (s.kind === 'if' ? ((s['conditions'] ?? []) as ItemPart[]) : [])),
];

/** The rule's author as a step acts: null for a closed account, who is nobody to act as. */
const authorOf = (rule: Pick<ItemRule, 'edited'>): AutomationPerson | null =>
  rule.edited.by.id === ANONYMISED_PERSON ? null : rule.edited.by;

/** The chain an event of this rule's publish carries on: the run's, this rule added. */
export const chainWith = (cross: CrossAppChain, key: string): CrossAppChain => ({
  ...cross,
  rules: [...cross.rules, key].slice(-CROSS_APP_CHAIN_RULES_MAX),
});

type Kit = Required<Pick<ItemRoomKit, 'run' | 'values' | 'before' | 'watch' | 'since' | 'owns'>>;

export function sitePublishKit(
  room: SiteRoom,
  env: SiteEnv,
  siteId: string,
  mail: ItemMailer | null,
): Kit {
  const db = env.SITE_DB;
  // A run's reading of the site, by its event and rule; let go with the event.
  const sites = new WeakMap<ItemEvent, Map<string, RuleSite>>();
  const siteFor = (event: ItemEvent, rule: ItemRule): RuleSite => {
    const byRule = sites.get(event) ?? new Map<string, RuleSite>();
    sites.set(event, byRule);
    let site = byRule.get(rule.id);
    if (!site) byRule.set(rule.id, (site = new RuleSite(env, siteId, authorOf(rule)?.id ?? null)));
    return site;
  };

  const publish = async (_step: ItemPart, ctx: ItemActionContext): Promise<StepOutcome> => {
    const { rule, event } = ctx;
    const key = ruleKeyOf('livesites', siteId, rule.id);
    const out = await publishByRule({
      site: siteFor(event, rule),
      author: authorOf(rule),
      rule: {
        key,
        id: rule.id,
        name: rule.name,
        chain: ctx.source.chain,
        cross: chainWith(ctx.cross, key),
      },
      mail,
      owner: () => ownerOfSite(env, siteId),
    });
    // Told again once this run is written, with what it left on the rule (site-room.ts alarm).
    room.rulesPublished = true;
    if (out.ok && rule.trigger.kind === CONNECTED_CHANGED)
      await metaSet(
        db,
        REPUBLISHED,
        JSON.stringify({
          at: Date.now(),
          source: String(event.data?.['source.id'] ?? ''),
          name: String(event.data?.['source.name'] ?? ''),
          edits: Number(event.data?.['source.edits'] ?? 1),
        }),
      );
    return out;
  };

  const timed = timedRunners(room);
  // The card that moved, read once a run: what its values say, and whether there was one.
  const moved = new WeakMap<ItemEvent, Map<string, Promise<MovedCard | null>>>();
  const moveOf = (event: ItemEvent, rule: ItemRule): Promise<MovedCard | null> | null => {
    const { moves } = rule.trigger as unknown as ConnectedChanged;
    if (rule.trigger.kind !== CONNECTED_CHANGED || !moves || !event.ruleId) return null;
    const byRule = moved.get(event) ?? new Map<string, Promise<MovedCard | null>>();
    moved.set(event, byRule);
    let one = byRule.get(rule.id);
    if (!one)
      byRule.set(rule.id, (one = movedCard(siteFor(event, rule), rule, event.data?.['source.id'])));
    return one;
  };

  const show = async (part: ItemPart, ctx: ItemActionContext): Promise<StepOutcome> => {
    const step = part as unknown as ShowSection;
    if (step.live) return timed.put(part, ctx);
    // At an On a Date's end, what went up comes down.
    const shown = isDateEnd(ctx.event) ? !step.show : step.show;
    const words = `“${step.name ?? 'the section'}”`;
    const by = authorOf(ctx.rule) ?? ctx.rule.edited.by;
    for (let attempt = 1; attempt <= WRITE_ATTEMPTS; attempt += 1) {
      const { tabs } = await readSiteItemOutline(env, siteId);
      const stored = await firstSiteTab(env, siteId, tabs);
      const site = stored?.tab.site;
      if (!stored || !site?.sections.some((s) => s.id === step.section))
        return { ok: false, text: 'The section it changes is gone' };
      const next = {
        ...stored.tab,
        site: setSectionShown(site, step.section, shown, step.except ?? []),
      };
      if (next.site === site)
        return { ok: true, text: `${words} was ${shown ? 'shown' : 'hidden'} already` };
      const wrote = await writeTabAtRev(env, {
        siteId,
        tabId: stored.tab.id,
        stored,
        next,
        author: by,
        tokenId: null,
        tokenName: null,
      });
      if (wrote.kind === 'too_large') return { ok: false, text: 'The site is too large to change' };
      if (wrote.kind === 'stale') continue;
      await relayRoomOps(env, siteId, siteRoomOps(stored.tab, next), '[automations]');
      // What waits has changed: the publish after it compares again.
      sites.get(ctx.event)?.delete(ctx.rule.id);
      return { ok: true, text: `${shown ? 'Showed' : 'Hid'} ${words}` };
    }
    return { ok: false, text: 'The site kept changing, so the section was left as it is' };
  };

  return {
    run: {
      [PUBLISH_SITE]: publish,
      [SHOW_SECTION]: show,
      [ANSWER_CARD]: (step, ctx) => room.enquiries.card(step, ctx),
      ...timed.run,
    },

    // What each step of a rule that answers a contact form came to (enquiries/enquiry-keeper.ts).
    watch: (rule, event) =>
      rule.trigger.kind === CONTACT_ANSWERED ? room.enquiries.watch(rule, event) : null,

    async values(event, rule) {
      const named = new Set(itemValueNames([rule.conditions, rule.steps]));
      const asks = new Set(conditionsOf(rule).map((c) => c.kind));
      const sends = publishes(rule);
      const own = await room.enquiries.values(event, rule, named, conditionsOf(rule));
      const site = siteFor(event, rule);
      const card = await moveOf(event, rule);
      if (card) Object.assign(own, { [CARD_TITLE]: card.title, [CARD_COLUMN]: card.column });
      if (named.has(SITE_ADDRESS) || sends) own[SITE_ADDRESS] = await site.address();
      const wantsChanges =
        event.data?.[SITE_CHANGES] === undefined && (named.has(SITE_CHANGES) || sends);
      if (wantsChanges || asks.has(SITE_UNPUBLISHED)) {
        const { parts } = await site.waiting();
        own[WAITING_COUNT] = String(parts.length);
        if (wantsChanges) own[SITE_CHANGES] = partWords(parts);
      }
      const wantsProblems = event.data?.[PROBLEMS_FOUND] === undefined && named.has(PROBLEMS_FOUND);
      if (wantsProblems || asks.has(SITE_PROBLEMS)) {
        const problems = await site.problems();
        own[PROBLEM_COUNT] = String(problems.length);
        if (wantsProblems) own[PROBLEMS_FOUND] = problemWords(problems);
      }
      return own;
    },

    async before(rule, event): Promise<RunBefore | null> {
      if (rule.trigger.kind === CONTACT_ANSWERED) {
        const answer = await room.enquiries.before(rule, event);
        if (answer) return answer;
      }
      // Only when a card moved to where the trigger says; seen is kept whether or not one did.
      const move = moveOf(event, rule);
      if (move) {
        const card = await move;
        const { moves } = rule.trigger as unknown as ConnectedChanged;
        if (!card) return { skip: `No card moved to “${moves!.to}”` };
      }
      if (isTimedRule(rule) && room.timed) {
        // Paid for as it went up, so nothing holds it back from coming down.
        if (isDateEnd(event)) return { paid: true };
        const held = await room.timed.holdsBack(rule, event.at);
        if (held) return { skip: held };
        return (await room.timed.pays(rule, event.at)) ? { paid: true } : { skip: RUNS_USED };
      }
      if (!publishes(rule)) return null;
      if (rule.trigger.kind === CONNECTED_CHANGED && event.ruleId) {
        await ensurePublishSchema(db);
        const last = await metaGet(db, REPUBLISHED);
        const until = last
          ? Number((JSON.parse(last) as { at: number }).at) + CONNECTED_PUBLISH_EVERY_MS
          : 0;
        if (until > Date.now()) {
          deferSettle(room.automations, event, until);
          return { later: true };
        }
      }
      // Free only for a rule that would do nothing else.
      if (!rule.steps.every((s) => s.kind === PUBLISH_SITE)) return null;
      const idle = await publishIdle(siteFor(event, rule));
      return idle ? { skip: idle } : null;
    },

    async since(kind) {
      if (kind !== CHANGES_WAITING) return null;
      const site = new RuleSite(env, siteId, null);
      const pc = await site.pc();
      if (!pc) return null;
      const [{ parts }, edited, since] = await Promise.all([
        site.waiting(),
        metaGet(db, SOURCES_EDITED),
        metaGet(db, WAITING_SINCE),
      ]);
      if (parts.length === 0 && edited === null) {
        // Undone, or never there: the next change starts a stretch of its own.
        if (since !== null) await metaDelete(db, WAITING_SINCE);
        return null;
      }
      return since === null ? null : Number(since);
    },

    owns: async (field, ids) => {
      const refs = await savedSiteRefs(db, siteId);
      const have =
        field === 'section'
          ? refs.sections
          : field === 'node'
            ? refs.nodes
            : field === 'change'
              ? new Set(room.automations.store.list().map((r) => r.id))
              : field === 'form'
                ? refs.forms
                : // Whether a plan can still be reached is liveplanner's to say, which the form's settings ask.
                  field === 'planId'
                  ? new Set(ids)
                  : refs.sources;
      return new Set(ids.filter((id) => have.has(id)));
    },
  };
}

// The item's site tab as stored: the first that carries a site, as a publish reads it.
async function firstSiteTab(env: SiteEnv, siteId: string, tabs: readonly { id: string }[]) {
  for (const { id } of tabs) {
    const stored = await readStoredTab(env, siteId, id);
    if (stored?.tab.site) return stored;
  }
  return null;
}
