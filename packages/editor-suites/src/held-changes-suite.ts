import { opsNotIn } from '@liveworkspace/workbench/lib/api/tab-saved';
import { sameJsonValue } from '@liveworkspace/model-core/same-json-value';
import { seededRandom } from '@liveworkspace/model-core/seeded-random';
import type { OwnWrites } from '@liveworkspace/workbench/lib/own-writes';
import { heldAs } from '@liveworkspace/workbench/lib/held-changes';
import type { Side } from '@liveworkspace/workbench/lib/away-edits';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Bound, TestElement, TestTab } from './bindings';

// The live connection alone down while saves go through (liveworkspace/docs/specs/011-workbench/two-people-one-element.md
// "When only the live connection is down"): two people, the room between them and the store under both. Each person is a
// browser of their own, its modules loaded apart: the product's own room client, receiver, save and rebase. Every frame,
// every step of a save and every read of a tab is let through by the test, so they can land in any order.

type Tabs = TestTab[];
type Op = { kind: string; tabId?: string | null } & Record<string, unknown>;
type Prepared = { ops: readonly Op[] };
type List = { name: string; tabs: { id: string; name: string }[] };
type Frame = { kind: string; op?: Op; ref?: number; epoch?: string; lastSeq?: number };
type Room = {
  send: Bound<[msg: object], void>;
  sequence: Bound<[op: never], Promise<boolean>>;
  close: () => void;
};
type Journal = { entries: { op: object }[] };

export type HeldChangesModules = {
  connectRoom: Bound<[itemId: string, self: never, handlers: never, options: never], Room>;
  receive: (op: never, options: never) => void;
  applyRoomOpToTabs: Bound<[tabs: never, op: never], object>;
  prepareTabSave: Bound<[before: never, tab: never, writes: OwnWrites], Prepared>;
  saveTabAndRelay: Bound<
    [
      before: never,
      tab: never,
      room: () => never,
      put: () => Promise<number>,
      prepared: never,
      digestOf: () => Promise<string>,
    ],
    Promise<number>
  >;
  rebaseLocalEdits: Bound<[fetched: never, screen: never, baseline: never, side?: Side], object>;
  createRemoteOpJournal: () => object;
  openSaveWindow: Bound<[journal: never], number>;
  closeSaveWindow: Bound<[journal: never], void>;
  baselineAfterSave: Bound<
    [journal: never, mark: number, tabs: never, name: string],
    { tabs: object }
  >;
  withOpsSince: Bound<[entries: never, mark: number, tab: never, saved: never], object>;
  /** Every op kind a client may send that changes the item. */
  MUTATION_OP_KINDS: readonly string[];
  away: typeof import('@liveworkspace/workbench/lib/away-edits');
  ownWrites: typeof import('@liveworkspace/workbench/lib/own-writes');
  stamps: typeof import('@liveworkspace/workbench/lib/api/tab-stamps');
};

const T = 't1';
const copy = <V>(v: V): V => JSON.parse(JSON.stringify(v)) as V;
const table = (rows: string[][]): TestElement => ({
  id: 'table',
  type: 'table',
  x: 0,
  y: 0,
  width: 300,
  height: 200,
  cells: rows,
});
const BLANK = () => [
  ['r1', '', ''],
  ['r2', '', ''],
  ['r3', '', ''],
];
const box: TestElement = {
  id: 'box',
  type: 'shape',
  shape: 'square',
  x: 0,
  y: 0,
  width: 100,
  height: 60,
  label: 'box',
};
const flush = () => vi.advanceTimersByTimeAsync(0);

/** `load` imports the product's modules afresh: it is called once for each person, as each has a browser of their own. */
export function describeHeldChanges(load: () => Promise<HeldChangesModules>): void {
  const browsers: HeldChangesModules[] = [];
  beforeAll(async () => {
    for (let i = 0; i < 2; i++) {
      vi.resetModules();
      browsers.push(await load());
    }
  }, 60_000);

  // The sockets each ticket opened.
  const opened = new Map<string, Socket[]>();
  class Socket {
    static OPEN = 1;
    readyState = 0;
    readonly listeners: Record<string, ((e: object) => void)[]> = {};
    readonly out: Frame[] = [];
    constructor(url: string) {
      const who = new URL(url, 'wss://room').searchParams.get('t')!;
      opened.set(who, [...(opened.get(who) ?? []), this]);
    }
    addEventListener(type: string, fn: (e: object) => void) {
      (this.listeners[type] ??= []).push(fn);
    }
    send(data: string) {
      if (data === 'ping') queueMicrotask(() => this.fire('message', { data: 'pong' }));
      else this.out.push(JSON.parse(data) as Frame);
    }
    close() {}
    fire(type: string, event: object = {}) {
      for (const fn of this.listeners[type] ?? []) fn(event);
    }
  }

  beforeEach(() => {
    opened.clear();
    vi.useFakeTimers();
    vi.stubGlobal('WebSocket', Socket);
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });
  const people: Person[] = [];
  afterEach(() => {
    for (const p of people.splice(0)) p.leave();
    older = null;
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const room = { log: [] as { from: string; op: Op; seq: number }[] };
  // Whose editor was opened before ops named the revision of their save.
  let older: Person | null = null;
  // Each test's own item: a browser remembers which copy it has of each.
  let itemId = 'd0';
  let items = 0;
  const store = { tab: { id: T, name: 'Shared', elements: [] } as TestTab, rev: 1 };

  class Person {
    screen: Tabs = [copy(store.tab)];
    readonly saved = { current: this.screen };
    private rev = store.rev;
    private socket: Socket | null = null;
    private readonly inbox: object[] = [];
    private readonly journal: { current: Journal };
    private readonly writes: OwnWrites;
    private readonly watch: { joined: () => void; dropped: () => void; leave: () => void };
    private readonly room: Room;
    // Reads of the tab not answered yet.
    readonly reads: (() => void)[] = [];
    // The save going: each step lets it on.
    private saving: { reach: () => void; answer: () => void } | null = null;
    private again = false;
    // The item's name and tabs as the save baseline has them.
    list: List = { name: 'Shared', tabs: [{ id: T, name: 'Shared' }] };
    private saves = 0;
    readonly heard: Op[] = [];

    readonly name: string;
    readonly m: HeldChangesModules;
    constructor(name: string, m: HeldChangesModules) {
      this.name = name;
      this.m = m;
      this.journal = { current: m.createRemoteOpJournal() as Journal };
      this.writes = m.ownWrites.createOwnWrites();
      this.watch = m.away.watchRoom();
      const readStored = () => this.read();
      this.room = m.connectRoom(
        itemId,
        { id: name, name, color: '#000' } as never,
        {
          onPresence: () => this.watch.joined(),
          onClose: () => this.watch.dropped(),
          onOp: (_from: string, op: Op) => this.receive(op),
          onResync: readStored,
          onReadAgain: readStored,
          savedList: () => this.list,
        } as never,
        { ticket: name, mintTicket: async () => name } as never,
      );
    }
    get tab() {
      return this.screen[0]!;
    }
    get cells() {
      return this.tab.elements.find((e) => e.id === 'table')!.cells as string[][];
    }
    set cells(cells: string[][]) {
      this.set('table', { cells });
    }
    get comments() {
      const el = this.tab.elements.find((e) => e.id === 'box')!;
      const thread = el.commentThread as { comments: { id: string }[] } | undefined;
      return (thread?.comments ?? []).map((c) => c.id);
    }
    private set(id: string, fields: object) {
      this.screen = this.screen.map((t) => ({
        ...t,
        elements: t.elements.map((e) => (e.id === id ? { ...e, ...fields } : e)),
      }));
    }
    type(row: string, col: number, text: string) {
      this.cells = this.cells.map((r) =>
        r[0] === row ? r.map((t, c) => (c === col ? text : t)) : r,
      );
    }
    addRow(row: string) {
      this.cells = [...this.cells, [row, '', '']];
    }
    // A comment goes to the room at the press and is saved after, as in the editor.
    comment(id: string) {
      const comment = { id, text: id, createdAt: 1, authorName: this.name, authorColor: '#000' };
      const op = {
        kind: 'el-delta',
        tabId: T,
        elementId: 'box',
        delta: { kind: 'comment-add', comment },
      };
      this.screen = this.m.applyRoomOpToTabs(this.screen as never, op as never) as Tabs;
      this.room.send({ kind: 'op', op });
    }
    /** One dot, sent at the press and saved after. */
    dot() {
      const op = {
        kind: 'vote',
        tabId: T,
        elementId: 'box',
        voter: this.name,
        delta: 1,
        round: 'R',
      };
      this.screen = this.m.applyRoomOpToTabs(this.screen as never, op as never) as Tabs;
      this.room.send({ kind: 'op', op });
    }
    get dots() {
      return (this.tab.vote as { votes: Record<string, string[]> }).votes.box ?? [];
    }
    sendOp(op: object) {
      this.room.send({ kind: 'op', op });
    }
    private receive(op: Op) {
      this.heard.push(op);
      this.again ||= this.saves > 0 && op.kind !== 'tab-saved';
      if (op.kind.endsWith('-meta') && op.kind !== 'tab-meta') return;
      this.m.receive(
        op as never,
        {
          markSeen: () => {},
          markTabLoaded: () => {},
          countAppliedOp: () => {},
          receiveTabSaved: (tab: TestTab, rev: number, digest: string) => {
            if (JSON.stringify(tab.elements) === digest) this.rev = Math.max(this.rev, rev);
          },
          resyncFromServer: () => this.read(),
          loadedTabIdsRef: { current: new Set([T]) },
          ownWrites: this.writes,
          saveBaseline: { tabs: this.saved, name: { current: 'Shared' }, journal: this.journal },
          applyRemoteOp: (apply: (tabs: Tabs) => Tabs) => {
            this.screen = apply(this.screen);
          },
        } as never,
      );
    }
    // The tab read again, as useRoomResync does it: what came during the read goes on it, and the edits here on top.
    private read(): Promise<void> {
      const away = this.m.away.awaySince() > 0;
      const mark = this.m.openSaveWindow(this.journal.current as never);
      const own = this.savedRev;
      return new Promise((done) => {
        this.reads.push(() => {
          const { entries } = this.journal.current;
          this.m.closeSaveWindow(this.journal.current as never);
          const was = this.saved.current[0]!;
          // Overtaken by a save from here: read once more, as it is now.
          if (this.savedRev !== own) return void this.read().then(done);
          const fetched = this.m.withOpsSince(
            opsNotIn(entries, store.rev) as never,
            mark,
            copy(store.tab) as never,
            was as never,
          ) as TestTab;
          this.screen = [
            this.m.rebaseLocalEdits(
              fetched as never,
              this.tab as never,
              was as never,
              this.m.away.sideOf(away),
            ) as TestTab,
          ];
          this.saved.current = [fetched];
          this.rev = store.rev;
          this.m.stamps.noteTabCopied(itemId, T, store.rev);
          done();
        });
      });
    }
    private savedRev = 0;

    /** Takes the tab as it is for a save; `reach` has it stored or refused, `answer` has this browser hear which. */
    async startSave() {
      if (this.saving || this.reads.length > 0) return;
      if (!this.again && sameJsonValue(this.tab, this.saved.current[0])) return;
      this.again = false;
      this.saves++;
      const [before, tab] = [this.saved.current[0]!, this.tab];
      const mark = this.m.openSaveWindow(this.journal.current as never);
      const prepared = this.m.prepareTabSave(before as never, tab as never, this.writes);
      let stored: number | null = null;
      let digest = '';
      let tell = () => {};
      const answered = new Promise<void>((resolve) => (tell = resolve));
      let reached = false;
      const reach = () => {
        if (reached) return;
        reached = true;
        if (this.rev < store.rev) return;
        Object.assign(store, { tab: copy(tab), rev: store.rev + 1 });
        stored = store.rev;
        digest = JSON.stringify(store.tab.elements);
      };
      const going = { reach, answer: () => (reach(), tell()) };
      this.saving = going;
      const close = () => this.m.closeSaveWindow(this.journal.current as never);
      void this.m
        .saveTabAndRelay(
          before as never,
          tab as never,
          () => this.room as never,
          async () => {
            await answered;
            if (stored === null) throw new Error('stale');
            this.rev = this.savedRev = stored;
            this.m.stamps.noteTabCopied(itemId, T, stored);
            return stored;
          },
          prepared as never,
          async () => digest,
        )
        .then(
          () => {
            this.saved.current = this.m.baselineAfterSave(
              this.journal.current as never,
              mark,
              [tab] as never,
              'Shared',
            ).tabs as Tabs;
            close();
          },
          () => {
            close();
            void this.read();
          },
        )
        .finally(() => (this.saving = null));
      await flush();
    }
    reach() {
      this.saving?.reach();
    }
    async answer() {
      this.saving?.answer();
      await flush();
    }
    async save() {
      await this.startSave();
      await this.answer();
    }
    async readAnswers() {
      for (const answer of this.reads.splice(0)) answer();
      await flush();
    }

    get up() {
      return this.socket !== null;
    }
    async join() {
      const socket = opened.get(this.name)!.at(-1)!;
      this.socket = socket;
      socket.readyState = 1;
      socket.fire('open');
      this.inbox.push({ kind: 'cursor', epoch: 'E', seq: room.log.length });
      await flush();
    }
    /** The live connection goes. `dead`: what was sent on it lately never arrived. */
    cut() {
      if (!this.socket) return;
      const socket = this.socket;
      this.socket = null;
      this.inbox.length = 0;
      socket.readyState = 3;
      socket.fire('close', { code: 1006 });
    }
    /** And comes back: the socket opens, and the room hears hello, sync and what was held. */
    async back() {
      if (this.socket) return;
      const before = opened.get(this.name)!.length;
      for (let i = 0; i < 8 && opened.get(this.name)!.length === before; i++)
        await vi.advanceTimersByTimeAsync(20_000);
      await this.join();
    }
    /** The room takes what was sent to it. */
    say() {
      for (const msg of this.socket?.out.splice(0) ?? []) {
        if (msg.kind === 'hello') this.inbox.push({ kind: 'presence', participants: [] });
        if (msg.kind === 'sync') {
          const ops = room.log.filter((o) => o.seq > msg.lastSeq! && o.from !== this.name);
          this.inbox.push({
            kind: 'catchup',
            epoch: 'E',
            seq: room.log.length,
            ops,
            resync: false,
          });
        }
        if (msg.kind !== 'op') continue;
        if (older === this) delete msg.op!.savedRev;
        const seq = room.log.length + 1;
        room.log.push({ from: this.name, op: msg.op!, seq });
        this.inbox.push({ kind: 'cursor', epoch: 'E', seq, ref: msg.ref });
        for (const p of people)
          if (p !== this && p.up)
            p.inbox.push({ kind: 'op', from: this.name, op: msg.op, seq, epoch: 'E' });
      }
    }
    async hear(most = Infinity) {
      for (const frame of this.inbox.splice(0, most))
        this.socket!.fire('message', { data: JSON.stringify(frame) });
      await flush();
    }
    leave() {
      this.room.close();
      this.watch.leave();
    }
  }

  async function together(more: object = {}) {
    const elements = [table(BLANK()), copy(box)];
    store.tab = copy({ id: T, name: 'Shared', elements, ...more }) as TestTab;
    store.rev = 1;
    itemId = `d${++items}`;
    room.log = [];
    const [a, b] = ['a', 'b'].map((name, i) => new Person(name, browsers[i]!)) as [Person, Person];
    people.push(a, b);
    for (const p of people) await p.join();
    await quiet();
    return { a, b };
  }
  // Everything on its way arrives, and nothing is saved.
  const quiet = async () => {
    for (let i = 0; i < 6; i++) {
      for (const p of people) p.say();
      for (const p of people) await p.hear();
      for (const p of people) await p.readAnswers();
    }
  };
  // Everyone saves what they have until nothing changes, and both screens and a reload show the same.
  const settle = async () => {
    for (let i = 0; i < 12; i++) {
      for (const p of people) await p.save();
      await quiet();
    }
    const [a, b] = people as [Person, Person];
    expect(b.tab.elements).toEqual(a.tab.elements);
    expect(store.tab.elements).toEqual(a.tab.elements);
  };
  const rows = (p: Person) => p.cells.map((r) => r[0]);

  describe('the live connection of one person down while saves go through', () => {
    it('keeps the newest words of both, on both screens and in the store', async () => {
      const { a, b } = await together();
      a.cut();
      a.type('r1', 1, 'away');
      await a.save();
      b.type('r2', 2, 'meanwhile');
      await b.save();
      await b.readAnswers();
      await b.save();
      b.type('r3', 2, 'newest');
      await b.save();
      await a.back();
      await quiet();
      for (const p of [a, b]) {
        expect(p.cells).toEqual([
          ['r1', 'away', ''],
          ['r2', '', 'meanwhile'],
          ['r3', '', 'newest'],
        ]);
      }
      // What was lost for good: the next edit of the same table, saved over the older copy.
      b.type('r1', 2, 'after');
      await settle();
      expect(a.cells).toEqual([
        ['r1', 'away', 'after'],
        ['r2', '', 'meanwhile'],
        ['r3', '', 'newest'],
      ]);
    });

    it('does not send a saved change again over newer words in the same cell', async () => {
      const { a, b } = await together();
      a.cut();
      a.type('r1', 1, 'older');
      await a.save();
      b.type('r2', 1, 'x');
      await b.save();
      await b.readAnswers();
      expect(b.cells[0]).toEqual(['r1', 'older', '']);
      b.type('r1', 1, 'newer');
      await b.save();
      await a.back();
      a.say();
      expect(room.log.filter((o) => o.from === 'a' && o.op.kind === 'el')).toEqual([]);
      await quiet();
      expect([a.cells[0], b.cells[0]]).toEqual([
        ['r1', 'newer', ''],
        ['r1', 'newer', ''],
      ]);
      await settle();
      expect(a.cells[0]).toEqual(['r1', 'newer', '']);
    });

    it('shows a row added meanwhile once, though the other has words in it that are not saved', async () => {
      const { a, b } = await together();
      a.cut();
      a.type('r1', 1, 'first');
      await a.save();
      a.addRow('new');
      await a.save();
      b.type('r2', 1, 'x');
      await b.save();
      await b.readAnswers();
      b.type('new', 2, 'unsaved');
      await a.back();
      await quiet();
      expect(rows(b)).toEqual(['r1', 'r2', 'r3', 'new']);
      await settle();
      expect(a.cells.at(-1)).toEqual(['new', '', 'unsaved']);
      expect(rows(a)).toEqual(['r1', 'r2', 'r3', 'new']);
    });

    // The other's ops reach the room as they go, or only once this editor is back, or come from an older editor.
    it.each(['before', 'after', 'older editor'])(
      'shows a row the other added once to the one who was away with words in it (%s)',
      async (when) => {
        const { a, b } = await together();
        if (when === 'older editor') older = b;
        const told = () => when !== 'after' && b.say();
        a.cut();
        b.type('r1', 2, 'first');
        await b.save();
        told();
        b.addRow('new');
        await b.save();
        told();
        a.type('r2', 1, 'away');
        await a.save();
        await a.readAnswers();
        await a.save();
        a.type('new', 1, 'unsaved');
        await a.back();
        a.say();
        await a.hear();
        // Before the tab is read again too: an older change is never put over the newer copy.
        expect(a.cells[1]).toEqual(['r2', 'away', '']);
        expect(a.cells.at(-1)).toEqual(['new', 'unsaved', '']);
        expect(rows(a)).toEqual(['r1', 'r2', 'r3', 'new']);
        await quiet();
        await settle();
        expect(b.cells.at(-1)).toEqual(['new', 'unsaved', '']);
        expect(rows(b)).toEqual(['r1', 'r2', 'r3', 'new']);
      },
    );

    it('still brings a change that was never saved', async () => {
      const { a, b } = await together();
      a.cut();
      a.type('r1', 1, 'saved');
      await a.save();
      a.type('r2', 1, 'not saved');
      await a.back();
      await quiet();
      expect(b.cells[1]).toEqual(['r2', '', '']);
      await a.save();
      await quiet();
      expect(b.cells.slice(0, 2)).toEqual([
        ['r1', 'saved', ''],
        ['r2', 'not saved', ''],
      ]);
      await settle();
    });

    it('tells of a save whose changes went into a connection that was already dead', async () => {
      const { a, b } = await together();
      a.type('r1', 1, 'unheard');
      await a.save();
      a.cut();
      await a.back();
      await quiet();
      expect(b.cells[0]).toEqual(['r1', 'unheard', '']);
      await settle();
    });

    it('brings a comment once, saved or not when the connection returns', async () => {
      for (const saved of [true, false]) {
        const { a, b } = await together();
        a.cut();
        a.type('r1', 1, 'word');
        await a.save();
        a.comment('c1');
        if (saved) await a.save();
        // The other has read it from the store by then.
        b.type('r2', 1, 'x');
        await b.save();
        await b.readAnswers();
        await a.back();
        a.say();
        expect(room.log.filter((o) => o.op.kind === 'el-delta')).toHaveLength(1);
        await quiet();
        await a.save();
        await quiet();
        expect([a.comments, b.comments]).toEqual([['c1'], ['c1']]);
        await settle();
        expect([a.comments, b.comments]).toEqual([['c1'], ['c1']]);
        for (const p of people.splice(0)) p.leave();
        opened.clear();
      }
    });
  });

  it('knows how each op this editor sends is held', () => {
    const kinds = browsers[0]!.MUTATION_OP_KINDS;
    expect(kinds.filter((kind) => heldAs(kind) === null)).toEqual([]);
  });

  it('counts a dot once, though the other read it from the store before the connection returned', async () => {
    if (!browsers[0]!.MUTATION_OP_KINDS.includes('vote')) return;
    const vote = { active: true, revealed: false, votesPerPerson: 3, votes: {}, round: 'R' };
    for (const saved of [true, false]) {
      const { a, b } = await together({ vote });
      a.cut();
      a.type('r1', 1, 'word');
      await a.save();
      a.dot();
      if (saved) await a.save();
      b.type('r2', 1, 'x');
      await b.save();
      await b.readAnswers();
      await a.back();
      await quiet();
      await a.save();
      await quiet();
      expect([a.dots, b.dots]).toEqual([['a'], ['a']]);
      await settle();
      expect([a.dots, b.dots]).toEqual([['a'], ['a']]);
      for (const p of people.splice(0)) p.leave();
      opened.clear();
    }
  });

  it('sends the tab list as it is stored once back, never as it was held', async () => {
    const { a, b } = await together();
    const kind = a.m.MUTATION_OP_KINDS.find((k) => heldAs(k) === 'list')!;
    const tab = { id: T, name: 'Shared' };
    const added = { id: 't2', name: 'Two' };
    a.cut();
    a.sendOp({ kind, name: 'Shared', tabs: [tab, added], added: ['t2'], removed: [] });
    await a.back();
    a.say();
    expect(room.log.filter((o) => o.op.kind === kind)).toEqual([]);
    await a.hear();
    // Renamed by the other meanwhile, as the read brings it.
    a.list = { name: 'Renamed', tabs: [tab, added] };
    await quiet();
    expect(b.heard.filter((op) => op.kind === kind)).toEqual([
      {
        kind,
        name: 'Renamed',
        added: ['t2'],
        removed: [],
        tabs: [
          { ...tab, orderIndex: 0 },
          { ...added, orderIndex: 1 },
        ],
      },
    ]);
  });

  it('keeps both, whatever order the save, the other edit, the reconnect and the catch-up land in', async () => {
    type Step = { name: string; after?: string; run: (a: Person, b: Person) => unknown };
    const steps: Step[] = [
      { name: 'stored', run: (a) => a.reach() },
      { name: 'answered', after: 'stored', run: (a) => a.answer() },
      { name: 'reconnect', run: (a) => a.back() },
      {
        name: 'catch-up',
        after: 'reconnect',
        run: async (a) => {
          a.say();
          await a.hear();
        },
      },
      { name: 'other saves', run: (_, b) => b.save() },
      {
        name: 'other hears',
        run: async (_, b) => {
          b.say();
          await b.hear();
          await b.readAnswers();
        },
      },
    ];
    const orders = (left: Step[], done: string[]): Step[][] =>
      left.length === 0
        ? [[]]
        : left
            .filter((s) => !s.after || done.includes(s.after))
            .flatMap((s) =>
              orders(
                left.filter((o) => o !== s),
                [...done, s.name],
              ).map((rest) => [s, ...rest]),
            );
    const all = orders(steps, []);
    expect(all).toHaveLength(180);
    for (const order of all) {
      const { a, b } = await together();
      a.cut();
      a.type('r1', 1, 'first');
      await a.save();
      a.type('r2', 1, 'away');
      a.addRow('new');
      await a.startSave();
      b.type('r3', 2, 'meanwhile');
      for (const step of order) await step.run(a, b);
      const named = order.map((s) => s.name).join(', ');
      await quiet();
      await settle();
      expect(a.cells, named).toEqual([
        ['r1', 'first', ''],
        ['r2', 'away', ''],
        ['r3', '', 'meanwhile'],
        ['new', '', ''],
      ]);
      for (const p of people.splice(0)) p.leave();
      opened.clear();
    }
  });

  it('never loses a word of either, whatever happens when', async () => {
    for (let seed = 1; seed <= 40; seed++) {
      const random = seededRandom(seed);
      const pick = (n: number) => Math.floor(random() * n);
      const { a, b } = await together();
      const wrote = new Map<string, string>();
      for (let step = 0; step < 40; step++) {
        const me = pick(2) ? a : b;
        const doing = pick(12);
        if (doing < 4) {
          // Each in a column of their own, so neither ever writes over the other.
          const [row, col] = [`r${pick(3) + 1}`, me === a ? 1 : 2];
          me.type(row, col, `${me.name}${step}`);
          wrote.set(`${row}:${col}`, `${me.name}${step}`);
        } else if (doing === 4) await me.startSave();
        else if (doing === 5) me.reach();
        else if (doing === 6) await me.answer();
        else if (doing === 7) me.say();
        else if (doing === 8) await me.hear(1 + pick(3));
        else if (doing === 9) await me.readAnswers();
        else if (a.up) a.cut();
        else await a.back();
      }
      await a.back();
      for (const p of people) await p.answer();
      await quiet();
      await settle();
      for (const [key, word] of wrote) {
        const [row, col] = key.split(':');
        const held = a.cells.filter((r) => r[0] === row).map((r) => r[Number(col)]);
        expect(held, `seed ${seed}, ${key}`).toEqual([word]);
      }
      for (const p of people.splice(0)) p.leave();
      opened.clear();
    }
  });
}
