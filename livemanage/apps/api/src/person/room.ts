// One person's Durable Object: their file, their rules and what falls due in it. The Worker has already asked the index
// who the caller is to this person; what that lets them do is decided here, by request.ts.
import { spendAskIn } from '@liveworkspace/ask/server';
import { DurableObject } from 'cloudflare:workers';
import {
  addDays,
  newDetails,
  writeFile,
  type PersonDetails,
  type PersonFile,
} from '@livemanage/people';
import { KINDS } from '@livemanage/people/automations';
import { armRoomAlarm, disarmRoomAlarm } from '@liveworkspace/api-kit/room-alarm';
import type { AutomationPerson } from '@liveworkspace/automations';
import {
  CLOSED_PERSON,
  forgetRoomAutomations,
  hearsEvent,
  incomingItemHook,
  itemCallerOf,
  itemEmailOptOut,
  newRoomEngine,
  newRoomStanding,
  queueEvent,
  restoreRoomAutomations,
  roomDoors,
  roomTier,
  ruleAnonymiseWrites,
  runRoomAutomations,
  serveItemAutomations,
  SOMEONE,
  type HookCall,
  type ItemEngine,
  type ItemStandingKeeper,
  type StandingGrant,
} from '@liveworkspace/automations/room';
import {
  FLUSH_IDLE_MS,
  FLUSH_RETRY_MS,
  flushAfterWrite,
  ItemDb,
  nextOutboxFlushAt,
  outboxDueAt,
  recordItemEditor,
  type ExportResult,
  type ItemHeadSync,
} from '@liveworkspace/index-app';
import { sqlItemHeadSync } from '@liveworkspace/index-app/room/sessions/head';
import { isSnapshotTaken, snapshotCallerOf } from '@liveworkspace/index-app/room/storage/snapshots';
import { anonymiseJsonText, closedPersonIds } from '@liveworkspace/index-app';
import type { ItemStanding } from '@liveworkspace/index-client';
import {
  clearSnapshotAuthors,
  serveSnapshots,
  snapshotRetention,
} from '@liveworkspace/snapshots/server';
import type { ItemTier } from '@liveworkspace/subscription';
import { profileOf, pusher, recipientsOf, teamPeople } from '../accounts';
import { itemSpaceId } from '@liveworkspace/api-schema/my-work';
import { appBaseUrl, catchupDueEmail, notifier, recordUrl, sendEmail } from '../email';
import { indexService } from '../index-service';
import { LISTENER, Listeners, spaceObject, type Listener } from '../live/listeners';
import { json, notFound } from '../responses';
import { roomOf } from '../routes/context';
import type { Env, RoomEnv } from '../types';
import type { Caller } from '@livemanage/person-file';
import { assigned, happened } from './happened';
import { OUTBOX, pushToIndex } from './index-push';
import { alreadyPast, dayAt, momentKey, momentsAfter, morningOf, type Moment } from './moments';
import { personRequest } from '@livemanage/person-file';
import { rulesKit } from './rules';
import { ensureSchema, hasSchema } from './schema';
import { snapshotDoor } from './snapshots';
import { PersonStore } from './store';

const FILE_MIME = 'application/vnd.livemanage+json';
/** Whose the file is, as the index has it now. */
type Belongs = { owner: string; team: string | null };
export type Start = Belongs & { name: string; details?: Partial<PersonDetails> };
/** The day up to which what fell due has been looked at. */
const SEEN = 'seen';
/** The moments since then that were past when they were written down, so they start nothing. */
const PASSED = 'passed';
/** How they look in a list, as the index was last given it. */
const LOOK = 'look';
/** A new look goes to the index at once, and no sooner than this after the last push: a list beside an open person shows
 *  it, where the rest of what the index is owed can wait its minute. */
const LOOK_GAP_MS = 2_000;

export class PersonRoom extends DurableObject<Env> {
  readonly state: DurableObjectState;
  readonly roomEnv: RoomEnv | null;
  readonly store: PersonStore;
  readonly tier: ItemTier;
  readonly standing: ItemStandingKeeper;
  readonly automations: ItemEngine;
  personId: string | null = null;
  schemaReady = false;
  flushAt: number | null = null;
  private lastFlushAt = 0;
  private dueAt: number | null = null;
  private readonly db: ItemDb;
  private readonly head: ItemHeadSync;
  private readonly listeners: Listeners;

  constructor(state: DurableObjectState, env: Env) {
    super(state, env);
    this.state = state;
    this.listeners = new Listeners(state);
    const sql = () => state.storage.sql;
    this.db = new ItemDb(sql(), {
      transaction: (fn) => state.storage.transactionSync(fn),
      ensureSchema: () => this.ensure(),
      onWrite: () => this.wrote(),
    });
    this.store = new PersonStore(this.db);
    this.standing = newRoomStanding<Env>(this, {
      item: 'person',
      itemWord: KINDS.itemWord,
      collab: false,
      asks: { id: () => this.personId, env: () => env, index: (e) => indexService.appClient(e) },
    });
    this.automations = newRoomEngine(this, { kinds: KINDS, kit: () => rulesKit(this) });
    this.roomEnv = { ...env, DB: this.db.asD1(), AUTOMATIONS: this.automations };
    this.tier = roomTier({
      app: 'livemanage.app',
      env: () => env,
      sql,
      ready: () => this.schemaReady,
      table: 'person',
      id: () => this.personId,
      defer: (work) => state.waitUntil(work),
    });
    this.head = sqlItemHeadSync({
      sql,
      table: 'person',
      itemId: () => this.personId,
      ensureSchema: () => this.ensure(),
      leaving: async () => {},
      taken: () => this.wrote(),
    });
    void state.blockConcurrencyWhile(async () => {
      this.standing.restore(await state.storage.get(this.standing.key));
      if (!hasSchema(sql())) return;
      this.ensure();
      this.personId = this.store.head()?.id ?? null;
      this.flushAt = outboxDueAt(sql());
      this.watch();
      restoreRoomAutomations(this, Date.now());
      this.armAlarm();
    });
  }

  // ---------- Its storage ----------

  private ensure(): void {
    if (this.schemaReady) return;
    ensureSchema(this.state.storage.sql);
    this.schemaReady = true;
  }
  /** Whether there is a file here. Reads only, so an id nobody made stays empty. */
  started(): boolean {
    return hasSchema(this.state.storage.sql) && this.store.head() !== null;
  }
  /** Their photo's id, or null for none. */
  photo(): string | null {
    return this.started() ? this.store.head()!.details.photo : null;
  }
  private bind(id: string): void {
    this.personId ??= id;
    if (this.personId !== id) throw new Error('that id is not this object’s');
  }
  private wrote(): void {
    const { sql } = this.state.storage;
    this.flushAt = flushAfterWrite(sql, this.flushAt, Date.now(), this.lastFlushAt) ?? this.flushAt;
    this.armAlarm();
  }
  /** When the next thing falls due, so an object with nothing coming never wakes. */
  private watch(): void {
    const next = this.moments()[0];
    this.dueAt = next ? Math.max(Date.now(), morningOf(next.day)) : null;
    this.armAlarm();
  }
  private moments(): Moment[] {
    const passed = this.passed();
    return this.unseen().filter((moment) => !passed.has(momentKey(moment)));
  }
  private passed(): Set<string> {
    return new Set(JSON.parse(this.store.kept(PASSED) ?? '[]') as string[]);
  }
  /** After a change: what it wrote down too late is passed over. `before`: what was coming until then. */
  private changedFrom(before: readonly Moment[]): void {
    const known = new Set(before.map(momentKey));
    const passed = this.passed();
    const today = dayAt(Date.now());
    const over = this.unseen().filter((moment) => {
      const key = momentKey(moment);
      return passed.has(key) || (!known.has(key) && alreadyPast(moment, today));
    });
    if (over.length + passed.size > 0)
      this.store.keepValue(PASSED, JSON.stringify(over.map(momentKey)));
    this.watch();
  }
  private unseen(): Moment[] {
    const head = this.store.head();
    if (!head) return [];
    const addedOn = dayAt(head.createdAt);
    const seen = this.store.kept(SEEN) ?? addDays(addedOn, -1);
    const { store } = this;
    return momentsAfter(
      { addedOn, details: head.details, records: store.records(), reviews: store.reviews() },
      seen,
      dayAt(Date.now()),
    );
  }

  armAlarm(): void {
    const due = [this.flushAt, this.dueAt, this.automations.schedule.wakeAt];
    armRoomAlarm(this.state.storage, due, Date.now());
  }
  /** Built-in AI's daily count, kept in an object named for the account rather than in anyone's file. */
  spendAsk(day: string, cap: number): Promise<boolean> {
    return spendAskIn(this.ctx.storage, day, cap);
  }
  override async alarm(): Promise<void> {
    const now = Date.now();
    if (this.started()) {
      if (this.flushAt !== null && this.flushAt <= now) await this.push(now);
      if (this.dueAt !== null && this.dueAt <= now) await this.fallDue(now);
      // A rule may put an earlier snapshot back.
      const before = this.moments();
      const saved = this.savedAt();
      await runRoomAutomations(this, Date.now());
      if (this.started()) this.changedFrom(before);
      this.tellIfSaved(saved);
    }
    this.armAlarm();
  }
  private async push(now: number): Promise<void> {
    this.flushAt = null;
    this.lastFlushAt = now;
    try {
      const more = await pushToIndex(this.roomEnv!, this.store);
      this.flushAt = more
        ? now + FLUSH_IDLE_MS
        : nextOutboxFlushAt(this.state.storage.sql, Date.now(), this.lastFlushAt);
      this.lookTaken();
    } catch (error) {
      console.warn('[person] the index was not told', { error: String(error) });
      this.flushAt = now + FLUSH_RETRY_MS;
    }
  }

  // ---------- Who is told that something changed ----------

  /** A page that will listen to this object. Only the Worker comes here, once the ticket is checked. */
  override async fetch(request: Request): Promise<Response> {
    const listener = JSON.parse(request.headers.get(LISTENER) ?? 'null') as Listener | null;
    if (!listener) return notFound();
    const { 0: client, 1: server } = new WebSocketPair();
    this.listeners.add(server, listener, this.savedAt());
    return new Response(null, { status: 101, webSocket: client });
  }
  /** When the file was last saved, or null where there is none: a space's own object. */
  private savedAt(): number | null {
    return this.started() ? this.store.head()!.savedAt : null;
  }
  /** Tells the pages open on them, and has the index hear of a new look soon, if anything was saved since `before`. */
  private tellIfSaved(before: number | null): void {
    const saved = this.savedAt();
    if (saved === null || saved === before) return;
    this.listeners.tell(saved);
    if (this.store.kept(LOOK) === this.look()) return;
    const now = Date.now();
    const soon = this.lastFlushAt + LOOK_GAP_MS;
    // Not by the alarm where it can go now: one is never sooner than a second away.
    if (soon <= now) return this.state.waitUntil(this.push(now).then(() => this.armAlarm()));
    this.flushAt = Math.min(this.flushAt ?? soon, soon);
    this.armAlarm();
  }
  /** What a list shows of them beside their name. */
  private look(): string {
    const { photo, style, team } = this.store.head()!.details;
    return JSON.stringify([photo, style.colour, team.trim()]);
  }
  /** After a push: the lists they are in are told once the index has how they look now, which is what a list reads. */
  private lookTaken(): void {
    const look = this.look();
    if (this.store.owes('summary') || this.store.kept(LOOK) === look) return;
    this.store.keepValue(LOOK, look);
    this.tellLists();
  }
  /** Tells whoever has the list of one of these spaces open; the file's own unless the index named them. */
  private tellLists(spaces?: readonly string[]): void {
    const head = this.started() ? this.store.head() : null;
    const own = head && itemSpaceId(head);
    for (const space of spaces ?? (own ? [own] : [])) this.state.waitUntil(this.tellList(space));
  }
  /** Never fails what it follows: a page that isn't told reads when it is next returned to. */
  private async tellList(space: string): Promise<void> {
    try {
      await roomOf(this.roomEnv!, spaceObject(space)).listChanged();
    } catch (error) {
      console.warn('[live] a list was not told', { error: String(error) });
    }
  }
  /** This object stands for a space, and something in its list changed. */
  async listChanged(): Promise<void> {
    this.listeners.tell();
  }
  /** Their share links with these codes were revoked or changed. Answers how many pages that ended. */
  async revoked(id: string, codes: readonly string[]): Promise<number> {
    this.bind(id);
    return this.listeners.end(codes);
  }

  // ---------- What happens on a day of its own ----------

  private async fallDue(now: number): Promise<void> {
    const env = this.roomEnv!;
    const today = dayAt(now);
    const due = this.moments().filter((moment) => moment.day <= today);
    // Kept first, so a wake that fails half way never tells anyone twice.
    this.store.keepValue(SEEN, today);
    this.watch();
    if (this.standing.putAway) return;
    for (const moment of due) {
      if (moment.what === 'nudge') await this.nudge();
      else
        queueEvent(env, {
          id: momentKey(moment),
          kind: moment.what,
          at: now,
          ...(moment.what === 'action_overdue'
            ? { data: { 'action.text': moment.text, 'action.due': moment.due } }
            : {}),
        });
    }
  }
  /** Tells whoever keeps the file that it has been longer than usual, while they can still open it. */
  private async nudge(): Promise<void> {
    const env = this.roomEnv!;
    const { id, name, ownerId, teamId } = this.store.head()!;
    const to = (await recipientsOf(env, [ownerId], 'notifyCatchupDue')).get(ownerId);
    if (to && (await notifier.mayRead(env, { id, ownerId, teamId }, ownerId)))
      await sendEmail(env, { ...catchupDueEmail(env, { id, name }), to });
  }

  // ---------- Requests ----------

  /** Starts a file the index already lists. `false` for one that is here. */
  async create(id: string, start: Start, file?: PersonFile): Promise<boolean> {
    this.bind(id);
    if (this.started()) return false;
    const now = Date.now();
    const details = { ...newDetails(), ...file?.details, ...start.details };
    const { name, owner: ownerId, team: teamId } = start;
    this.store.start({ id, name, ownerId, teamId, details }, now);
    if (file) this.store.fill(file, now);
    this.changedFrom([]);
    this.tellIfSaved(null);
    return true;
  }

  /** One request to `/api/persons/<id>/<rest>`. */
  async route(
    id: string,
    request: Request,
    { caller, belongs, name }: { caller: Caller; belongs: Belongs; name: string },
  ): Promise<Response> {
    this.bind(id);
    // Made in the Explorer, so this is the first anyone has opened it.
    if (!this.started()) {
      if (!belongs.owner) return notFound();
      await this.create(id, { ...belongs, name });
    }
    await this.head.sync(belongs);
    if (!this.tier.fresh()) await this.tier.refresh();
    const url = new URL(request.url);
    const rest = url.pathname.split('/').slice(4).filter(Boolean);
    const editor = caller.level === 'edit' || caller.level === 'owner';
    if (rest[0] === 'automations') {
      const served = await serveItemAutomations({
        engine: this.automations,
        request,
        url,
        rest: rest.slice(1),
        caller: () =>
          itemCallerOf({
            editor,
            signedIn: true,
            token: caller.agent === null ? null : {},
            callerId: caller.id,
            person: () => this.author(caller),
            reader: caller.level !== null,
          }),
      });
      return served ?? notFound();
    }
    const env = this.roomEnv!;
    const reverts = rest[0] === 'snapshots' && request.method !== 'GET';
    const coming = reverts ? this.moments() : [];
    const saved = this.savedAt();
    const response = await serveSnapshots({
      db: env.DB,
      itemId: id,
      request,
      rest,
      caller: () =>
        snapshotCallerOf({
          token: caller.agent !== null,
          owner: caller.id,
          workbench: false,
          mayEdit: async () => editor,
          person: () => this.author(caller),
          itemOwner: async () => this.store.head()!.ownerId,
        }),
      door: () => snapshotDoor(env, this.store),
      handle: () => this.answer(request, rest, caller),
      retention: () => snapshotRetention(env, 'livemanage.app', this.tier.scope()),
    });
    if (reverts) this.changedFrom(coming);
    this.tellIfSaved(saved);
    if (isSnapshotTaken(rest, request, response) && hearsEvent(env, 'snapshot_taken'))
      queueEvent(env, {
        id: `snapshot:${crypto.randomUUID()}`,
        kind: 'snapshot_taken',
        at: Date.now(),
        by: await this.author(caller),
        role: 'editor',
      });
    return response;
  }

  private async author({ id, name }: Caller): Promise<AutomationPerson> {
    const { color } = await profileOf(this.roomEnv!, id);
    return { id, name, color: color ?? SOMEONE.color };
  }

  private async answer(request: Request, rest: string[], caller: Caller): Promise<Response> {
    const { method } = request;
    const body = method === 'GET' ? undefined : await request.json().catch(() => null);
    const keeper =
      rest[0] === 'summary'
        ? (await profileOf(this.roomEnv!, this.store.head()!.ownerId)).name
        : null;
    // Nothing is awaited from here until the save is made, so what is read before it is what it changes.
    const recordId = rest[0] === 'records' ? (rest[1] ?? null) : null;
    const before = recordId ? (this.store.record(recordId)?.record ?? null) : null;
    const coming = method === 'GET' ? [] : this.moments();
    const answer = personRequest(this.store, { method, path: rest, body }, caller, {
      now: Date.now(),
      newId: () => crypto.randomUUID(),
      keeper,
      site: appBaseUrl(this.roomEnv!),
      limits: {
        reviews: this.tier.limit('personReviews', null),
        ownScale: this.tier.limit('ownRatingScale', true),
      },
    });
    if (method !== 'GET' && answer.status < 300) {
      this.changedFrom(coming);
      const made = (answer.body as { id?: string }).id;
      this.saved(caller, rest[0] === 'records' ? (recordId ?? made ?? null) : null, before);
    }
    return json(answer.body, { status: answer.status });
  }

  /** After a save: who made it, for the index, then what it means to rules and to whoever an action was given to. */
  private saved(
    caller: Caller,
    recordId: string | null,
    before: Parameters<typeof happened>[1],
  ): void {
    const env = this.roomEnv!;
    const { sql } = this.state.storage;
    const now = Date.now();
    const agent =
      caller.agent === null ? null : { name: caller.agent, via: caller.via ?? ('api' as const) };
    recordItemEditor((q, ...b) => sql.exec(q, ...b), OUTBOX, this.personId!, caller.id, now, agent);
    if (recordId === null) return;
    const after = this.store.record(recordId)?.record ?? null;
    const events = happened(recordId, before, after).filter(({ kind }) => hearsEvent(env, kind));
    // Kept in this file: whoever it is for is told nowhere else.
    const given =
      this.store.head()!.details.actionsTo === 'file' ? [] : assigned(before, after, caller.id);
    if (events.length + given.length === 0) return;
    const tell = async () => {
      const by = await this.author(caller);
      const role = caller.agent === null ? ('editor' as const) : ('agent' as const);
      for (const { kind, key, data } of events)
        queueEvent(env, {
          id: `${kind}:${key}`,
          kind,
          at: now,
          by,
          role,
          ...(data ? { data } : {}),
        });
      this.armAlarm();
      const { id, name, ownerId, teamId } = this.store.head()!;
      const people = given.length && teamId ? await teamPeople(env, teamId) : null;
      for (const { id: actionId, text, due, assignee } of given) {
        // Whoever can't open the file is told nothing, and no address is learned by trying.
        if (!assignee || !(await notifier.mayRead(env, { id, ownerId, teamId }, assignee)))
          continue;
        const member = people?.find((p) => p.userId === assignee);
        const item = { id, name };
        const url = recordUrl(env, id, recordId);
        await Promise.all([
          member &&
            notifier.notifyActionAssigned(env, {
              assignee: member,
              assignerUserId: caller.id,
              assignerName: caller.name,
              item,
              assigneeCanOpen: true,
              actionName: text,
              description: null,
              due,
            }),
          pusher.pushActionAssigned(env, {
            item: { ...item, ownerId, teamId },
            assignerId: caller.id,
            assignerName: caller.name,
            assigneeUserId: assignee,
            url,
            tag: `action:${actionId}`,
          }),
        ]);
      }
    };
    this.state.waitUntil(
      tell().catch((error: unknown) => console.warn('[person] not told', { error: String(error) })),
    );
  }

  // ---------- What the platform asks ----------

  async exportFile(id: string): Promise<string | null> {
    this.bind(id);
    return this.started() ? writeFile(this.store.file()) : null;
  }
  /** The same with the save it is as of, for the Drive mirror and a data export. */
  async exported(id: string, have: number | null): Promise<ExportResult> {
    const body = await this.exportFile(id);
    if (body === null) return { status: 'not_found' };
    const version = this.store.head()!.savedAt;
    return version === have
      ? { status: 'unchanged', version }
      : { status: 'ok', body, contentType: FILE_MIME, version };
  }
  async takeName(id: string, name: string): Promise<void> {
    this.bind(id);
    if (!this.started()) return;
    const renamed = this.store.head()!.name !== name;
    this.store.takeName(name);
    // A name of the index's own isn't a save, so it is said without a time.
    if (renamed) this.listeners.tell();
    this.tellLists();
  }
  async takeStanding(id: string, standing: ItemStanding): Promise<void> {
    this.bind(id);
    await this.standing.take(standing);
    // Whoever could open them may not now, or may again.
    this.listeners.end();
    this.tellLists(standing.spaces);
  }
  takeGrantStanding(grant: StandingGrant) {
    return this.standing.takeGrant(grant);
  }
  async incomingHook(id: string, ruleId: string, call: HookCall) {
    this.bind(id);
    return incomingItemHook(this.doors(), ruleId, call);
  }
  async emailOptOut(id: string, token: string): Promise<boolean> {
    this.bind(id);
    return itemEmailOptOut(this.doors(), token);
  }
  private doors() {
    return roomDoors(this, { started: () => this.started(), ensure: () => this.ensure() });
  }
  async joined(id: string, personId: string): Promise<void> {
    this.bind(id);
    const head = this.started() && this.store.head();
    if (!head) return;
    const env = this.roomEnv!;
    const { ownerId, name, teamId } = head;
    this.state.waitUntil(notifier.notifyJoin(env, { id, ownerId, name, teamId }, personId));
    if (!hearsEvent(env, 'joined')) return;
    const by = await this.author({ id: personId, name: '', agent: null, level: null });
    const joiner = (await profileOf(env, personId)).name ?? SOMEONE.name;
    queueEvent(env, {
      id: `joined:${personId}`,
      kind: 'joined',
      at: Date.now(),
      by: { ...by, name: joiner },
    });
  }
  async accessRequested(id: string, from: { id: string; name: string | null; requestId: string }) {
    this.bind(id);
    if (!this.started()) return;
    queueEvent(this.roomEnv!, {
      id: `access:${from.requestId}`,
      kind: 'access_requested',
      at: Date.now(),
      by: { id: from.id, name: from.name?.trim() || SOMEONE.name, color: SOMEONE.color },
    });
  }
  /** Someone's account has closed: their name goes from what they added, and from rules and versions. */
  async anonymise(id: string, personId: string, guestIds: readonly string[]): Promise<number> {
    this.bind(id);
    if (!this.started()) return 0;
    const { DB } = this.roomEnv!;
    const ids = closedPersonIds(personId, guestIds);
    const saved = this.savedAt();
    let changed = this.store.anonymise(personId, CLOSED_PERSON.name, Date.now());
    this.tellIfSaved(saved);
    const writes = await ruleAnonymiseWrites(DB, {
      ids,
      idList: JSON.stringify(ids),
      rewrite: (text) => {
        const { changed: any, value } = anonymiseJsonText(text, ids);
        return any ? value : null;
      },
    });
    if (writes.length) await DB.batch(writes);
    changed += writes.length + (await clearSnapshotAuthors(DB, ids, CLOSED_PERSON));
    this.head.forget();
    return changed;
  }
  async purge(id: string): Promise<void> {
    this.bind(id);
    const { storage } = this.state;
    this.listeners.end();
    this.tellLists();
    await disarmRoomAlarm(storage);
    await storage.deleteAll();
    this.schemaReady = false;
    this.flushAt = null;
    this.dueAt = null;
    forgetRoomAutomations(this);
  }
}
