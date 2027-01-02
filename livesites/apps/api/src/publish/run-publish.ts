// One publish at a time per site, and what the site's rules and its panel hear of it (docs/specs/013-workspace/
// automations.md "Triggers of its own"; docs/specs/040-publishing/publishing.md "Publishing by a rule"): the one path a
// person's press and a rule both take. Site Published once it is live, Publish Failed when it was stopped; what waited
// is cleared once it has gone.

import { queueEvent } from '@liveworkspace/automations/room';
import type { ItemEvent } from '@liveworkspace/automations/item';
import type { AutomationPerson } from '@liveworkspace/automations';
import type { CrossAppChain } from '@liveworkspace/index-client';
import { PUBLISH_FAILED, SITE_PUBLISHED } from '@livesites/design/automations';
import type { PublishEvent, PublishProblem, StoppedPublish } from '@livesites/api-schema/publish';
import type { SiteEnv } from '../types';
import { RUNNING_WAIT_MS, STOPPED } from './constants';
import { metaDelete, metaDeleteUnder, metaSet } from './publish-schema';
import { PublishFailure, publishSite, type PublishContext } from './publish-service';
import { liveManifest, partWords, siteParts } from './waiting';
import { clearing, copying } from './files-turn';

/** Publishes under way, by site: one at a time, and a rule waits for the one before it. */
const running = new Map<string, Promise<unknown>>();

export const publishRunning = (siteId: string): boolean => running.has(siteId);

/** The publish under way ends, whatever comes of it, or `ms` pass. */
export const publishSettled = (siteId: string, ms: number): Promise<boolean> =>
  settled(running, siteId, ms);

async function settled(
  under: ReadonlyMap<string, Promise<unknown>>,
  siteId: string,
  ms: number,
): Promise<boolean> {
  const one = under.get(siteId);
  if (!one) return true;
  let timer: ReturnType<typeof setTimeout> | undefined;
  await Promise.race([
    one.catch(() => {}),
    new Promise((done) => {
      timer = setTimeout(done, ms);
    }),
  ]);
  clearTimeout(timer);
  return !under.has(siteId);
}

/** `work`, which deletes the site's published files, with no publish or copy (files-turn.ts) under way and none begun
 *  until it ends. Null, and nothing done, while one is. */
export async function clearInTurn<T>(siteId: string, work: () => Promise<T>): Promise<T | null> {
  if (running.has(siteId) || clearing.has(siteId) || copying.has(siteId)) return null;
  const one = work();
  clearing.set(siteId, one);
  try {
    return await one;
  } finally {
    clearing.delete(siteId);
  }
}

// Files being deleted are gone before a publish puts any there.
async function cleared(siteId: string): Promise<void> {
  if (!(await settled(clearing, siteId, RUNNING_WAIT_MS)))
    throw new PublishFailure('publish_running', 'This site is busy. Try again in a minute.', 409);
}

/** `work` with the site's publishing to itself, once what is under way has ended: two that waited go one after the
 *  other. Throws when it is still under way after the wait. */
export async function inTurn<T>(siteId: string, work: () => Promise<T>): Promise<T> {
  const until = Date.now() + RUNNING_WAIT_MS;
  // Read again after each wait: another that waited may have gone first.
  while (running.has(siteId) || clearing.has(siteId)) {
    await cleared(siteId);
    if (Date.now() >= until || !(await publishSettled(siteId, RUNNING_WAIT_MS)))
      throw new PublishFailure('publish_running', 'This site is being published already.', 409);
  }
  const one = work();
  running.set(siteId, one);
  try {
    return await one;
  } finally {
    running.delete(siteId);
  }
}

// The keys a publish that went live clears: what waited, and who was told of the last stop (rule-publish.ts).
export const WAITING_SINCE = 'waiting_since';
export const SOURCES_EDITED = 'sources_edited';
export const TOLD = 'told';
// How many edits each source has had since the last publish.
export const EDITS = 'edits';

/** The rule publishing: what its history row and its events say, and the chain its events carry on. */
export type PublishingRule = {
  // The rule as a chain names it, and its id when it is one of this site's.
  key: string;
  id?: string;
  name: string;
  chain: number;
  cross: CrossAppChain;
};

export type RunInput = {
  name?: string;
  by: string;
  byName: string | null;
  rule?: PublishingRule;
  /** The covered parts a person's own words show in from now on (Show Mine Now), by key. */
  mine?: readonly string[];
};

// Refused before it began: nothing was published, and nothing failed either.
const NOT_BEGUN: ReadonlySet<string> = new Set([
  'publish_limited',
  'publish_running',
  'name_invalid',
  'name_taken',
  'not_published',
  'taken_down',
]);
export const failedOnceBegun = (error: string): boolean => !NOT_BEGUN.has(error);

/** A publish's problems as a message says them: the first few, and how many more. */
export function problemWords(problems: readonly PublishProblem[], message = ''): string {
  if (problems.length === 0) return message;
  const said = [...new Set(problems.map((p) => p.message))];
  const more = said.length - 5;
  return `${said.slice(0, 5).join(' ')}${more > 0 ? ` And ${more} more.` : ''}`;
}

// The event a rule hears: by whoever pressed, or by the rule, never the rule that made it nor one in its chain.
function eventOf(input: RunInput, event: Pick<ItemEvent, 'id' | 'kind' | 'data'>): ItemEvent {
  const { rule } = input;
  const by: AutomationPerson = {
    id: input.by,
    name: rule ? `Automation · ${rule.name}` : (input.byName ?? 'Someone'),
    color: rule ? '#7c3aed' : '#94a3b8',
  };
  return {
    ...event,
    at: Date.now(),
    by,
    role: rule ? 'automation' : 'editor',
    ...(rule
      ? { ...(rule.id ? { rule: rule.id } : {}), chain: rule.chain, cross: rule.cross }
      : {}),
  };
}

export async function runPublish(
  env: SiteEnv,
  pc: PublishContext,
  input: RunInput,
  emit: (e: PublishEvent) => void,
): Promise<Awaited<ReturnType<typeof publishSite>>> {
  while (clearing.has(pc.siteId)) await cleared(pc.siteId);
  // Two presses at the same moment: checked where the first is noted, with nothing awaited between.
  if (running.has(pc.siteId))
    throw new PublishFailure('publish_running', 'This site is being published already.', 409);
  const work = publish(env, pc, input, emit);
  running.set(pc.siteId, work);
  try {
    return await work;
  } finally {
    running.delete(pc.siteId);
  }
}

async function publish(
  env: SiteEnv,
  pc: PublishContext,
  input: RunInput,
  emit: (e: PublishEvent) => void,
): Promise<Awaited<ReturnType<typeof publishSite>>> {
  // What is live before it, read only when a rule will be told what changed.
  const hears = (kind: string) => env.AUTOMATIONS?.kinds.has(kind) === true;
  // Every form it is about to publish has its rule, so the first answer has somewhere to go.
  await env.ENQUIRIES?.meetSaved();
  const before = hears(SITE_PUBLISHED) ? await liveManifest(pc) : null;
  const parts = before ? await siteParts(pc, before) : null;
  try {
    // What is up goes on top of the new copy (timed-changes.md "The layer").
    const up = (await env.TIMED?.partsFor(input.mine ?? [])) ?? [];
    const done = await publishSite(
      pc,
      {
        ...(up.length ? { parts: up } : {}),
        ...(input.name === undefined ? {} : { name: input.name }),
        by: input.by,
        byName: input.rule ? `Automation: ${input.rule.name}` : input.byName,
        ...(input.rule ? { rule: input.rule.key } : {}),
      },
      emit,
    );
    await metaDelete(pc.db, WAITING_SINCE, SOURCES_EDITED, TOLD, EDITS);
    await metaDeleteUnder(pc.db, STOPPED);
    await env.TIMED?.published(done, input.mine ?? []);
    env.PUBLISH_CHANGED?.();
    if (hears(SITE_PUBLISHED))
      queueEvent(
        env,
        eventOf(input, {
          id: `published:${done.buildId}`,
          kind: SITE_PUBLISHED,
          data: {
            'site.changes': partWords(parts ?? (await siteParts(pc, null))),
            'site.problems': problemWords(done.warnings),
          },
        }),
      );
    return done;
  } catch (err) {
    const f = err instanceof PublishFailure ? err : null;
    if (!f || failedOnceBegun(f.error)) {
      const problems = f?.extra.problems ?? [];
      queueEvent(
        env,
        eventOf(input, {
          id: `failed:${crypto.randomUUID()}`,
          kind: PUBLISH_FAILED,
          data: { 'site.problems': problemWords(problems, f?.message ?? UNFINISHED) },
        }),
      );
    }
    throw err;
  }
}

export const UNFINISHED = 'Publishing didn’t finish. Nothing changed on the live site.';

/** What a rule's stopped publish leaves for the panel, until a publish goes live: that rule's last. */
export const keepStopped = (
  pc: Pick<PublishContext, 'db'>,
  ruleKey: string,
  stopped: StoppedPublish,
): Promise<void> => metaSet(pc.db, `${STOPPED}${ruleKey}`, JSON.stringify(stopped));
