// Guests convert a few side by side (liveworkspace/docs/specs/003-accounts/blueprints/own-space.md "The job"), over the
// index's own code and database: what was true of one at a time stays true of each.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GUESTS_AT_ONCE, GUESTS_PER_RUN, runOwnSpaceJob } from '../../src/own-spaces/job.ts';
import { callOwnSpace, type OwnSpaceCall } from '../../src/own-spaces/services.ts';
import { TOKENS_RUN_OUT_MS } from '../../src/teams/own-space.ts';
import { ADA, BEA, ownSpaceStack, type Stack } from './kit.ts';

let stack: Stack;
/** Who has a call out now, and the most there have been at once. */
let out: Set<string>;
let most: number;
/** Happens as a call arrives. */
let meanwhile: ((op: string, id: string) => void | Promise<void>) | null;

const guest = (n: number) => `guest_${String(n).padStart(8, '0')}-2222-4333-8444-555555555555`;
const tick = (ms = 0) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const call: OwnSpaceCall = async (service, op, who) => {
  // Nobody is ever worked on twice at once.
  expect(out.has(who.personId)).toBe(false);
  out.add(who.personId);
  most = Math.max(most, out.size);
  try {
    await tick();
    await meanwhile?.(op, who.personId);
    return await callOwnSpace(stack.accounts)(service, op, who);
  } finally {
    out.delete(who.personId);
  }
};
const run = (through: OwnSpaceCall = call) => runOwnSpaceJob(stack.accounts.AUTH_DB, through);

/** Guests with one file each, asked for in order. */
function guests(count: number): string[] {
  const ids = Array.from({ length: count }, (_, n) => guest(n));
  for (const id of ids) {
    stack.idx.sql
      .prepare(
        `INSERT INTO items (id, app, kind, owner_id, scope, title, summary, created_at, updated_at)
         VALUES (?, 'livediagram', 'canvas', ?, ?, 'One', '{}', 1, 1)`,
      )
      .run(`of_${id}`, id, `p:${id}`);
    stack.queue('convert', id);
  }
  return ids;
}
const teamOf = (id: string) =>
  stack.idx.sql.prepare('SELECT team_id FROM items WHERE id = ?').get(`of_${id}`)?.['team_id'];
const states = (ids: string[]) => ids.map((id) => stack.jobRow(id)['state']);
const isOn = () =>
  stack.sql.prepare(`SELECT is_on FROM own_space_switch WHERE name = 'job'`).get()?.['is_on'];

beforeEach(async () => {
  stack = await ownSpaceStack();
  out = new Set();
  most = 0;
  meanwhile = null;
  stack.jobOn();
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('guests side by side', () => {
  it('convert a few at a time, each with its own counts, and never more', async () => {
    const ids = guests(12);
    expect(await run()).toMatchObject({ done: 12, failed: 0, stopped: false });
    expect(most).toBe(GUESTS_AT_ONCE);
    for (const id of ids) {
      expect(teamOf(id)).toBe(`my_${id}`);
      const row = stack.jobRow(id);
      expect(row).toMatchObject({ state: 'done', tries: 0, error: null });
      expect(JSON.parse(String(row['before'])).index).toMatchObject({ live: 1, old: 1 });
      expect(JSON.parse(String(row['after'])).index).toMatchObject({ live: 1, old: 0 });
    }
  });

  it('puts back the one that doesn’t match, starts no more, and finishes those beside it', async () => {
    const ids = guests(12);
    const bad = ids[1]!;
    meanwhile = (op, id) => {
      // Its file goes missing once it is counted.
      if (id === bad && op === 'convert')
        stack.idx.sql.prepare('DELETE FROM items WHERE id = ?').run(`of_${bad}`);
    };
    expect(await run()).toMatchObject({ done: GUESTS_AT_ONCE - 1, failed: 1, stopped: true });
    expect(isOn()).toBe(0);
    expect(stack.jobRow(bad)).toMatchObject({ state: 'failed' });
    expect(stack.jobRow(bad)['error']).toContain('index.live 1 to 0');
    const beside = ids.slice(0, GUESTS_AT_ONCE).filter((id) => id !== bad);
    expect(new Set(states(beside))).toEqual(new Set(['done']));
    const rest = ids.slice(GUESTS_AT_ONCE);
    expect(new Set(states(rest))).toEqual(new Set(['waiting']));
    for (const id of rest) expect(teamOf(id)).toBeNull();
    expect(await run()).toMatchObject({ ran: false });
  });

  it('stop within those under way once the job is turned off', async () => {
    const ids = guests(12);
    meanwhile = () => {
      stack.sql.exec(`UPDATE own_space_switch SET is_on = 0 WHERE name = 'job'`);
    };
    expect(await run()).toMatchObject({ done: GUESTS_AT_ONCE, stopped: true });
    expect(new Set(states(ids.slice(0, GUESTS_AT_ONCE)))).toEqual(new Set(['done']));
    expect(new Set(states(ids.slice(GUESTS_AT_ONCE)))).toEqual(new Set(['waiting']));
  });

  it('go on from where a run died, compared with what was counted first', async () => {
    const ids = guests(7);
    // The Worker dies with five converted in the index and none of it written down.
    let asked = 0;
    const dead = new Promise<never>(() => {});
    const dying: OwnSpaceCall = async (service, op, who) => {
      const answer = await call(service, op, who);
      if (op !== 'convert') return answer;
      asked++;
      return dead;
    };
    void run(dying);
    while (asked < GUESTS_AT_ONCE) await tick();
    await tick();
    expect(new Set(states(ids.slice(0, GUESTS_AT_ONCE)))).toEqual(new Set(['converting']));
    // Its lease keeps everyone else out until it runs out.
    expect(await run()).toMatchObject({ ran: false });
    stack.later(11 * 60_000);
    expect(await run()).toMatchObject({ done: 7, failed: 0 });
    for (const id of ids) {
      expect(teamOf(id)).toBe(`my_${id}`);
      expect(JSON.parse(String(stack.jobRow(id)['before'])).index.old).toBe(1);
    }
  });

  it('keep their own tries: one that can’t be reached holds up nobody', async () => {
    const ids = guests(6);
    const lost = ids[2]!;
    const through: OwnSpaceCall = async (service, op, who) =>
      who.personId === lost ? null : call(service, op, who);
    await run(through);
    expect(stack.jobRow(lost)).toMatchObject({ tries: 5, error: 'Error: service_unavailable' });
    const others = ids.filter((id) => id !== lost);
    for (const id of others) expect(stack.jobRow(id)).toMatchObject({ state: 'done', tries: 0 });
  });

  it('leave accounts one at a time, and never beside a guest', async () => {
    stack.queue('convert', ADA);
    stack.queue('convert', BEA);
    await run();
    stack.later(TOKENS_RUN_OUT_MS + 1);
    const ids = guests(7);
    const beside: string[][] = [];
    meanwhile = () => void beside.push([...out]);
    expect(await run()).toMatchObject({ done: 9, failed: 0 });
    for (const together of beside)
      if (together.some((id) => id.startsWith('user_'))) expect(together).toHaveLength(1);
    expect(states([ADA, BEA, ...ids])).toEqual(Array(9).fill('done'));
  });

  it('stop at what one run may ask of the services, and the next goes on', async () => {
    const ids = guests(GUESTS_PER_RUN + 3);
    // Two runs to make the spaces: each makes 500.
    await run();
    let requests = 0;
    const db = stack.accounts.AUTH_DB;
    const counted = new Proxy(db, {
      get(target, key) {
        const value = Reflect.get(target, key) as unknown;
        if (typeof value !== 'function') return value;
        return (...args: unknown[]) => {
          if (key === 'prepare' || key === 'batch') requests++;
          return (value as (...a: unknown[]) => unknown).apply(target, args);
        };
      },
    });
    stack.sql.exec(
      `UPDATE own_space_job SET state = 'waiting', before = NULL WHERE state = 'done'`,
    );
    const calls: OwnSpaceCall = (...args) => (requests++, call(...args));
    const again = await runOwnSpaceJob(counted, calls);
    expect(again).toMatchObject({ done: GUESTS_PER_RUN, failed: 0, stopped: false });
    // `prepare` counts a batch's statements too, so this is more than it asks.
    expect(requests).toBeLessThan(10_000);
    await run();
    expect(new Set(states(ids))).toEqual(new Set(['done']));
  }, 60_000);
});
