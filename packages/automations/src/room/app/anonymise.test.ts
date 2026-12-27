import { describe, expect, it, vi } from 'vitest';
import { anonymiseJsonText } from '@liveworkspace/index-app';
import { CROSS_APP_NO_AUTHOR } from '../../cross-app';
import { collabEvents } from '../../item';
import { queueItemEvent } from '../item/intake';
import { ANA, BEN, queued, rowsOf, world, type World } from '../item/test-kit';
import { runItemAutomations } from '../item/wake';
import { COLLAB_SEEN_SCHEMA_STEP } from './collab-watch';
import { anonymiseRules, CLOSED_PERSON, ruleAnonymiseWrites } from './anonymise';

// liveworkspace/docs/specs/018-automations/automations.md "When an account closes".

type Bound = {
  sql: string;
  args: unknown[];
  bind(...args: unknown[]): Bound;
  all(): Promise<unknown>;
};

// The two D1 calls the writes use, over the world's own SQLite.
function d1(w: World): D1Database {
  const prepare = (sql: string): Bound => ({
    sql,
    args: [],
    bind: (...args) => ({ ...prepare(sql), args }),
    all: () => Promise.resolve(run(prepare(sql))),
  });
  const run = ({ sql, args }: Bound) => {
    const statement = w.db.prepare(sql);
    const named = Object.fromEntries(args.map((a, i) => [`?${i + 1}`, a])) as Record<
      string,
      string
    >;
    if (sql.startsWith('SELECT')) return { results: statement.all(named), meta: { changes: 0 } };
    return { results: [], meta: { changes: Number(statement.run(named).changes) } };
  };
  return {
    prepare,
    batch: (list: Bound[]) => Promise.resolve(list.map(run)),
  } as unknown as D1Database;
}

const ctxOf = (...ids: string[]) => ({
  ids,
  persons: [],
  idList: JSON.stringify(ids),
  needles: JSON.stringify(ids),
  now: 0,
  rewrite: (text: string) => {
    const out = anonymiseJsonText(text, ids);
    return out.changed ? out.value : null;
  },
});

async function close(w: World, ...ids: string[]): Promise<number> {
  const db = d1(w);
  const results = await db.batch(await ruleAnonymiseWrites(db, ctxOf(...ids)));
  return results.reduce((sum, r) => sum + r.meta.changes, 0);
}

const bodies = (w: World, sql: string) =>
  rowsOf(w.sql, sql).map((r) => JSON.parse(String(r['body'])) as Record<string, unknown>);

function put(w: World, table: string, columns: Record<string, string | number>) {
  const names = Object.keys(columns);
  w.db
    .prepare(
      `INSERT INTO ${table} (${names.join(', ')}) VALUES (${names.map(() => '?').join(', ')})`,
    )
    .run(...Object.values(columns));
}

describe('ruleAnonymiseWrites', () => {
  it('takes them off every stamp and every person a rule names, and leaves everyone else', async () => {
    const w = world();
    const body = (by: object, other: object) =>
      JSON.stringify({
        conditions: [{ kind: 'who', who: [{ person: ANA.id }, { person: BEN.id }] }],
        steps: [{ kind: 'email', to: { person: ANA.id } }],
        made: { by, at: 1 },
        edited: { by: other, at: 2, ai: true },
        replaced: { by, at: 1 },
      });
    put(w, 'automation_rules', { id: 'a', body: body(ANA, BEN), enabled: 1, position: 0 });
    put(w, 'automation_rules', { id: 'b', body: body(BEN, ANA), enabled: 1, position: 1 });
    put(w, 'automation_rules', { id: 'c', body: `{odd ${ANA.id}`, enabled: 0, position: 2 });
    expect(await close(w, ANA.id)).toBe(2);
    const [a, b] = bodies(w, "SELECT body FROM automation_rules WHERE id != 'c' ORDER BY id");
    expect(a).toEqual({
      conditions: [{ kind: 'who', who: [{ person: 'deleted' }, { person: BEN.id }] }],
      steps: [{ kind: 'email', to: { person: 'deleted' } }],
      made: { by: CLOSED_PERSON, at: 1 },
      edited: { by: BEN, at: 2, ai: true },
      replaced: { by: CLOSED_PERSON, at: 1 },
    });
    expect(b).toMatchObject({
      made: { by: BEN },
      edited: { by: CLOSED_PERSON, at: 2, ai: true },
      replaced: { by: BEN },
    });
    expect(await close(w, ANA.id)).toBe(0);
  });

  it('leaves a person whose id only begins as theirs does', async () => {
    const w = world();
    const other = { ...BEN, id: `${ANA.id}_2` };
    const event = JSON.stringify({ id: 'm', kind: 'manual', at: 5, by: other });
    put(w, 'automation_queue', { event, at: 5 });
    put(w, 'automation_runs', { id: '1', rule_id: 'a', at: 1, result: 'done', body: event });
    expect(await close(w, ANA.id)).toBe(0);
    expect(queued(w.sql)).toMatchObject([{ by: other }]);
  });

  it('takes them off triggers still queued or held, as who did it and as who was given an action', async () => {
    const w = world();
    const action = { elementId: 'e', actionId: 'x', name: 'Sign', status: 'open' };
    const [given] = collabEvents(
      { threads: [], actions: [{ ...action, assigneeId: null }] },
      { threads: [], actions: [{ ...action, assigneeId: ANA.id, assigneeName: ANA.name }] },
      { tab: 't1', at: 5, by: BEN },
    );
    const did = { id: 'm', kind: 'manual', at: 5, by: ANA };
    put(w, 'automation_queue', { event: JSON.stringify(did), at: 5 });
    put(w, 'automation_queue', { event: JSON.stringify(given), at: 5 });
    const held = { ...given, id: 'w:1', kind: 'resume' };
    put(w, 'automation_waiting', { id: '1', rule_id: 'a', at: 9, event: JSON.stringify(held) });
    expect(await close(w, ANA.id)).toBe(3);
    expect(queued(w.sql)).toMatchObject([
      { by: CLOSED_PERSON },
      { by: BEN, data: { action: 'Sign', assignee: 'Deleted account', assigneeId: 'deleted' } },
    ]);
    const waiting = String(rowsOf(w.sql, 'SELECT event FROM automation_waiting')[0]!['event']);
    expect(waiting).toContain('Deleted account');
    expect(waiting).not.toContain(ANA.name);
    expect(waiting).not.toContain(ANA.id);
  });

  it('takes them off the Audit Trail: the line they made, and what a run says is gone', async () => {
    const w = world();
    const run = (id: string, body: object) =>
      put(w, 'automation_runs', {
        id,
        rule_id: 'a',
        at: 1,
        result: 'done',
        body: JSON.stringify(body),
      });
    run('1', {
      steps: [
        { kind: 'trigger', text: `${ANA.name} ran it`, by: ANA },
        { kind: 'action', ok: true, text: `Emailed ${ANA.name}` },
      ],
    });
    run('2', { gone: { kind: 'person', id: ANA.id }, steps: [] });
    expect(await close(w, ANA.id)).toBe(2);
    expect(bodies(w, 'SELECT body FROM automation_runs ORDER BY id')).toEqual([
      {
        steps: [
          { kind: 'trigger', text: 'Deleted account ran it', by: CLOSED_PERSON },
          { kind: 'action', ok: true, text: 'Emailed Deleted account' },
        ],
      },
      { gone: { kind: 'person', id: 'deleted' }, steps: [] },
    ]);
  });

  it('keeps what the comment triggers last saw in step with the tab, so closing gives no action to anyone', async () => {
    const w = world();
    w.db.exec(COLLAB_SEEN_SCHEMA_STEP);
    const seen = JSON.stringify({ t: [], a: [['e', 'x', 'open', ANA.id]] });
    put(w, 'automation_collab_seen', { tab_id: 't1', summary: seen });
    expect(await close(w, ANA.id)).toBe(1);
    expect(rowsOf(w.sql, 'SELECT summary FROM automation_collab_seen')[0]!['summary']).toBe(
      JSON.stringify({ t: [], a: [['e', 'x', 'open', 'deleted']] }),
    );
  });
});

describe('a rule a closed account last saved', () => {
  it('pauses at a step in another app for someone to take it over, and asks for nothing as them', async () => {
    const push = vi.fn(() => Promise.resolve({ ok: true as const, text: 'Notified 1 person' }));
    const w = world({ crossApp: { app: 'livedocuments', client: { push } } });
    const rule = w.rule({
      trigger: { kind: 'joined' },
      steps: [{ kind: 'inbox_notice', to: [{ person: BEN.id }], text: 'Done' }],
    });
    const joined = async (id: string) => {
      queueItemEvent(w.sql, w.engine, {
        id,
        kind: 'joined',
        at: Date.now(),
        by: BEN,
        role: 'editor',
      });
      await runItemAutomations(w.engine, Date.now());
    };
    await joined('1');
    expect(push).toHaveBeenCalledOnce();
    await close(w, rule.edited.by.id);
    await joined('2');
    expect(push).toHaveBeenCalledOnce();
    expect(w.engine.store.get(rule.id)!.paused!.reason).toBe(CROSS_APP_NO_AUTHOR);
  });
});

describe('anonymiseRules', () => {
  it('writes nothing for an item that never had rules', async () => {
    const w = world();
    for (const table of ['rules', 'queue', 'waiting', 'runs'])
      w.db.exec(`DROP TABLE automation_${table}`);
    expect(await ruleAnonymiseWrites(d1(w), ctxOf(ANA.id))).toEqual([]);
  });

  it('hands the room the rules’ writes and the app’s own, in a batch no rule hears as an edit', async () => {
    const w = world();
    w.addTab('t1');
    w.rule({ trigger: { kind: 'edited', minutes: 5 } });
    const settles = () => rowsOf(w.sql, 'SELECT due_at FROM automation_settles').length;
    const db = d1(w);
    const own = db.prepare('DELETE FROM automation_hooks');
    const { quietly, writes } = anonymiseRules({ AUTOMATIONS: w.engine }, db, () => [own]);
    expect(await writes(ctxOf('nobody'))).toEqual([own]);
    expect(await anonymiseRules({}, db).writes(ctxOf('nobody'))).toEqual([]);
    const before = settles();
    await quietly(() => Promise.resolve(w.editTab('t1')));
    expect(settles()).toBe(before);
    w.editTab('t1');
    expect(settles()).toBe(before + 1);
  });
});
