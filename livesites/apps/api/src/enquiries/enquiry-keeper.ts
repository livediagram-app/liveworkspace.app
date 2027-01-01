// The site's Enquiries as its room holds them (docs/specs/040-publishing/enquiries.md; blueprint enquiries.md): an
// answer kept before its visitor is thanked, handed to the form's rule by its id alone, each place written down as it
// is reached, started again when nothing came of it, and its owner told while any waits. The room's alarm runs
// `sweep`; nothing here ever drops an answer because of a rule, a run, an email or a plan.
import {
  ANSWER_CARD,
  CONTACT_ANSWERED,
  ENQUIRY_FORM,
  ENQUIRY_ID,
  enquiryOf,
  formRulesOf,
  hearsForm,
  isPlace,
  ownerEmail,
  placeLabel,
  placesOf,
  type AnswerCard,
  type ContactAnswered,
  type Place,
} from '@livesites/design/automations';
import {
  contactFields,
  defaultSiteTheme,
  parseSite,
  sectionRoot,
  type OldSendTo,
} from '@livesites/design/site';
import {
  ENQUIRY_BYTES_MAX,
  type EnquiryAnswer,
  type EnquiryReason,
  type FormState,
  type SendOnAnswer,
} from '@livesites/api-schema/enquiries';
import type { AutomationPerson } from '@liveworkspace/automations';
import { isAccessPause } from '@liveworkspace/automations/cross-app';
import type { ItemEvent, ItemPart, ItemRule } from '@liveworkspace/automations/item';
import {
  nextDay,
  queueItemEvent,
  runItemRule,
  SOMEONE,
  type ItemActionContext,
  type RunBefore,
  type RunWatch,
  type StepOutcome,
  type WatchedOutcome,
} from '@liveworkspace/automations/room';
import { ANONYMISED_PERSON } from '@liveworkspace/index-client';
import { getParticipant } from '../accounts/profiles';
import { isAccount } from '../connected/source-check';
import { savedSite } from '../publish/publish-service';
import { NO_SITE_ACCESS, RuleSite } from '../publish/rule-publish';
import { siteRegistry } from '../publish/site-registry';
import type { SiteRoom } from '../site-room/site-room';
import { readSiteMeta } from '../site-room/site-content';
import { makeCard, planReachable } from './answer-card';
import { enquiryValues, testAnswers } from './enquiry-values';
import { standingOf, type PlaceRecord, type Places, type Rules } from './enquiry-state';
import { EnquiryStore, type Kept } from './enquiry-store';
import { authorFor, meetForm, seedsOf, withLive, type Seed } from './form-moves';
import { tellOwner } from './tell-owner';

/** An answer with no result is started again once it is this old, looked for no oftener than the sweep's gap. */
export const STUCK_AFTER_MS = 2 * 60_000;
export const SWEEP_EVERY_MS = 10 * 60_000;
/** How often the owner is told while any wait, and how soon one that couldn't be told is tried again. */
export const TELL_EVERY_MS = 24 * 60 * 60_000;
const TELL_AGAIN_MS = 60 * 60_000;
// The most one sweep starts again; the rest wait for the next.
const SWEEP_MAX = 50;

const TOLD = 'told';
const FULL = 'full';
const MET = 'met';
const OLD = 'old:';

export type Taken = 'kept' | 'full' | 'large';
export type NewAnswer = {
  id: string;
  section: string;
  page: string;
  answers: EnquiryAnswer[];
  /** What the live build still says of its place, from before places were rules. */
  old?: OldSendTo;
};

const textOf = (v: unknown): string => (typeof v === 'string' ? v : '');

export class Enquiries {
  /** When the room should next wake for them; null for nothing. */
  at: number | null = null;
  readonly store: EnquiryStore;
  private readonly room: SiteRoom;
  private swept = 0;
  private tellNotBefore = 0;
  // The places being sent to right now, `<enquiry> <place>`: one still `sending` and not here was cut off.
  private readonly out = new Set<string>();
  // The enquiries being sent on by hand right now: a second press waits for nothing and sends nothing.
  private readonly handing = new Set<string>();
  // By hand, which of the form's places each step stands for, by the event that runs them.
  private readonly hands = new Map<string, readonly Place[]>();
  private readonly people = new Map<string, AutomationPerson>();

  constructor(room: SiteRoom) {
    this.room = room;
    this.store = new EnquiryStore(() => room.state.storage.sql);
  }

  private get ready(): boolean {
    return this.room.schemaReady && this.room.siteId !== null;
  }

  // ---- The wake ------------------------------------------------------------------------------------------------------

  /** When the room next wakes for them, worked out again after every change. */
  rearm(): void {
    if (!this.ready) {
      this.at = null;
      return;
    }
    const due = this.store.due();
    const next = [due.end];
    if (!this.room.standing.putAway) {
      if (due.fresh !== null)
        next.push(Math.max(due.fresh + STUCK_AFTER_MS, this.swept + SWEEP_EVERY_MS));
      next.push(due.retry);
      if (due.waiting || this.store.note(FULL) !== null)
        next.push(
          Math.max(
            Number(this.store.note(TOLD) ?? -TELL_EVERY_MS) + TELL_EVERY_MS,
            this.tellNotBefore,
          ),
        );
      // Nobody waits now: the next one is told at once.
      else if (this.store.note(TOLD) !== null) this.store.setNote(TOLD, null);
    }
    const at = next.filter((t): t is number => t !== null);
    this.at = at.length > 0 ? Math.min(...at) : null;
    this.room.armAlarm();
  }

  forget(): void {
    this.at = null;
    this.out.clear();
    this.handing.clear();
  }

  /** The room's alarm, after its rules have run: what had no result starts again, a limit whose time has come, what is
   *  past its day goes, and the owner is told. Never throws. */
  async sweep(now: number): Promise<void> {
    if (!this.ready || this.at === null || this.at > now) return;
    try {
      const gone = this.store.removeOld(now);
      if (gone > 0) console.info('[enquiries] deleted', { siteId: this.room.siteId, count: gone });
      if (!this.room.standing.putAway) {
        const owed = this.store.owed(now, SWEEP_MAX);
        let again = owed;
        if (now - this.swept >= SWEEP_EVERY_MS) {
          this.swept = now;
          again = [
            ...owed,
            ...this.store.stuck(now - STUCK_AFTER_MS, SWEEP_MAX).filter((id) => !this.queued(id)),
          ];
        }
        for (const id of again) this.raise(id, now, this.store.again(id, now));
        if (again.length > 0)
          console.info('[enquiries] raised', { siteId: this.room.siteId, count: again.length });
        await this.tell(now);
      }
    } catch (error) {
      console.warn('[enquiries] sweep failed', { siteId: this.room.siteId, error: String(error) });
      this.tellNotBefore = now + TELL_AGAIN_MS;
    }
    this.rearm();
    // One that keeps failing never spins the room.
    if (this.at !== null) this.at = Math.max(this.at, now + 1000);
  }

  // Whether its start still waits on the rules' queue.
  private queued(id: string): boolean {
    return (
      this.room.state.storage.sql
        .exec('SELECT 1 FROM automation_queue WHERE instr(event, ?) > 0 LIMIT 1', `"${id}"`)
        .toArray().length > 0
    );
  }

  private async tell(now: number): Promise<void> {
    const { count, reasons } = this.store.waiting(now);
    const full = this.store.note(FULL) !== null;
    if (count === 0 && !full) return;
    const told = this.store.note(TOLD);
    if (now < this.tellNotBefore || (told !== null && now - Number(told) < TELL_EVERY_MS)) return;
    const sent = await tellOwner(this.room, { count, reasons, full });
    if (sent) {
      this.store.setNote(TOLD, String(now));
      this.store.setNote(FULL, null);
      console.info('[enquiries] told', { siteId: this.room.siteId, count });
    } else this.tellNotBefore = now + TELL_AGAIN_MS;
  }

  // ---- Keeping -------------------------------------------------------------------------------------------------------

  /** Keeps one answer and starts its form's rule, in one transaction. The visitor is thanked only once this answers. */
  async take(answer: NewAnswer, now = Date.now()): Promise<Taken> {
    if (new TextEncoder().encode(JSON.stringify(answer.answers)).length > ENQUIRY_BYTES_MAX)
      return 'large';
    const { section, page } = answer;
    const meets = this.store.met(section)
      ? null
      : await this.meeting([{ section, page, ...(answer.old ? { old: answer.old } : {}) }]);
    let taken: Taken = 'kept';
    this.room.state.storage.transactionSync(() => {
      meets?.(now);
      const kept = this.store.keep(answer, now);
      if (kept === 'full') {
        taken = 'full';
        this.store.setNote(FULL, String(now));
      } else if (kept === 'kept') {
        this.room.visits.noteAnswer(section);
        this.raise(answer.id, now, 1);
      }
    });
    this.rearm();
    console.info(`[enquiries] ${taken}`, { siteId: this.room.siteId });
    return taken;
  }

  /** Starts Contact Form Answered for a kept one; or, with no rule on to hear it, says so on it at once. */
  private raise(id: string, now: number, tries: number): void {
    const kept = this.store.get(id, now);
    if (!kept) return;
    const { automations } = this.room;
    if (!automations.store.enabled().some((r) => hearsForm(r, kept.section))) {
      this.store.write(
        kept,
        { state: 'unsent', reason: this.silent(kept.section), retryAt: null },
        now,
      );
      return;
    }
    const event: ItemEvent = {
      id: `enquiry:${id}${tries > 1 ? `:${tries}` : ''}`,
      kind: CONTACT_ANSWERED,
      at: now,
      data: { [ENQUIRY_ID]: id, [ENQUIRY_FORM]: kept.section },
    };
    // A full queue leaves it with no result, and the next sweep starts it again.
    queueItemEvent(this.room.state.storage.sql, automations, event);
  }

  // Why no rule hears the form.
  private silent(section: string): EnquiryReason {
    const heard = this.room.automations.store.list().filter((r) => hearsForm(r, section));
    const paused = heard.find((r) => r.paused);
    if (paused) return isAccessPause(paused.paused!.reason) ? 'access' : 'paused';
    return heard.length > 0 ? 'off' : 'no_rule';
  }

  // ---- Meeting forms ---------------------------------------------------------------------------------------------------

  /** What meets these forms once run in a transaction, its people looked up first; null where there is nobody to make a
   *  rule for (a guest's site), so the forms stay unmet. */
  private async meeting(seeds: readonly Seed[]): Promise<((now: number) => void) | null> {
    const env = this.room.requireEnv();
    const meta = await readSiteMeta(env, this.room.siteId!);
    if (!isAccount(meta?.ownerId)) return null;
    const owner = meta.ownerId;
    const ready = seeds
      .filter((s) => !this.store.met(s.section))
      .map((s): Seed => {
        const held = this.store.note(`${OLD}${s.section}`);
        return held === null ? s : { ...s, old: JSON.parse(held) as OldSendTo };
      });
    for (const id of new Set(ready.map((s) => authorFor(s.old, owner))))
      if (!this.people.has(id)) {
        const who = await getParticipant(env, id).catch(() => null);
        this.people.set(id, {
          id,
          name: who?.name ?? SOMEONE.name,
          color: who?.color ?? SOMEONE.color,
        });
      }
    return (now) => {
      for (const seed of ready) {
        meetForm(
          {
            store: this.store,
            rules: this.room.automations.store,
            person: (id) => this.people.get(id) ?? { ...SOMEONE, id },
            owner,
            now,
          },
          seed,
        );
        this.store.setNote(`${OLD}${seed.section}`, null);
      }
    };
  }

  /** A save from an editor opened before places were rules still carries the setting, which is never stored: kept beside
   *  the form until it is met, as the person who saved it. */
  noteOld(section: string, old: OldSendTo, writer: string): void {
    if (!this.ready || this.store.met(section)) return;
    this.store.setNote(
      `${OLD}${section}`,
      JSON.stringify(old.kind === 'plan' ? { ...old, chosenBy: writer } : old),
    );
  }

  /** Meets every form of the site as it is saved, and `also` (one the editor shows before its first save): on the first
   *  request of a wake, as the site is published, and as the settings open. Costs one small read when nothing changed. */
  async meetSaved(also?: Seed): Promise<void> {
    if (!this.ready) return;
    const { sql } = this.room.state.storage;
    const mark = sql
      .exec("SELECT group_concat(id || ':' || rev, ' ') AS mark FROM tabs")
      .toArray()[0]?.['mark'];
    const unmet = also && !this.store.met(also.section);
    if (!unmet && mark === this.store.note(MET)) return;
    const seeds: Seed[] = [];
    // Only a body that holds a Contact section is read.
    for (const row of sql
      .exec<{ data: string }>(`SELECT data FROM tabs WHERE instr(data, '"contact"') > 0`)
      .toArray()) {
      try {
        const raw = (JSON.parse(row.data) as { site?: unknown }).site;
        const site = raw ? parseSite(raw, defaultSiteTheme()) : undefined;
        if (site) seeds.push(...seedsOf(site, raw));
      } catch {
        // A tab that doesn't parse holds no form.
      }
    }
    if (also && !seeds.some((s) => s.section === also.section)) seeds.push(also);
    const fresh = seeds.filter((s) => !this.store.met(s.section));
    if (fresh.length > 0) {
      const meets = await this.meeting(withLive(fresh, await this.live()));
      if (!meets) return;
      this.room.state.storage.transactionSync(() => meets(Date.now()));
    }
    this.store.setNote(MET, typeof mark === 'string' ? mark : '');
  }

  /** The live build's forms (`_host/contact.json`), or null for a site that isn't live. */
  private async live(): Promise<Record<string, unknown> | null> {
    const env = this.room.requireEnv();
    const siteId = this.room.siteId!;
    const reg = await siteRegistry(env)?.site(siteId);
    if (!reg?.buildId || reg.state !== 'live') return null;
    const file = await env.SITES_BUCKET?.get(`sites/${siteId}/${reg.buildId}/_host/contact.json`);
    if (!file) return null;
    const read = JSON.parse(await new Response(file.body).text()) as { contacts?: unknown };
    return (read.contacts as Record<string, unknown> | undefined) ?? null;
  }

  // ---- A run -----------------------------------------------------------------------------------------------------------

  /** Asked before a run spends anything: nothing left to do for it, paid for by an earlier try, or its author gone. */
  async before(rule: ItemRule, event: ItemEvent): Promise<RunBefore | null> {
    const id = enquiryOf(event);
    if (id === null) return null;
    const kept = this.store.get(id, Date.now());
    if (!kept) return { later: true };
    const had = kept.rules[rule.id];
    if (had && !this.left(kept, rule)) return { later: true };
    if (!(await this.mayEdit(rule.edited.by.id))) return { pause: NO_SITE_ACCESS };
    return had?.paid ? { paid: true } : null;
  }

  // Whether the rule has more to do by itself: a limit to try again, or a place a restart cut off. A month that ran out
  // is the owner's to send on.
  private left(kept: Kept, rule: ItemRule): boolean {
    const had = kept.rules[rule.id];
    return (
      had?.why === 'day' ||
      (!!had && !had.result && !had.why) ||
      Object.values(kept.places).some(
        (p) => p.rule === rule.id && (p.state === 'limit' || p.state === 'sending'),
      )
    );
  }

  private async mayEdit(person: string): Promise<boolean> {
    const env = this.room.requireEnv();
    if (person === ANONYMISED_PERSON) return false;
    const meta = await readSiteMeta(env, this.room.siteId!);
    // The owner of a site of their own: nobody to ask.
    if (meta && !meta.teamId && meta.ownerId === person) return true;
    // Not known is never a no: the answer goes.
    return (await new RuleSite(env, this.room.siteId!, person).mayPublish()) !== 'no';
  }

  /** What a run tells of each place it reaches. */
  watch(rule: ItemRule, event: ItemEvent): RunWatch | null {
    const id = enquiryOf(event);
    if (id === null) return null;
    const hand = this.hands.get(event.id);
    const places = new Map((hand ?? placesOf(rule)).map((p) => [p.at, p.key]));
    const keyAt = (at: string): string | undefined => places.get(at);
    const change = (fn: (places: Places, rules: Rules) => void): void => {
      const now = Date.now();
      const kept = this.store.get(id, now);
      if (!kept) return;
      fn(kept.places, kept.rules);
      this.store.write(kept, standingOf(kept.rules, kept.places), now);
    };
    const put = (key: string, step: ItemPart, more: Partial<PlaceRecord>): void =>
      change((held, rules) => {
        const { reached, again } = held[key] ?? {};
        held[key] = {
          rule: rule.id,
          label: placeLabel(step),
          state: 'sending',
          at: Date.now(),
          ...(reached ? { reached } : {}),
          ...(again ? { again } : {}),
          ...more,
        };
        // Its run is spent by now, whatever comes of the rest.
        if (!hand) rules[rule.id] = { paid: true };
      });
    return {
      begin: (step, at) => {
        const kept = this.store.get(id, Date.now());
        if (!kept) return { skip: 'Not sent: the enquiry was deleted' };
        const key = isPlace(step) ? keyAt(at) : undefined;
        if (key === undefined) return null;
        const mark = `${id} ${key}`;
        const had = kept.places[key];
        if (this.out.has(mark)) return { skip: 'Being sent now' };
        if (!hand && had?.state === 'sent') return { skip: 'Sent already' };
        if (!hand && had?.state === 'unsure') return { skip: 'It may have been sent already' };
        // Cut off as it was being sent. An email can't be asked whether it went; anything else is made once by its key.
        if (!hand && had?.state === 'sending' && step.kind === 'email') {
          put(key, step, { state: 'unsure' });
          return { skip: 'It may have been sent already' };
        }
        this.out.add(mark);
        put(key, step, {});
        return had?.reached?.length && had.state !== 'sent' ? { except: had.reached } : null;
      },
      ended: (step, at, outcome) => {
        const key = isPlace(step) ? keyAt(at) : undefined;
        if (key === undefined) return;
        this.out.delete(`${id} ${key}`);
        const before = this.store.get(id, Date.now())?.places[key]?.reached ?? [];
        const reached = [...before, ...(outcome.reached ?? [])];
        put(key, step, {
          ...placeAfter(outcome, reached.length > 0),
          ...(outcome.reached ? { reached } : {}),
        });
      },
      key: (step, at) => this.keyOf(id, keyAt(at) ?? step.kind),
      over: (run, why) => {
        if (hand) return;
        if (!run && !why) return;
        change((_held, rules) => {
          const { paid } = rules[rule.id] ?? {};
          const lost = run?.reason === NO_SITE_ACCESS;
          rules[rule.id] = {
            ...(run ? { result: run.result } : {}),
            ...(why ? { why } : lost ? { why: 'access' as const } : {}),
            ...(why === 'day' ? { until: nextDay(Date.now()) } : {}),
            ...(paid ? { paid } : {}),
          };
        });
        this.rearm();
      },
    };
  }

  // What another service knows a place's send by: the same for the same enquiry and place, so a retry makes nothing
  // twice; a fresh one only to send on again what had arrived.
  private keyOf(id: string, key: string): string {
    const kept = this.store.get(id, Date.now());
    const again = kept?.places[key]?.again;
    return `enquiry:${id}:${key}${again ? `:${again}` : ''}`;
  }

  /** Make a Card from the Answer, as the rule's author. */
  async card(step: ItemPart, ctx: ItemActionContext): Promise<StepOutcome> {
    const env = this.room.requireEnv();
    const siteId = this.room.siteId!;
    const id = enquiryOf(ctx.event);
    const kept = id === null ? null : this.store.get(id, Date.now());
    if (!kept) return { ok: false, text: 'The enquiry was deleted' };
    const place = `card:${textOf(step['planId'])}`;
    const by = ctx.rule.edited.by.id;
    return makeCard(env, step as unknown as AnswerCard, {
      person: by === ANONYMISED_PERSON ? null : by,
      siteId,
      siteName: ctx.outline.name.slice(0, 200) || 'Your site',
      answers: kept.answers,
      key: this.keyOf(kept.id, place),
    });
  }

  /** The values a rule names of the answer; Test Rule's are made up from the form's own questions. */
  async values(
    event: ItemEvent,
    rule: ItemRule,
    named: ReadonlySet<string>,
    conditions: readonly ItemPart[],
  ): Promise<Record<string, string>> {
    if (rule.trigger.kind !== CONTACT_ANSWERED) return {};
    const id = enquiryOf(event);
    if (id !== null) {
      const kept = this.store.get(id, Date.now());
      return enquiryValues(kept?.answers ?? [], !!kept?.repliedAt, named, conditions);
    }
    const { form } = rule.trigger as unknown as ContactAnswered;
    const site = await savedSite(this.room.requireEnv().SITE_DB, this.room.siteId!);
    const section = site?.sections.find((s) => (form ? s.id === form : s.kind === 'contact'));
    const fields = site && section ? contactFields(sectionRoot(site, section)) : [];
    return enquiryValues(testAnswers(fields), false, named, conditions);
  }

  // ---- By hand ---------------------------------------------------------------------------------------------------------

  /** Where a form's answers go: its rules' places, else the owner's email. */
  places(section: string): { places: Place[]; rule: ItemRule | null; sends: boolean } {
    const found = formRulesOf(this.room.automations.store.list(), section);
    if (found.kind === 'none' || found.places.length === 0)
      return { places: placesOf({ steps: [ownerEmail()] }), rule: null, sends: false };
    return { places: found.places, rule: found.rule, sends: found.rule.enabled };
  }

  /** Sends kept ones on, free, with the form's rule on, off, paused or gone. `waiting`: they were gathered as the ones
   *  not sent, so one sent since is passed over; one named by hand is sent again. */
  async sendOn(
    ids: readonly string[],
    keys: readonly string[] | null,
    caller: AutomationPerson,
    waiting = false,
  ): Promise<Omit<SendOnAnswer, 'left'>> {
    const deps = this.room.automations.deps();
    const out: Omit<SendOnAnswer, 'left'> = { sent: 0, failed: [] };
    if (!deps) return out;
    for (const id of ids) {
      const kept = this.store.get(id, Date.now());
      if (!kept || (waiting && kept.state !== 'unsent')) continue;
      if (this.handing.has(id)) {
        out.failed.push({ id, reason: 'It is being sent now.' });
        continue;
      }
      this.handing.add(id);
      try {
        const reason = await this.sendOne(deps, kept, keys, caller);
        if (reason === null) out.sent += 1;
        else out.failed.push({ id, reason });
      } finally {
        this.handing.delete(id);
      }
    }
    this.rearm();
    console.info('[enquiries] sent-on', {
      siteId: this.room.siteId,
      sent: out.sent,
      failed: out.failed.length,
    });
    return out;
  }

  // One sent on: null, or why it wasn't.
  private async sendOne(
    deps: NonNullable<ReturnType<SiteRoom['automations']['deps']>>,
    kept: Kept,
    keys: readonly string[] | null,
    caller: AutomationPerson,
  ): Promise<string | null> {
    const { places, rule } = this.places(kept.section);
    // With none named: each place still to reach, else every one.
    const todo = places.filter((p) => kept.places[p.key]?.state !== 'sent');
    const chosen = keys ? places.filter((p) => keys.includes(p.key)) : todo.length ? todo : places;
    if (chosen.length === 0) return 'Pick where to send it.';
    const author =
      rule && (await this.mayEdit(rule.edited.by.id))
        ? rule.edited
        : { by: caller, at: Date.now() };
    // One that had arrived is sent again under a key of its own.
    for (const p of chosen) {
      const had = kept.places[p.key];
      if (had?.state === 'sent') {
        had.again = (had.again ?? 0) + 1;
        delete had.reached;
      }
    }
    const now = Date.now();
    this.store.write(kept, standingOf(kept.rules, kept.places), now);
    const event: ItemEvent = {
      id: `enquiry:${kept.id}:hand:${crypto.randomUUID()}`,
      kind: CONTACT_ANSWERED,
      at: now,
      data: { [ENQUIRY_ID]: kept.id, [ENQUIRY_FORM]: kept.section },
    };
    const steps = chosen.map((p) => p.step);
    const byHand: ItemRule = {
      id: rule?.id ?? '',
      name: rule?.name ?? 'Enquiries',
      trigger: { kind: CONTACT_ANSWERED },
      conditions: [],
      steps,
      chain: false,
      timeZone: rule?.timeZone ?? 'UTC',
      enabled: true,
      made: author,
      edited: author,
    };
    this.hands.set(
      event.id,
      chosen.map((p, i) => ({ ...p, at: String(i) })),
    );
    try {
      await runItemRule({ ...deps, tier: null }, { outline: null, today: 0 }, byHand, event, {
        hand: true,
      });
    } finally {
      this.hands.delete(event.id);
    }
    const after = this.store.get(kept.id, Date.now());
    if (!after) return null;
    const missed = chosen.map((p) => after.places[p.key]).find((p) => p?.state !== 'sent');
    if (missed) return missed.reason ?? 'It couldn’t be sent. Try again.';
    // Sent where the person chose: nothing else of it is still owed.
    const held = Object.fromEntries(
      Object.entries(after.places).filter(([, p]) => p.state === 'sent'),
    );
    this.store.write(
      { id: kept.id, places: held, rules: after.rules },
      { state: 'sent', reason: null, retryAt: null },
      Date.now(),
    );
    return null;
  }

  // ---- What the editor asks ----------------------------------------------------------------------------------------------

  /** Every form of the saved site, with where its answers go and how many wait. */
  async forms(asked?: string): Promise<FormState[]> {
    const env = this.room.requireEnv();
    const siteId = this.room.siteId!;
    const site = await savedSite(env.SITE_DB, siteId);
    const pages = new Map((site ? seedsOf(site, null) : []).map((s) => [s.section, s.page]));
    if (asked && !pages.has(asked)) pages.set(asked, 'this page');
    await this.meetSaved(asked ? { section: asked, page: pages.get(asked)! } : undefined);
    const held = this.store.forms();
    const counts = this.store.countsByForm(Date.now());
    const states = [...pages].map(([section, page]) => {
      const { places, rule, sends } = this.places(section);
      const n = counts.get(section) ?? { total: 0, unsent: 0 };
      return {
        rule,
        places,
        state: {
          section,
          page,
          rule: held.get(section)?.rule ?? null,
          moved: held.get(section)?.moved ?? false,
          sends,
          places: places.map((p) => ({ key: p.key, label: placeLabel(p.step), kind: p.step.kind })),
          ...n,
        } satisfies FormState,
      };
    });
    return Promise.all(
      states.map(async ({ rule, places, state }): Promise<FormState> => {
        const cards = places.filter((p) => p.step.kind === ANSWER_CARD && p.step['planId']);
        const reach = await Promise.all(
          cards.map((p) =>
            rule
              ? planReachable(env, p.step as unknown as AnswerCard, rule.edited.by.id, siteId)
              : Promise.resolve(null),
          ),
        );
        const unreached = cards
          .filter((_, i) => reach[i] === false)
          .map((p) => textOf(p.step['planId']));
        return unreached.length ? { ...state, unreached } : state;
      }),
    );
  }
}

/** How a place stands after its step. */
export function placeAfter(
  outcome: WatchedOutcome,
  anyReached: boolean,
): Pick<PlaceRecord, 'state' | 'reason' | 'until'> {
  if (outcome.limit) return { state: 'limit', reason: outcome.text, until: outcome.limit.until };
  if (outcome.month) return { state: 'month', reason: outcome.text };
  if (outcome.unsure) return { state: 'unsure', reason: outcome.text };
  // Typed-in addresses that reached nobody: each has unsubscribed.
  if (!outcome.ok || (outcome.reached && !anyReached))
    return { state: 'failed', reason: outcome.text };
  return { state: 'sent' };
}
