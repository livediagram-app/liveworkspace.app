// A publish made by a rule (docs/specs/013-workspace/automations.md "Publish Site"): the Publish button's own path
// (run-publish.ts), as the rule's author, checked at this moment. The index says whether the author may edit the whole
// site now, and reads what the site shows as them (connected/reader-env.ts authorReaderFor); neither answer is kept.
// It never makes a first publish, never puts back a site taken offline, keeps to the rules' share of the hour, and
// does nothing when nothing is new. A stopped publish leaves the live site as it was and tells the site's owner.

import type { ItemMailer, StepOutcome } from '@liveworkspace/automations/room';
import { CROSS_APP_NO_AUTHOR } from '@liveworkspace/automations/cross-app';
import type { ConnectedReader } from '@liveworkspace/connected-content';
import type { StoppedPublish } from '@livesites/api-schema/publish';
import { authorReaderFor, personOpens, readOnce } from '../connected/reader-env';
import { publishedConnected } from '../connected/publish-connected';
import { checkedReader, isAccount, mayName } from '../connected/source-check';
import { readSourcePeople } from '../connected/source-people';
import { publishablePlacedImageIds } from '../db';
import { indexAppClient, indexFor } from '../index-service';
import { readSiteMeta } from '../site-room/site-content';
import type { SiteEnv } from '../types';
import { HOUR_MS, RULE_PUBLISH_PER_HOUR, RUNNING_WAIT_MS, STOPPED_PROBLEMS_MAX } from './constants';
import { publishContextOf } from './publish-context';
import { publishingOn } from './publish-env';
import { ensurePublishSchema, metaGet, metaSet } from './publish-schema';
import {
  PublishFailure,
  savedSite,
  siteProblems,
  urlOf as urlOfSite,
  type PublishContext,
} from './publish-service';
import {
  failedOnceBegun,
  keepStopped,
  problemWords,
  publishSettled,
  runPublish,
  TOLD,
  UNFINISHED,
  type PublishingRule,
} from './run-publish';
import { liveManifest, siteParts, sourceParts, type Live } from './waiting';

export const NOTHING_NEW = 'Nothing new to publish';
export const NO_SITE_ACCESS = 'Stopped: no access to this site';
export const FIRST_BY_HAND = 'Publish this site once by hand first';
export const TAKEN_OFFLINE =
  'This site was unpublished by hand, so it stays offline until someone publishes it';
export const RULES_LIMIT = `This site’s rules have published ${RULE_PUBLISH_PER_HOUR} times in the last hour; the rest is kept for people`;
export const STILL_RUNNING = 'Another publish of this site is still under way';
const NOT_SET_UP = 'Publishing isn’t set up here';
const HELD = 'This site can’t be published';
const UNREACHED =
  'Couldn’t check that the rule’s author can still edit this site; nothing was published';
const TOO_MANY = 'The rule’s author has published too often in the last minute';

const skip = (text: string): StepOutcome => ({ ok: false, text, skip: true });
const failed = (text: string): StepOutcome => ({ ok: false, text });
const pause = (text: string): StepOutcome => ({ ok: false, text, pause: true });

/** A site as one run of a rule reads it, as the rule's author: made for that run and gone with it. */
export class RuleSite {
  readonly env: SiteEnv;
  readonly siteId: string;
  readonly author: string | null;
  private context: Promise<PublishContext | null> | undefined;
  private reader: ConnectedReader | null | undefined;
  private live: Promise<Live | null> | undefined;
  private found: Promise<{ parts: string[]; unread: boolean }> | undefined;

  constructor(env: SiteEnv, siteId: string, author: string | null) {
    this.env = env;
    this.siteId = siteId;
    this.author = author;
  }

  /** The publish's context, or null where publishing isn't set up or there is no site. */
  pc(): Promise<PublishContext | null> {
    this.context ??= (async () => {
      const meta = await readSiteMeta(this.env, this.siteId);
      if (!meta || !publishingOn(this.env)) return null;
      const { pc } = await publishContextOf(this.env, this.siteId, meta);
      await ensurePublishSchema(pc.db);
      pc.pictures = {
        ...pc.pictures,
        placed: await publishablePlacedImageIds(this.env, this.siteId),
      };
      pc.connected = await this.authorReader(pc);
      pc.visitorIndex = indexFor(this.env, { kind: 'bearer', token: null, visitor: null });
      return pc;
    })();
    return this.context;
  }

  // The author's reader, of only what a rule may publish (connected/source-check.ts): made with the run's other parts.
  private async authorReader(pc: PublishContext): Promise<ConnectedReader | null> {
    if (this.reader !== undefined) return this.reader;
    const site = await savedSite(pc.db, this.siteId);
    const sources = site ? publishedConnected(site).map((s) => s.source.itemId) : [];
    const { env, siteId, author } = this;
    const reader =
      isAccount(author) && sources.length ? authorReaderFor(env, siteId, author, sources) : null;
    if (!reader || !isAccount(author)) return (this.reader = null);
    this.live ??= liveManifest(pc);
    const readers = new Map<string, ConnectedReader | null>();
    const checked = checkedReader({
      author,
      reader,
      live: (await this.live)?.manifest.shown ?? {},
      people: await readSourcePeople(env.SITE_DB),
      readerOf: (person) => {
        if (!readers.has(person))
          readers.set(person, authorReaderFor(env, siteId, person, sources));
        return readers.get(person) ?? null;
      },
      opens: (person, item) => personOpens(env, siteId, person, item),
    });
    return (this.reader = readOnce(checked));
  }

  /** Whether a rule may say the name of an item the site shows (source-check.ts), whoever's rule it is. */
  async mayName(item: string): Promise<boolean> {
    const pc = await this.pc();
    const site = pc ? await savedSite(pc.db, this.siteId) : null;
    if (!pc || !site) return false;
    return mayName(site, item, {
      live: (await this.liveNow())?.manifest.shown ?? {},
      people: await readSourcePeople(this.env.SITE_DB),
      opens: (person, id) => personOpens(this.env, this.siteId, person, id),
    });
  }

  private async liveNow(): Promise<Live | null> {
    const pc = await this.pc();
    this.live ??= pc ? liveManifest(pc) : Promise.resolve(null);
    return this.live;
  }

  /** What is waiting, the site's own parts and the sources that changed; nothing for a site that isn't live.
   *  `unread`: a source couldn't be read, so what it holds is not known. */
  waiting(): Promise<{ parts: string[]; unread: boolean }> {
    this.found ??= (async () => {
      const pc = await this.pc();
      const live = await this.liveNow();
      if (!pc || !live) return { parts: [], unread: false };
      const [own, shown] = await Promise.all([
        siteParts(pc, live),
        sourceParts(pc, live, pc.connected ?? null),
      ]);
      return { parts: [...own, ...shown.parts], unread: shown.unread };
    })();
    return this.found;
  }

  /** The live address, or '' before a first publish. */
  async address(): Promise<string> {
    const pc = await this.pc();
    const reg = pc ? await pc.registry.site(this.siteId) : null;
    return pc && reg && reg.state === 'live' ? urlOfSite(pc, reg) : '';
  }

  async problems() {
    const pc = await this.pc();
    return pc ? siteProblems(pc) : [];
  }

  /** Whether the author may edit the whole site at this moment; `unknown` when nobody could say. */
  async mayPublish(): Promise<'yes' | 'no' | 'unknown'> {
    // A guest's rule, or a closed account's, is nobody's to run as.
    if (!isAccount(this.author)) return 'no';
    const client = indexAppClient(this.env);
    if (!client) return 'unknown';
    try {
      const res = await client.authorRead(this.siteId, this.author, { ask: 'site' });
      await res.body?.cancel();
      return res.ok ? 'yes' : res.status === 403 || res.status === 404 ? 'no' : 'unknown';
    } catch {
      return 'unknown';
    }
  }
}

/** Why a rule leaves the site alone whatever waits: never published, taken offline, held. Null: it is live. */
export async function siteStandsStill(pc: PublishContext): Promise<string | null> {
  const reg = await pc.registry.site(pc.siteId);
  if (!reg?.name || !reg.buildId) return FIRST_BY_HAND;
  if (reg.state === 'live') return null;
  return reg.state === 'unpublished' ? TAKEN_OFFLINE : HELD;
}

/** Why the run would publish nothing, asked before it spends anything; null when it would go on. */
export async function publishIdle(site: RuleSite): Promise<string | null> {
  const pc = await site.pc();
  if (!pc) return null;
  const still = await siteStandsStill(pc);
  if (still) return still;
  const { parts, unread } = await site.waiting();
  // One that can't be read is the publish's to say, with the section and the reason.
  return parts.length === 0 && !unread ? NOTHING_NEW : null;
}

export type RulePublish = {
  site: RuleSite;
  author: { id: string; name: string } | null;
  rule: PublishingRule;
  mail: ItemMailer | null;
  // Whether the owner is still one of the site's people, so its mail is theirs to have.
  owner: () => Promise<string | null>;
};

export async function publishByRule(p: RulePublish): Promise<StepOutcome> {
  const { site, author, rule } = p;
  const { env, siteId } = site;
  if (!author) return pause(CROSS_APP_NO_AUTHOR);
  const pc = await site.pc();
  if (!pc) return failed(NOT_SET_UP);
  const may = await site.mayPublish();
  if (may === 'no') return pause(NO_SITE_ACCESS);
  if (may === 'unknown') return failed(UNREACHED);
  if (!(await publishSettled(siteId, RUNNING_WAIT_MS))) return skip(STILL_RUNNING);
  const idle = await publishIdle(site);
  if (idle) return skip(idle);
  const row = await pc.db
    .prepare('SELECT COUNT(*) AS n FROM publish_builds WHERE at > ? AND rule IS NOT NULL')
    .bind(pc.now() - HOUR_MS)
    .first<{ n: number }>();
  if ((row?.n ?? 0) >= RULE_PUBLISH_PER_HOUR) return skip(RULES_LIMIT);
  if (
    env.PUBLISH_RATE_LIMITER &&
    !(await env.PUBLISH_RATE_LIMITER.limit({ key: author.id })).success
  )
    return skip(TOO_MANY);
  try {
    await runPublish(env, pc, { by: author.id, byName: author.name, rule }, () => {});
    console.info('[publish] by a rule', { siteId });
    return { ok: true, text: `Published to ${await site.address()}` };
  } catch (err) {
    const f = err instanceof PublishFailure ? err : null;
    if (!f) console.error('[publish] by a rule failed', { siteId, reason: String(err) });
    if (f && !failedOnceBegun(f.error)) return skip(f.message);
    const stopped: StoppedPublish = {
      at: pc.now(),
      ruleId: rule.id ?? null,
      rule: rule.name,
      error: f?.error ?? 'publish_failed',
      message: f?.message ?? UNFINISHED,
      problems: (f?.extra.problems ?? []).slice(0, STOPPED_PROBLEMS_MAX),
    };
    await keepStopped(pc, rule.key, stopped);
    env.PUBLISH_CHANGED?.();
    await tellOwner(p, pc, stopped);
    return failed(`Stopped: ${problemWords(stopped.problems, stopped.message)}`);
  }
}

// The owner's email, once for each rule and reason until a publish goes live: a rule that stops the same way every
// Friday, or at every edit, says so once.
async function tellOwner(p: RulePublish, pc: PublishContext, stopped: StoppedPublish) {
  try {
    const why = problemWords(stopped.problems, stopped.message);
    const told = JSON.parse((await metaGet(pc.db, TOLD)) ?? '[]') as string[];
    const key = `${p.rule.key} ${why}`;
    if (!p.mail || told.includes(key)) return;
    const owner = await p.owner();
    if (!owner) return;
    await metaSet(pc.db, TOLD, JSON.stringify([...told, key].slice(-20)));
    await p.mail.sendToPerson(owner, {
      subject: 'A publish by a rule was stopped',
      body: `The rule “${p.rule.name}” tried to publish this site and was stopped, so the live site is as it was.\n\n${why}\n\nOpen the site to fix it. Its changes are safe, and you can publish them by hand at any time.`,
      rule: p.rule.name,
    });
  } catch (err) {
    console.warn('[publish] owner not told', { siteId: p.site.siteId, reason: String(err) });
  }
}
