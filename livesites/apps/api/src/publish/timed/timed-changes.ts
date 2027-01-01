// The site's timed changes (docs/specs/040-publishing/timed-changes.md; blueprint timed-changes.md "The keeper"): what
// its rules have up, putting it up and taking it down, trying again when a publish fails, and telling the owner. The
// room holds one and its alarm runs `sweep`. Once a change is up it comes down by its own record, so a deleted or
// paused rule, a used-up month or an engine that failed can never leave a closure notice on a site.
import type { AutomationPerson } from '@liveworkspace/automations';
import {
  runsOfMonthUsed,
  RUNS_USED,
  type ItemMailer,
  type StepOutcome,
} from '@liveworkspace/automations/room';
import { ITEM_TIME_EVENT, type ItemRule } from '@liveworkspace/automations/item';
import { ANONYMISED_PERSON, ruleKeyOf } from '@liveworkspace/index-client';
import { isTimedRule, timedPictures } from '@livesites/design/automations';
import { partFits, partKey, readPart, sameValue, type Site, type TimedPart } from '@livesites/design/site';
import type { BuildSummary } from '@livesites/api-schema/publish';
import { grantOwnImages, servableImageIds } from '../../db';
import type { SiteRoom } from '../../site-room/site-room';
import type { SiteEnv } from '../../types';
import { ensurePictures, fetchWebPicture, mediaIdOf } from '../pictures';
import {
  HOUR_MS,
  RULE_PUBLISH_PER_HOUR,
  TIMED_CHECK_BEFORE_MS,
  TIMED_MAIL_EVERY_MS,
  TIMED_RETRY_MS,
  TIMED_UP_FOR_MS,
} from '../constants';
import { ensurePublishSchema, metaGet, metaSet } from '../publish-schema';
import { PublishFailure, savedSite, withinHour, type PublishContext } from '../publish-service';
import { NO_SITE_ACCESS, RULES_LIMIT, RuleSite } from '../rule-publish';
import { problemWords, UNFINISHED } from '../run-publish';
import { kitMail } from '../../site-room/automations/kit-mail';
import { siteItemUrl } from '../../site-room/automations/kit-outline';
import { ownerOfSite } from '../../site-room/automations/site-owner';
import { readSiteMeta } from '../../site-room/site-content';
import { dropAsks, expireAsks, nextAskDue } from './asks';
import { layerPublish, NO_COPY, NoCopy, NOT_LIVE, NotLive, takesChanges } from './layer-publish';
import { downSaid, partsSaid, timeSaid } from './said';
import { isYearly, plainParts, roundAfter, roundAt } from './rule-read';
import {
  dropTimed,
  isUp,
  keepTimed,
  layersOf,
  nextSeq,
  timedRecord,
  timedRecords,
  type TimedRecord,
} from './timed-store';

export const ALL_GONE = 'What it changes was deleted from the site';
const NEVER_UP = 'Its end had passed before it could go up';
export const UNREACHED = 'Couldn’t check that the rule’s author can still edit this site';
/** The alarm looks again this long after a change it was told of, so a burst of them is one look. */
const SOON_MS = 1_000;

const author = (rule: Pick<ItemRule, 'edited'>): AutomationPerson | null =>
  rule.edited.by.id === ANONYMISED_PERSON ? null : rule.edited.by;

/** Who did it, when a person rather than the rule did. */
export type Hand = { id: string; name: string | null };

export class TimedChanges {
  /** When the alarm next looks; null with nothing up, coming or waiting. */
  at: number | null = null;
  private readonly room: SiteRoom;

  constructor(room: SiteRoom) {
    this.room = room;
  }

  // ---- The room's side -------------------------------------------------------------------------------------------------

  private get env(): SiteEnv | undefined {
    return this.room.roomEnv;
  }
  private get db(): D1Database {
    return this.room.requireEnv().SITE_DB;
  }
  private rule(id: string): ItemRule | null {
    return this.room.automations.store.get(id);
  }
  private key(rule: string): string {
    return ruleKeyOf('livesites', this.room.siteId ?? '', rule);
  }

  /** As the room wakes: one indexed read, and none for a site that never published. */
  restore(): void {
    if (!this.room.schemaReady) return;
    const { sql } = this.room.state.storage;
    const made = sql
      .exec("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'publish_timed'")
      .toArray();
    if (made.length === 0) return;
    const row = sql.exec('SELECT MIN(due) AS due FROM publish_timed').toArray()[0];
    const kept = sql.exec("SELECT value FROM publish_meta WHERE key = 'timed_at'").toArray()[0]?.[
      'value'
    ];
    const dues = [row?.['due'], kept].filter((d) => d !== null && d !== undefined).map(Number);
    this.at = dues.length ? Math.min(...dues) : null;
  }

  /** A rule was written, the site was published, or it is back from the Trash: looked at on the next alarm. */
  owe(): void {
    if (!this.room.schemaReady || !this.env || !this.matters()) return;
    const soon = Date.now() + SOON_MS;
    if (this.at !== null && this.at <= soon) return;
    this.at = soon;
    this.room.armAlarm();
  }

  // Whether the site has a rule that changes it for a while, or anything one left up: a site with neither is never
  // woken for this.
  private matters(): boolean {
    return this.room.automations.store.list().some(isTimedRule) || this.rows() > 0;
  }

  private rows(): number {
    const { sql } = this.room.state.storage;
    const made = sql
      .exec("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'publish_timed'")
      .toArray();
    return made.length
      ? Number(sql.exec('SELECT COUNT(*) AS n FROM publish_timed').toArray()[0]!['n'])
      : 0;
  }

  forget(): void {
    this.at = null;
  }

  // ---- A publish by anyone ---------------------------------------------------------------------------------------------

  /** What is up now, for a publish to carry: without the parts of `mine`, which show the person's own from now on. */
  async partsFor(mine: readonly string[]): Promise<TimedPart[]> {
    return (await timedRecords(this.db))
      .filter((r) => isUp(r, Date.now()))
      .flatMap(layersOf)
      .filter((p) => !mine.includes(partKey(p)));
  }

  /** The site went live with them. `left`: it went without them, as together they failed its checks. */
  async published(
    done: { site: Site; gone: readonly TimedPart[]; left: boolean },
    mine: readonly string[],
  ): Promise<void> {
    const now = Date.now();
    for (const r of await timedRecords(this.db)) {
      if (r.phase === 'up' || r.phase === 'lowering') {
        if (!isUp(r, now)) await this.cameDown(r, now);
        else {
          const taken = r.parts.map(partKey).filter((k) => mine.includes(k));
          const next: TimedRecord = {
            ...withWas(r, done.site),
            gone: goneOf(r, done.gone),
            ...(taken.length ? { mine: [...new Set([...(r.mine ?? []), ...taken])] } : {}),
          };
          await keepTimed(
            this.db,
            done.left
              ? {
                  ...next,
                  phase: 'raising',
                  failedAt: now,
                  tries: 1,
                  due: now,
                  reason: 'It can’t show on the page as it is now',
                }
              : next,
          );
        }
      } else if (r.phase === 'waiting' || r.phase === 'raising')
        await keepTimed(this.db, { ...r, due: now });
    }
    this.owe();
  }

  /** An older version went live with what is up laid over it. */
  async rolledBack(gone: readonly TimedPart[]): Promise<void> {
    const now = Date.now();
    for (const r of await timedRecords(this.db))
      if (r.phase === 'up' || r.phase === 'lowering') {
        if (isUp(r, now)) await keepTimed(this.db, { ...r, gone: goneOf(r, gone) });
        else await this.cameDown(r, now);
      }
    this.owe();
  }

  // ---- Going up ----------------------------------------------------------------------------------------------------------

  /** Before a run spends anything: why it can't go up now, kept so it goes up with the site. Null: it can. */
  async holdsBack(rule: ItemRule, moment: number): Promise<string | null> {
    const site = new RuleSite(this.room.requireEnv(), this.room.siteId!, author(rule)?.id ?? null);
    const pc = await site.pc();
    if (!pc) return 'Publishing isn’t set up here';
    const no = await takesChanges(pc);
    if (!no) return null;
    const meta = await readSiteMeta(this.room.requireEnv(), this.room.siteId!);
    const parts = plainParts(rule, moment, {
      name: meta?.name ?? '',
      url: siteItemUrl(this.room.requireEnv(), this.room.siteId!),
    });
    // One it has up already keeps its record, and its end.
    if (parts && !(await this.holds(rule.id)))
      await this.wait(await this.recordOf(rule, { moment, parts }), no);
    return no.message;
  }

  /** The runs for going up and coming down, taken together or not at all. False: the month is used. */
  async pays(rule: ItemRule, moment: number): Promise<boolean> {
    const { tier } = this.room;
    const used = await runsOfMonthUsed(
      this.room.automations.store,
      tier.on ? tier : null,
      Date.now(),
      hasEnd(rule, moment) ? 2 : 1,
    );
    if (used && !(await this.holds(rule.id)))
      await keepTimed(this.db, {
        ...(await this.recordOf(rule, { moment, parts: plainParts(rule, moment, NO_SITE) ?? [] })),
        phase: 'missed',
        due: null,
        reason: RUNS_USED,
      });
    return !used;
  }

  // Whether the rule has something up (or coming down), whose record nothing may write over.
  private async holds(rule: string): Promise<boolean> {
    const r = await timedRecord(this.db, rule);
    return r?.phase === 'up' || r?.phase === 'lowering';
  }

  private async recordOf(
    rule: ItemRule,
    at: { moment: number; parts: TimedPart[] },
  ): Promise<TimedRecord> {
    const by = author(rule);
    return {
      rule: rule.id,
      phase: 'raising',
      seq: await nextSeq(this.db),
      due: null,
      name: rule.name,
      by: by?.id ?? null,
      byName: by?.name ?? null,
      editedAt: rule.edited.at,
      moment: at.moment,
      until: roundOf(rule, at.moment)?.until ?? null,
      parts: at.parts,
    };
  }

  /** A run's parts put up together. A rule that runs again adds to what its own run put up, or replaces it. */
  async put(
    rule: ItemRule,
    at: { moment: number; parts: TimedPart[]; yes?: true; hand?: Hand; adds?: boolean },
  ): Promise<StepOutcome> {
    await ensurePublishSchema(this.db);
    const held = await timedRecord(this.db, rule.id);
    const same =
      held &&
      at.adds &&
      held.moment === at.moment &&
      (held.phase === 'up' || held.phase === 'raising');
    const keys = new Set(at.parts.map(partKey));
    const made = await this.recordOf(rule, {
      moment: at.moment,
      parts: same ? [...held.parts.filter((p) => !keys.has(partKey(p))), ...at.parts] : at.parts,
    });
    const record: TimedRecord = { ...made, paid: true, ...(at.yes ? { yes: true as const } : {}) };
    // What it had up stays up until the new words are.
    return this.raise(record, held?.phase === 'up' ? held : null, at.hand);
  }

  private async raise(
    record: TimedRecord,
    before: TimedRecord | null,
    hand?: Hand,
  ): Promise<StepOutcome> {
    const now = Date.now();
    if (record.until !== null && record.until <= now) return this.missed(record, NEVER_UP, before);
    const site = new RuleSite(this.room.requireEnv(), this.room.siteId!, record.by);
    const pc = await site.pc();
    if (!pc) return { ok: false, text: 'Publishing isn’t set up here' };
    // As the rule's author, or the person who pressed, who was checked where they did.
    if (!hand) {
      const may = await site.mayPublish();
      if (may === 'no') {
        await this.missed(record, NO_SITE_ACCESS, before);
        return { ok: false, text: NO_SITE_ACCESS, pause: true };
      }
      if (may === 'unknown') return this.failedUp(record, before, UNREACHED);
    }
    try {
      if (!hand) await this.withinRulesHour(pc);
      await withinHour(pc);
      await this.allowPictures(pc, record);
      const up: TimedRecord = { ...record, phase: 'up', due: record.until };
      const laid = await layerPublish(pc, {
        by: hand?.id ?? record.by ?? '',
        byName: hand ? hand.name : record.byName,
        rule: this.key(record.rule),
        timed: this.did(record, before ? 'changed' : 'up'),
        about: layersOf(record),
        parts: async () => [
          ...(await timedRecords(this.db))
            .filter((r) => r.rule !== record.rule && isUp(r, Date.now()))
            .flatMap(layersOf),
          ...layersOf(record),
        ],
      });
      if (laid?.buildId === '' && (await this.onlyInDraft(pc, record))) throw new NoCopy();
      if (!laid || laid.buildId === '') {
        await this.missed({ ...record, gone: record.parts.map(partKey) }, ALL_GONE, before);
        return { ok: false, text: ALL_GONE, pause: true };
      }
      await keepTimed(this.db, {
        ...clear(withWas(up, laid.base)),
        gone: goneOf(record, laid.gone),
        upAt: before?.upAt ?? Date.now(),
      });
      this.changed();
      this.owe();
      const lost = laid.gone.length ? '. Part of it was deleted from the site, and was left' : '';
      return { ok: true, text: `${partsSaid(record.parts)}${lost}` };
    } catch (err) {
      if (err instanceof NoCopy || err instanceof NotLive) {
        if (!before) await this.wait(record, err);
        return { ok: false, text: err.message, skip: true };
      }
      return this.failedUp(record, before, failureWords(err));
    }
  }

  // Whether what it changes is on the saved site after all, and has only never been published: that is no deletion.
  private async onlyInDraft(pc: PublishContext, record: TimedRecord): Promise<boolean> {
    const draft = await savedSite(pc.db, pc.siteId);
    return !!draft && record.parts.some((p) => p.kind === 'part' && partFits(draft, p));
  }

  // Its time came while the site could not take it: it goes up with the next publish, if that is before its end.
  private async wait(record: TimedRecord, why: NoCopy | NotLive): Promise<void> {
    const held = why instanceof NotLive && why.held;
    await keepTimed(this.db, {
      ...record,
      phase: 'waiting',
      waits: why instanceof NoCopy ? 'no_copy' : 'not_live',
      reason: why instanceof NoCopy ? NO_COPY : NOT_LIVE,
      due: held ? Date.now() + TIMED_RETRY_MS : record.until,
    });
    this.changed();
    this.owe();
  }

  // `before`: what the rule has up already, which stays up with its own end.
  private async missed(
    record: TimedRecord,
    reason: string,
    before: TimedRecord | null = null,
  ): Promise<StepOutcome> {
    await keepTimed(
      this.db,
      before ? settled(before) : { ...record, phase: 'missed', due: null, reason },
    );
    this.changed();
    return { ok: false, text: reason, skip: true };
  }

  private async failedUp(
    record: TimedRecord,
    before: TimedRecord | null,
    reason: string,
  ): Promise<StepOutcome> {
    const now = Date.now();
    const failedAt = record.failedAt ?? now;
    const next: TimedRecord = { ...record, failedAt, tries: (record.tries ?? 0) + 1, reason };
    const tryAt = now + TIMED_RETRY_MS;
    const over =
      tryAt > failedAt + TIMED_UP_FOR_MS || (record.until !== null && tryAt >= record.until);
    // New words for what is up already: the old ones stay, and come down on time.
    if (before)
      await keepTimed(
        this.db,
        over
          ? settled(before)
          : {
              ...before,
              pending: { parts: record.parts, ...(record.yes ? { yes: record.yes } : {}) },
              failedAt,
              tries: next.tries!,
              due: Math.min(tryAt, before.until ?? tryAt),
            },
      );
    else
      await keepTimed(this.db, {
        ...next,
        phase: over ? 'missed' : 'raising',
        due: over ? null : tryAt,
      });
    await this.tell(next, {
      subject: over ? `“${record.name}” never went up` : `“${record.name}” isn’t up yet`,
      body: `Publishing it failed, so visitors see the site as it was.\n\n${reason}\n\n${
        over
          ? 'Its time has passed, so it is not tried again. You can put it up by hand from the Publish panel while its end is still ahead.'
          : `It is tried again every 20 minutes until ${timeSaid(Math.min(failedAt + TIMED_UP_FOR_MS, record.until ?? Infinity), this.zoneOf(record.rule))}.`
      }`,
      always: over,
    });
    this.changed();
    this.owe();
    return { ok: false, text: over ? reason : `${reason}. It is tried again in 20 minutes` };
  }

  private async withinRulesHour(pc: PublishContext): Promise<void> {
    const row = await pc.db
      .prepare('SELECT COUNT(*) AS n FROM publish_builds WHERE at > ? AND rule IS NOT NULL')
      .bind(pc.now() - HOUR_MS)
      .first<{ n: number }>();
    if ((row?.n ?? 0) >= RULE_PUBLISH_PER_HOUR)
      throw new PublishFailure('publish_limited', RULES_LIMIT, 429);
  }

  // A rule's picture is on no page, so nothing says the site may serve it: its author may put their own there, and
  // one the site already serves is its own.
  private async allowPictures(pc: PublishContext, record: Pick<TimedRecord, 'by' | 'parts'>) {
    const ids = record.parts.flatMap((p) =>
      p.kind === 'part' &&
      p.target.field === 'picture' &&
      p.now &&
      typeof p.now === 'object' &&
      'src' in p.now
        ? [mediaIdOf(p.now.src, pc.ownOrigins)]
        : [],
    );
    await allow(
      this.room.requireEnv(),
      pc,
      ids.filter((id): id is string => !!id),
      record.by,
    );
  }

  // ---- Coming down -------------------------------------------------------------------------------------------------------

  /** Takes a rule's change down: at its end, by hand, or because its rule was turned off or deleted. Nothing is spent
   *  and no limit holds it back. */
  async lower(ruleId: string, why: { hand?: Hand; off?: true } = {}): Promise<StepOutcome> {
    await ensurePublishSchema(this.db);
    const r = await timedRecord(this.db, ruleId);
    if (!r || r.phase === 'down' || r.phase === 'missed')
      return { ok: true, text: 'It was down already' };
    const now = Date.now();
    if (r.phase === 'waiting' || r.phase === 'raising') {
      if (!why.off && !why.hand) return this.missed(r, r.reason ?? NEVER_UP);
      await this.cameDown({ ...r, ...(why.off ? { off: true } : {}) }, now);
      this.changed();
      return { ok: true, text: 'It had not gone up, and won’t now' };
    }
    // Written first: a room that stops here tries again rather than leaving it up.
    const going: TimedRecord = {
      ...r,
      phase: 'lowering',
      due: now + TIMED_RETRY_MS,
      ...(why.off ? { off: true as const } : {}),
    };
    await keepTimed(this.db, going);
    const pc = await new RuleSite(this.room.requireEnv(), this.room.siteId!, null).pc();
    if (!pc) return { ok: false, text: 'Publishing isn’t set up here' };
    try {
      await layerPublish(pc, {
        by: why.hand?.id ?? r.by ?? '',
        byName: why.hand ? why.hand.name : r.byName,
        rule: this.key(r.rule),
        timed: this.did(r, 'down'),
        parts: async () =>
          (await timedRecords(this.db))
            .filter((o) => o.rule !== r.rule && isUp(o, Date.now()))
            .flatMap(layersOf),
      });
      await this.cameDown(going, Date.now());
      this.changed();
      this.owe();
      return { ok: true, text: downSaid(r.parts) };
    } catch (err) {
      // Off the web: nobody sees it. It comes down with the site's next publish, or as the site comes back.
      if (err instanceof NotLive) {
        await keepTimed(this.db, {
          ...going,
          waits: 'not_live',
          due: err.held ? Date.now() + TIMED_RETRY_MS : null,
        });
        this.changed();
        return { ok: true, text: 'The site isn’t live, so nobody sees it' };
      }
      const reason = failureWords(err);
      const next: TimedRecord = {
        ...going,
        due: Date.now() + TIMED_RETRY_MS,
        failedAt: going.failedAt ?? now,
        tries: (going.tries ?? 0) + 1,
        reason,
      };
      await keepTimed(this.db, next);
      await this.tell(next, {
        subject: `“${r.name}” is still showing and should have come down`,
        body: `Publishing your site without it failed, so visitors still see it.\n\n${reason}\n\nIt is tried again every 20 minutes until it works. You can also press Take Down Now in the Publish panel.`,
        always: false,
      });
      this.changed();
      this.owe();
      return { ok: false, text: `${reason}. It is tried again every 20 minutes` };
    }
  }

  private async cameDown(r: TimedRecord, now: number): Promise<void> {
    const { failedAt: _f, tries: _t, reason: _r, waits: _w, mailedAt: _m, ...rest } = r;
    await keepTimed(this.db, { ...rest, phase: 'down', downAt: now, due: null });
  }

  /** Put up by a person: one that missed its time or is still being tried, while its end is ahead. */
  async putUpNow(ruleId: string, hand: Hand): Promise<StepOutcome> {
    await ensurePublishSchema(this.db);
    const rule = this.rule(ruleId);
    const now = Date.now();
    const held = await timedRecord(this.db, ruleId);
    if (held?.phase === 'up') return { ok: true, text: 'It is up already' };
    if (!rule) return { ok: false, text: 'That rule is gone' };
    const round = roundAt(rule, now);
    const moment = held && held.phase !== 'down' ? held.moment : (round?.from ?? now);
    const env = this.room.requireEnv();
    const meta = await readSiteMeta(env, this.room.siteId!);
    const parts = plainParts(rule, moment, {
      name: meta?.name ?? '',
      url: siteItemUrl(env, this.room.siteId!),
    });
    // Words from outside go up by their own yes, never by this press.
    const use = parts ?? (held?.yes ? held.parts : null);
    if (!use) return { ok: false, text: 'Run this rule from Automations' };
    if (!held?.paid && !(await this.pays(rule, moment))) return { ok: false, text: RUNS_USED };
    const record: TimedRecord = {
      ...(await this.recordOf(rule, { moment, parts: use })),
      paid: true,
      ...(held?.yes ? { yes: true as const } : {}),
    };
    return this.raise(record, null, hand);
  }

  // ---- The alarm ---------------------------------------------------------------------------------------------------------

  /** Everything due: what should come down, what is tried again, rules changed since, words nobody answered, and the
   *  week's check. Never throws. */
  async sweep(now: number): Promise<void> {
    if (this.at === null || this.at > now) return;
    this.at = null;
    if (!this.env || !this.room.siteId || !this.room.schemaReady) return;
    if (this.room.standing.putAway) return;
    try {
      const rules = new Map(this.room.automations.store.list().map((r) => [r.id, r]));
      const records = await timedRecords(this.db);
      if (records.length === 0 && ![...rules.values()].some(isTimedRule)) return;
      for (const r of records) await this.look(r, rules.get(r.rule) ?? null, now);
      for (const rule of rules.values()) if (isTimedRule(rule)) await this.begins(rule, now);
      await expireAsks(this.db, now);
      for (const rule of rules.values()) if (isTimedRule(rule)) await this.checks(rule, now);
      await this.keepPictures([...rules.values()]);
      await this.next(now);
    } catch (error) {
      console.warn('[timed] sweep failed', { siteId: this.room.siteId, error: String(error) });
      this.at = now + TIMED_RETRY_MS;
    }
  }

  private async look(r: TimedRecord, rule: ItemRule | null, now: number): Promise<void> {
    const active =
      r.phase === 'up' || r.phase === 'lowering' || r.phase === 'raising' || r.phase === 'waiting';
    if (!rule) {
      if (active) await this.lower(r.rule, { off: true });
      const after = await timedRecord(this.db, r.rule);
      if (after && (after.phase === 'down' || after.phase === 'missed')) {
        await dropTimed(this.db, r.rule);
        await dropAsks(this.db, r.rule);
      }
      return;
    }
    if (!active) return;
    // Turned off by a person. One the engine paused keeps its end.
    if (!rule.enabled && !rule.paused && r.phase !== 'lowering') {
      await this.lower(r.rule, { off: true });
      return;
    }
    const due = r.due !== null && r.due <= now;
    if (r.phase === 'lowering') {
      // With no time of its own it waits for the site to be live again, which is what a look with none due means.
      if (due || r.due === null) await this.lower(r.rule);
      return;
    }
    if (rule.edited.at !== r.editedAt && !(await this.takeEdit(r, rule, now))) return;
    if (rule.edited.at === r.editedAt && r.until !== null && r.until <= now) {
      if (r.phase === 'up') await this.lower(r.rule);
      else await this.missed(r, r.reason ?? NEVER_UP);
      return;
    }
    const again = await timedRecord(this.db, r.rule);
    if (again?.phase === 'up' && again.pending && due && again.editedAt === r.editedAt) {
      const { pending, ...up } = again;
      await this.raise({ ...up, yes: undefined, ...pending }, again);
      return;
    }
    if (!again || (again.phase !== 'raising' && again.phase !== 'waiting') || !due) return;
    if (!again.paid && !(await this.paysWaiting(rule, again))) return;
    await this.raise({ ...again, paid: true }, null);
  }

  // One that waited for the site pays as it goes up, and not before: most would otherwise be paid for and never seen.
  private async paysWaiting(rule: ItemRule, r: TimedRecord): Promise<boolean> {
    const pc = await new RuleSite(this.room.requireEnv(), this.room.siteId!, null).pc();
    const no = pc && (await takesChanges(pc));
    if (no) {
      await this.wait(r, no);
      return false;
    }
    return this.pays(rule, r.moment);
  }

  // The rule was edited while its change was up (or trying): what is up becomes what it says now. False: it came down.
  private async takeEdit(r: TimedRecord, rule: ItemRule, now: number): Promise<boolean> {
    const env = this.room.requireEnv();
    const meta = await readSiteMeta(env, this.room.siteId!);
    const dated = rule.trigger.kind === 'on_date';
    const round = dated ? roundAt(rule, now) : null;
    const over = dated && (!round || (round.until !== null && round.until <= now));
    const parts = plainParts(rule, r.moment, {
      name: meta?.name ?? '',
      url: siteItemUrl(env, this.room.siteId!),
    });
    if (!isTimedRule(rule) || over) {
      await this.lower(r.rule);
      return false;
    }
    const next: TimedRecord = {
      ...r,
      name: rule.name,
      by: author(rule)?.id ?? null,
      byName: author(rule)?.name ?? null,
      editedAt: rule.edited.at,
      moment: round?.from ?? r.moment,
      until: dated ? round!.until : r.until,
    };
    if (r.phase === 'up') next.due = next.until;
    const shown = (list: readonly TimedPart[]) =>
      JSON.stringify(list.map(({ ...p }) => ({ ...p, was: undefined })));
    // Words a person said yes to, or only a run can fill in, stay as they are until the rule runs again.
    if (!parts || r.yes || shown(parts) === shown(r.parts)) {
      await keepTimed(this.db, next);
      return true;
    }
    if (r.phase !== 'up') {
      await keepTimed(this.db, { ...next, parts, due: now });
      return true;
    }
    await this.raise({ ...next, parts }, r);
    return true;
  }

  // A rule saved or turned on inside its own dates goes up now: queued as the time it is, so its run is an ordinary
  // one on the Audit Trail, claimed once.
  private async begins(rule: ItemRule, now: number): Promise<void> {
    if (!rule.enabled) return;
    const round = roundAt(rule, now);
    if (!round || round.until === null || round.until <= now) return;
    const r = await timedRecord(this.db, rule.id);
    const again = r?.moment === round.from && r.phase === 'down' && r.off === true;
    const fresh = rule.edited.at > round.from && (!r || r.moment < round.from);
    if (!again && !fresh) return;
    const event = {
      id: `t:${rule.id}:${round.from}:${rule.edited.at}:${r?.downAt ?? 0}`,
      kind: ITEM_TIME_EVENT,
      at: round.from,
      ruleId: rule.id,
    };
    const { automations } = this.room;
    const sql = automations.sql();
    const waiting = sql
      .exec("SELECT 1 FROM automation_queue WHERE event ->> '$.id' = ?", event.id)
      .toArray();
    if (waiting.length) return;
    sql.exec('INSERT INTO automation_queue (event, at) VALUES (?, ?)', JSON.stringify(event), now);
    automations.schedule.queued(now);
  }

  // A week before one goes up again, its owner is sent the words (never before its first time).
  private async checks(rule: ItemRule, now: number): Promise<void> {
    const next = checkDue(rule, now);
    if (!next || next.at > now) return;
    const key = `timed_check:${rule.id}`;
    if ((await metaGet(this.db, key)) === String(next.from)) return;
    await metaSet(this.db, key, String(next.from));
    const parts = plainParts(rule, next.from, NO_SITE) ?? [];
    await this.mail(rule.name, {
      subject: `“${rule.name}” goes up again on ${timeSaid(next.from, rule.timeZone)}`,
      body: `It goes up on your site by itself, as last year.\n\n${parts
        .map((p) => wordsOf(p))
        .filter(Boolean)
        .join(
          '\n',
        )}\n\nIs that still right? Open the site to change the words or turn it off. With nothing to change, there is nothing to do.`,
    });
  }

  // A rule's pictures are copied to the site as it is saved, so one deleted from the gallery since still goes up.
  private async keepPictures(rules: readonly ItemRule[]): Promise<void> {
    const wanted = rules.flatMap((r) =>
      timedPictures(r).map((src) => ({ src, by: author(r)?.id ?? null })),
    );
    if (wanted.length === 0) return;
    const pc = await new RuleSite(this.room.requireEnv(), this.room.siteId!, null).pc();
    if (!pc) return;
    for (const { src, by } of wanted) {
      const id = mediaIdOf(src, pc.ownOrigins);
      if (id) await allow(this.room.requireEnv(), pc, [id], by);
      await ensurePictures(
        pc.db,
        pc.bucket,
        pc.siteId,
        [src],
        { ...pc.pictures, web: (url) => fetchWebPicture(url, { fetch: (r) => pc.fetch(r) }) },
        pc.ownOrigins,
      );
    }
  }

  // When the alarm looks next: the first thing due, the next check, the next unanswered words.
  private async next(now: number): Promise<void> {
    const records = await timedRecords(this.db);
    const checksAt = this.room.automations.store
      .list()
      .filter((r) => r.enabled && isTimedRule(r))
      .flatMap((r) => {
        const check = checkDue(r, now);
        return check && check.at > now ? [check.at] : [];
      });
    const other = [...checksAt, await nextAskDue(this.db)].filter((d): d is number => d !== null);
    // Kept, so a room that sleeps until then wakes for it.
    const kept = other.length ? Math.min(...other) : null;
    if (kept === null)
      await this.db.prepare("DELETE FROM publish_meta WHERE key = 'timed_at'").run();
    else await metaSet(this.db, 'timed_at', String(kept));
    const dues = [...records.map((r) => r.due), kept].filter((d): d is number => d !== null);
    const at = dues.length ? Math.max(Math.min(...dues), now + SOON_MS) : null;
    // Something owed while this looked is looked at first.
    this.at = this.at === null ? at : at === null ? this.at : Math.min(this.at, at);
  }

  // ---- Saying so ---------------------------------------------------------------------------------------------------------

  private did(r: TimedRecord, did: 'up' | 'down' | 'changed'): NonNullable<BuildSummary['timed']> {
    return {
      rule: r.rule,
      name: r.name,
      did,
      what: did === 'down' ? downSaid(r.parts) : partsSaid(r.parts),
    };
  }

  private changed(): void {
    this.env?.PUBLISH_CHANGED?.();
  }

  private zoneOf(ruleId: string): string {
    return this.rule(ruleId)?.timeZone ?? 'UTC';
  }

  // The owner's email: at the first failure, and each day after while it goes on.
  private async tell(
    r: TimedRecord,
    say: { subject: string; body: string; always: boolean },
  ): Promise<void> {
    const now = Date.now();
    if (!say.always && r.mailedAt !== undefined && now - r.mailedAt < TIMED_MAIL_EVERY_MS) return;
    const held = await timedRecord(this.db, r.rule);
    if (held) await keepTimed(this.db, { ...held, mailedAt: now });
    await this.mail(r.name, say);
  }

  private async mail(rule: string, say: { subject: string; body: string }): Promise<void> {
    const env = this.room.requireEnv();
    try {
      const mail: ItemMailer | null = kitMail(env, this.room.siteId!);
      const owner = mail && (await ownerOfSite(env, this.room.siteId!));
      if (owner) await mail.sendToPerson(owner, { ...say, rule });
    } catch (err) {
      console.warn('[timed] owner not told', { siteId: this.room.siteId, reason: String(err) });
    }
  }
}

const NO_SITE = { name: '', url: '' };

/** The time round `moment` starts, or null for a rule with no date. */
const roundOf = (rule: ItemRule, moment: number) => roundAt(rule, moment);
export const hasEnd = (rule: ItemRule, moment: number): boolean =>
  (roundOf(rule, moment)?.until ?? null) !== null;

/** When an every-year rule's words are next to be checked, and for which start: never before its first. */
export function checkDue(rule: ItemRule, now: number): { at: number; from: number } | null {
  if (!rule.enabled || !isYearly(rule)) return null;
  const next = roundAfter(rule, now);
  if (!next || !roundAt(rule, now)) return null;
  return { at: next.from - TIMED_CHECK_BEFORE_MS, from: next.from };
}

const wordsOf = (p: TimedPart): string =>
  p.kind === 'notice'
    ? `“${p.notice.words}”`
    : typeof p.now === 'string'
      ? `${p.name ?? 'Words'}: “${p.now}”`
      : (p.name ?? '');

function failureWords(err: unknown): string {
  if (!(err instanceof PublishFailure)) {
    console.error('[timed] publish failed', { reason: String(err) });
    return UNFINISHED;
  }
  return problemWords(err.extra.problems ?? [], err.message).replace(/\.$/, '');
}

// What is up, with nothing more to try: its own end is next.
const settled = ({ pending: _p, ...r }: TimedRecord): TimedRecord => ({
  ...clear(r),
  due: r.phase === 'up' ? r.until : r.due,
});

const clear = ({
  failedAt: _f,
  tries: _t,
  reason: _r,
  waits: _w,
  mailedAt: _m,
  pending: _p,
  ...rest
}: TimedRecord): TimedRecord => rest;

const goneOf = (r: TimedRecord, gone: readonly TimedPart[]): string[] => {
  const keys = new Set(gone.map(partKey));
  return r.parts.map(partKey).filter((k) => keys.has(k));
};

// What was there, from the copy it is laid over: to show and to compare, never written back.
function withWas(r: TimedRecord, base: Site): TimedRecord {
  return {
    ...r,
    parts: r.parts.map((p) => {
      if (p.kind === 'notice') return p;
      const was = readPart(base, p.target);
      return was === undefined || sameValue(was, p.was) ? p : { ...p, was };
    }),
  };
}

// The pictures the site may publish, with these of `by`'s own among them.
async function allow(
  env: SiteEnv,
  pc: PublishContext,
  ids: string[],
  by: string | null,
): Promise<void> {
  if (ids.length === 0) return;
  if (by) await grantOwnImages(env, ids, by, Date.now());
  const may = await servableImageIds(env, pc.siteId, ids);
  pc.pictures = { ...pc.pictures, placed: new Set([...pc.pictures.placed, ...may]) };
}
