// Who made each file in a shared My Work (liveworkspace/docs/specs/003-accounts/blueprints/own-space.md "Whose each file
// is"), kept for as long as the file is, and worked out once for the files from before. Ada's My Work is shared with Bea;
// Cy is in a team with both. Files are made and moved through the Worker's own routes.
import { readdirSync, readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FREQUENT_CRON, purgePerson } from './account-purge';
import { budgetOf } from './budget';
import { returnTeamsWork } from './deleted-teams';
import { sweepEvents } from './events';
import worker from './index';
import { backfillMakers, MADE_BY_BACK, MADE_BY_LEFT, MAKER, settleMakers, UNKNOWN } from './makers';
import { convertOwnSpace, HANDED_OVER, putBackOwnSpace } from './own-spaces';
import { moveTheirs } from './space-end';
import { BASE, body, call, h, makeItem, person, settle, useHarness } from './test-support';

useHarness();

const ADA = 'user_ada';
const BEA = 'user_bea';
const CY = 'user_cy';
const SPACE = `my_${ADA}`;
const TEAM = 'team_design';
const OTHER = 'team_other';
const DAY = 24 * 60 * 60 * 1000;
const plenty = () => budgetOf({ ms: 60_000, calls: 1_000 });
type Who = { id: string; auth: string | null };
let ada: Who;
let bea: Who;
let cy: Who;

beforeEach(async () => {
  const teams: Record<string, string[]> = {
    [ADA]: [SPACE, TEAM, OTHER],
    [BEA]: [SPACE, TEAM],
    [CY]: [TEAM],
  };
  h.appAnswer = (c) =>
    c.url.endsWith('/api/account/index/teams')
      ? Response.json({
          teams: teams[(c.body as { userId: string }).userId]!.map((id) => ({
            id,
            name: id,
            role: 'member',
          })),
        })
      : new Response(null, { status: 200 });
  ada = await person(ADA, { teams: [{ id: TEAM }, { id: OTHER }] });
  bea = await person(BEA, { teams: [{ id: SPACE }, { id: TEAM }] });
  cy = await person(CY, { teams: [{ id: TEAM }] });
});

const run = (text: string, ...args: (string | number | null)[]) =>
  h.db.sql.prepare(text).run(...args);
const all = <T = Record<string, unknown>>(text: string, ...args: (string | number)[]) =>
  h.db.sql.prepare(text).all(...args) as T[];
const row = (id: string) => all('SELECT owner_id, team_id, made_by FROM items WHERE id = ?', id)[0];
const makerOf = (id: string) => row(id)?.['made_by'];
const makes = async (who: Who, teamId: string | null = who === ada ? null : SPACE) =>
  (await makeItem(who.auth!, { teamId })).id;
const ok = async (path: string, who: Who, method: string, sent?: unknown) => {
  const res = await call(path, { auth: who.auth, method, ...(sent ? { body: sent } : {}) });
  expect(res.status, await res.clone().text()).toBeLessThan(300);
  return body<Record<string, any>>(res);
};
const moves = (who: Who, id: string, to: Record<string, unknown>) =>
  ok(`/items/${id}`, who, 'PATCH', to);
/** As if the file had been made before makers were kept. */
const fromBefore = (...ids: string[]) =>
  ids.forEach((id) => run('UPDATE items SET made_by = NULL WHERE id = ?', id));
const shared = (daysAgo: number, space = SPACE) =>
  run(
    'INSERT INTO maker_backfill (space_id, shared_at) VALUES (?, ?)',
    space,
    Date.now() - daysAgo * DAY,
  );
/** Everything the event log holds is `days` older, and the daily run has been. */
const daysPass = async (days: number) => {
  run('UPDATE events SET occurred_at = occurred_at - ?', days * DAY);
  await sweepEvents(h.db.env);
};

describe('a file made in a shared My Work', () => {
  it('keeps who made it 31 days on, when the event log has forgotten, and goes home to them', async () => {
    const beas = await makes(bea);
    const hers = await makes(ada);
    expect([makerOf(beas), makerOf(hers)]).toEqual([BEA, null]);
    await daysPass(31);
    expect(all('SELECT * FROM events')).toEqual([]);
    await convertOwnSpace(h.db.env, ADA, SPACE);
    expect(row(beas)).toEqual({ owner_id: BEA, team_id: SPACE, made_by: null });
    expect(row(hers)).toEqual({ owner_id: ADA, team_id: SPACE, made_by: null });
    // Put back, it is held as Ada's again and still known as Bea's.
    expect(await putBackOwnSpace(h.db.env, ADA)).toEqual({ left: 0 });
    expect(row(beas)).toEqual({ owner_id: ADA, team_id: null, made_by: BEA });
  });

  it('keeps who copied it, and says nothing of it to anyone', async () => {
    const hers = await makes(ada);
    const copy = (await ok(`/items/${hers}/copy`, bea, 'POST', {}))['item'] as { id: string };
    expect(makerOf(copy.id)).toBe(BEA);
    for (const who of [ada, bea]) {
      const read = JSON.stringify([
        await ok(`/items/${copy.id}`, who, 'GET'),
        await ok(who === ada ? '/items' : `/items?team=${SPACE}`, who, 'GET'),
      ]);
      expect(read).toContain(copy.id);
      expect(read).not.toMatch(/made_?by/i);
    }
  });

  it('names nobody in a team or a space of their own, where its owner says it', async () => {
    for (const id of [await makes(cy, TEAM), await makes(cy, null)])
      expect(row(id)).toMatchObject({ owner_id: CY, made_by: null });
  });
});

describe('moving one', () => {
  it('into a shared My Work keeps whose it was, or who brought it from their own', async () => {
    const cys = await makes(cy, TEAM);
    const home = await makes(bea, null);
    const adas = await makes(ada, TEAM);
    for (const id of [cys, home, adas]) await moves(bea, id, { teamId: SPACE });
    expect([cys, home, adas].map(makerOf)).toEqual([CY, BEA, null]);
    // One whose maker has no account any more is nobody's to go home to.
    const closed = await makes(bea, TEAM);
    run(`UPDATE items SET owner_id = 'deleted' WHERE id = ?`, closed);
    await moves(bea, closed, { teamId: SPACE });
    expect(row(closed)).toMatchObject({ owner_id: ADA, made_by: null });
  });

  it('by its owner into their own space makes somebody else’s theirs, and filing or renaming changes nothing', async () => {
    const beas = await makes(bea);
    const { folder } = await ok('/folders', ada, 'POST', { name: 'Plans' });
    await moves(ada, beas, { folderId: folder.id });
    await moves(ada, beas, { title: 'Renamed' });
    expect(makerOf(beas)).toBe(BEA);
    const cys = await makes(cy, TEAM);
    await moves(ada, cys, { teamId: null });
    expect(row(cys)).toEqual({ owner_id: ADA, team_id: null, made_by: null });
  });

  it('leaves a file nobody knows the maker of marked so, until somebody else brings it', async () => {
    const old = await makes(ada);
    run(`UPDATE items SET made_by = 'unknown' WHERE id = ?`, old);
    await moves(ada, old, { teamId: TEAM });
    expect(row(old)).toEqual({ owner_id: ADA, team_id: TEAM, made_by: 'unknown' });
    await moves(ada, old, { teamId: null });
    expect(makerOf(old)).toBe('unknown');
    await convertOwnSpace(h.db.env, ADA, SPACE);
    expect(row(old)).toEqual({ owner_id: ADA, team_id: SPACE, made_by: 'unknown' });
    await putBackOwnSpace(h.db.env, ADA);
    expect(row(old)).toEqual({ owner_id: ADA, team_id: null, made_by: 'unknown' });
    await moves(bea, old, { teamId: null });
    await moves(bea, old, { teamId: SPACE });
    expect(row(old)).toMatchObject({ owner_id: ADA, made_by: BEA });
  });

  it('with its folder follows the same rules, and an Undo puts back who made it', async () => {
    const { folder } = await ok('/folders', ada, 'POST', { name: 'Plans' });
    const beas = (await makeItem(bea.auth!, { teamId: SPACE, folderId: folder.id })).id;
    const old = (await makeItem(ada.auth!, { folderId: folder.id })).id;
    run(`UPDATE items SET made_by = 'unknown' WHERE id = ?`, old);
    const { moved } = await ok(`/folders/${folder.id}`, ada, 'PATCH', { teamId: TEAM });
    expect(row(beas)).toMatchObject({ owner_id: ADA, team_id: TEAM });
    await ok(`/folders/${folder.id}`, ada, 'PATCH', { teamId: null, undo: moved.id });
    expect([beas, old].map(row)).toEqual([
      { owner_id: ADA, team_id: null, made_by: BEA },
      { owner_id: ADA, team_id: null, made_by: 'unknown' },
    ]);
    // Brought by somebody else from a team: whoever's each was there.
    await ok(`/folders/${folder.id}`, ada, 'PATCH', { teamId: TEAM });
    run('UPDATE items SET owner_id = ? WHERE id = ?', CY, beas);
    await ok(`/folders/${folder.id}`, bea, 'PATCH', { teamId: SPACE });
    expect(row(beas)).toMatchObject({ owner_id: ADA, made_by: CY });
  });
});

const settled = async () => backfillMakers(h.db.env, plenty());

// Converts Ada's My Work and deletes it with her files for good, as the dialog and accounts do.
const forGood = async () => {
  await convertOwnSpace(h.db.env, ADA, SPACE);
  const own = await person(ADA, { teams: [{ id: SPACE, own: true }, { id: TEAM }] });
  const { mine, unknown } = await ok(`/spaces/${SPACE}/ending`, own, 'GET');
  const res = await worker.fetch(
    new Request(`${BASE}/internal/space-end`, {
      method: 'POST',
      headers: { authorization: 'Bearer merge-key', 'content-type': 'application/json' },
      body: JSON.stringify({ spaceId: SPACE, personId: ADA, count: mine, unknown }),
    }),
    h.db.env,
    { waitUntil: () => {}, passThroughOnException: () => {} } as unknown as ExecutionContext,
  );
  const { ticket } = (await res.json()) as { ticket: string };
  accountsDeleted(SPACE, [ADA, BEA, CY], { personId: ADA, choice: 'delete', ticket, to: null });
  h.spaces = (door) => door === 'own-spaces' && { people: [{ personId: ADA, spaceId: 'fresh' }] };
  expect(await returnTeamsWork(h.db.env, [SPACE], plenty())).toMatchObject({ done: true });
};
/** Accounts, once `id` is deleted; `open` are the accounts still there. */
const accountsDeleted = (id: string, open: string[], end?: Record<string, unknown>) => {
  h.appAnswer = (c) => {
    const { ids } = (c.body ?? {}) as { ids?: string[] };
    if (c.url.endsWith('/teams-deleted'))
      return Response.json({
        deleted: ids!.filter((i) => i === id).map(() => ({ id, admin: CY, ...(end && { end }) })),
      });
    if (c.url.endsWith('/people'))
      return Response.json({
        people: ids!.filter((i) => open.includes(i)).map((i) => ({ id: i })),
      });
    return new Response(null, { status: 200 });
  };
};
const wentHome = (id: string) =>
  expect(row(id)).toEqual({ owner_id: BEA, team_id: null, made_by: null });

describe('a file its owner took out of their My Work and brings back', () => {
  // Bea's and Ada's, in Ada's My Work.
  const both = async () => [await makes(bea), await makes(ada)] as const;
  const ends = async (beas: string, hers: string) => {
    expect(makerOf(beas)).toBe(BEA);
    await forGood();
    wentHome(beas);
    expect(row(hers)).toBeUndefined();
  };

  it('keeps its maker, undone or moved back by hand', async () => {
    const [beas, hers] = await both();
    // The toast's Undo names the folder too; by hand names the space.
    for (const back of [{ teamId: null, folderId: null }, { teamId: null }]) {
      await moves(ada, beas, { teamId: TEAM });
      await moves(ada, beas, back);
    }
    await ends(beas, hers);
  });

  it('keeps its maker by way of two teams', async () => {
    const [beas, hers] = await both();
    await moves(ada, beas, { teamId: TEAM });
    await moves(ada, beas, { teamId: OTHER });
    await moves(ada, beas, { teamId: null });
    await ends(beas, hers);
  });

  it('keeps its maker with its folder, moved back by hand', async () => {
    const [beas, hers] = await both();
    const { folder } = await ok('/folders', ada, 'POST', { name: 'Plans' });
    for (const id of [beas, hers]) await moves(ada, id, { folderId: folder.id });
    await ok(`/folders/${folder.id}`, ada, 'PATCH', { teamId: TEAM });
    await ok(`/folders/${folder.id}`, ada, 'PATCH', { teamId: null });
    await ends(beas, hers);
  });

  it('is theirs once somebody else took it for their own in between', async () => {
    const [beas, hers] = await both();
    const taken = await makes(bea);
    await moves(ada, taken, { teamId: TEAM });
    await moves(cy, taken, { teamId: null });
    expect(row(taken)).toMatchObject({ owner_id: CY, made_by: null });
    await moves(cy, taken, { teamId: TEAM });
    await moves(ada, taken, { teamId: null });
    expect(row(taken)).toEqual({ owner_id: ADA, team_id: null, made_by: null });
    await ends(beas, hers);
    expect(row(taken)).toBeUndefined();
  });

  const teamGoes = async () => {
    accountsDeleted(TEAM, [ADA, BEA, CY]);
    expect(await returnTeamsWork(h.db.env, [TEAM], plenty())).toMatchObject({ done: true });
  };

  it('keeps its maker when the team it was in is deleted and it comes back to them', async () => {
    const [beas, hers] = await both();
    await moves(ada, beas, { teamId: TEAM });
    await teamGoes();
    await ends(beas, hers);
  });

  it('goes straight home from a deleted team when its owner is converted', async () => {
    const [beas] = await both();
    await moves(ada, beas, { teamId: TEAM });
    await convertOwnSpace(h.db.env, ADA, SPACE);
    await teamGoes();
    expect(row(beas)).toMatchObject({ owner_id: BEA });
  });

  it('loses the old name when a deleted team sends it to somebody else', async () => {
    const [beas] = await both();
    await moves(ada, beas, { teamId: TEAM });
    accountsDeleted(TEAM, [BEA, CY]);
    await returnTeamsWork(h.db.env, [TEAM], plenty());
    expect(row(beas)).toMatchObject({ owner_id: CY, made_by: null });
  });

  it('keeps its maker when a space’s end moves it back', async () => {
    const [beas, hers] = await both();
    await moves(ada, beas, { teamId: TEAM });
    const end = { personId: ADA, choice: 'move' as const, to: SPACE, ticket: null };
    await moveTheirs(h.db.env, plenty(), TEAM, end, [ADA]);
    await ends(beas, hers);
  });

  it('keeps its maker when it left before the cron settled it and came back after', async () => {
    const [beas, hers] = await both();
    fromBefore(beas);
    shared(200);
    await moves(ada, beas, { teamId: TEAM });
    expect(makerOf(beas)).toBe(BEA);
    await daysPass(31);
    await settled();
    await moves(ada, beas, { teamId: null });
    await ends(beas, hers);
  });

  it('keeps its maker on old events alone, out and back before makers were kept', async () => {
    const [beas, hers] = await both();
    await moves(ada, beas, { teamId: TEAM });
    await moves(ada, beas, { teamId: OTHER });
    await moves(ada, beas, { teamId: null });
    fromBefore(beas);
    shared(200);
    await settled();
    await ends(beas, hers);
  });

  it('is not known, never its owner’s, where only the moves out and back are left', async () => {
    const [beas] = await both();
    await moves(ada, beas, { teamId: TEAM });
    await moves(ada, beas, { teamId: null });
    fromBefore(beas);
    run(`DELETE FROM events WHERE item_id = ? AND type = 'created'`, beas);
    shared(200);
    await settled();
    expect(makerOf(beas)).toBe('unknown');
  });
});

describe('a file taken out of a My Work before it is converted, and brought back after', () => {
  let own: Who;
  const converts = async () => {
    await convertOwnSpace(h.db.env, ADA, SPACE);
    own = await person(ADA, { teams: [{ id: SPACE, own: true }, { id: TEAM }] });
  };
  const theirs = (id: string, whose: string) =>
    expect(row(id)).toEqual({ owner_id: whose, team_id: SPACE, made_by: null });

  it('is whoever made it’s there, undone or moved back by hand', async () => {
    const [undone, byHand, hers] = [await makes(bea), await makes(bea), await makes(ada)];
    for (const id of [undone, byHand, hers]) await moves(ada, id, { teamId: TEAM });
    await converts();
    expect(row(undone)).toEqual({ owner_id: ADA, team_id: TEAM, made_by: BEA });
    await moves(own, undone, { teamId: null, folderId: null });
    await moves(own, byHand, { teamId: SPACE });
    await moves(own, hers, { teamId: null });
    theirs(undone, BEA);
    theirs(byHand, BEA);
    theirs(hers, ADA);
  });

  it('is so with its folder, and as the space it was in ends', async () => {
    const [inFolder, left] = [await makes(bea), await makes(bea)];
    const { folder } = await ok('/folders', ada, 'POST', { name: 'Plans' });
    await moves(ada, inFolder, { folderId: folder.id });
    await ok(`/folders/${folder.id}`, ada, 'PATCH', { teamId: TEAM });
    await moves(ada, left, { teamId: TEAM });
    await converts();
    await ok(`/folders/${folder.id}`, own, 'PATCH', { teamId: null });
    theirs(inFolder, BEA);
    const end = { personId: ADA, choice: 'move' as const, to: SPACE, ticket: null };
    await moveTheirs(h.db.env, plenty(), TEAM, end, [ADA]);
    theirs(left, BEA);
  });

  it('is the owner’s when they take it from somebody else, and keeps the mark when nobody knows', async () => {
    const [taken, unknown] = [await makes(bea), await makes(ada)];
    run(`UPDATE items SET made_by = 'unknown' WHERE id = ?`, unknown);
    await moves(ada, taken, { teamId: TEAM });
    await moves(ada, unknown, { teamId: TEAM });
    // Cy's now, with Bea's name left on it by the way it came.
    run('UPDATE items SET owner_id = ? WHERE id = ?', CY, taken);
    await converts();
    await moves(own, taken, { teamId: null });
    await moves(own, unknown, { teamId: null });
    theirs(taken, ADA);
    expect(row(unknown)).toEqual({ owner_id: ADA, team_id: SPACE, made_by: 'unknown' });
  });

  it('is so when it was taken out before makers were kept', async () => {
    const [beas, cys] = [await makes(bea), await makes(cy, TEAM)];
    await moves(ada, beas, { teamId: TEAM });
    fromBefore(beas);
    shared(200);
    await settled();
    expect(row(beas)).toEqual({ owner_id: ADA, team_id: TEAM, made_by: BEA });
    expect(row(cys)).toEqual({ owner_id: CY, team_id: TEAM, made_by: null });
    await converts();
    await moves(own, beas, { teamId: null });
    theirs(beas, BEA);
  });
});

describe('the files from before', () => {
  it('are filled in from their events, and marked where none is left, once', async () => {
    shared(200);
    const gone = await makes(bea);
    await daysPass(31);
    const beas = await makes(bea);
    const hers = await makes(ada);
    const taken = await makes(bea, TEAM);
    await moves(ada, taken, { teamId: null });
    const alone = await makes(ada);
    run(`UPDATE items SET scope = 'a:${ADA}', archived_at = 1 WHERE id = ?`, alone);
    run('DELETE FROM events WHERE item_id = ?', alone);
    const team = await makes(ada, TEAM);
    run('DELETE FROM events WHERE item_id = ?', team);
    const ids = [gone, beas, hers, taken, alone, team];
    fromBefore(...ids);
    expect(await settled()).toEqual({ spaces: 1, left: false });
    const after = ids.map(makerOf);
    expect(after).toEqual(['unknown', BEA, null, null, 'unknown', null]);
    // Run again, with nothing waiting and with the space to do over: the same.
    expect(await settled()).toEqual({ spaces: 0, left: false });
    run('UPDATE maker_backfill SET done_at = NULL');
    expect(await settled()).toEqual({ spaces: 1, left: false });
    expect(ids.map(makerOf)).toEqual(after);
    // Made since: nobody asks the event log of it again.
    const since = await makes(ada);
    await daysPass(31);
    await settled();
    expect(makerOf(since)).toBeNull();
  });

  it('are the owner’s where nothing speaks of them and nobody was there before the event log begins', async () => {
    shared(10);
    const hers = await makes(ada);
    const beas = await makes(bea);
    run('DELETE FROM events WHERE item_id = ?', hers);
    fromBefore(hers, beas);
    await settled();
    expect([hers, beas].map(makerOf)).toEqual([null, BEA]);
    // A My Work nobody else was ever in is never looked at.
    const cys = await makes(cy, null);
    run('DELETE FROM events');
    await settled();
    expect(makerOf(cys)).toBeNull();
  });

  it('are read from their events by anything that comes first, and settled by a conversion', async () => {
    shared(200);
    const old = await makes(bea);
    const beas = await makes(bea);
    fromBefore(old, beas);
    run('DELETE FROM events WHERE item_id = ?', old);
    const says = () =>
      all(`SELECT ${MAKER('items')} AS maker, ${UNKNOWN('items')} AS unknown FROM items
        WHERE id IN ('${old}', '${beas}') ORDER BY id = '${beas}'`);
    expect(says()).toEqual([
      { maker: null, unknown: 1 },
      { maker: BEA, unknown: 0 },
    ]);
    // Moved out before the cron has been: the mark goes with it.
    await moves(ada, old, { teamId: TEAM });
    expect(makerOf(old)).toBe('unknown');
    await convertOwnSpace(h.db.env, ADA, SPACE);
    expect(row(beas)).toMatchObject({ owner_id: BEA });
    expect(all('SELECT space_id FROM maker_backfill WHERE done_at IS NULL')).toEqual([
      { space_id: '' },
    ]);
  });

  it('are marked too in a space converted before makers were kept, and nothing newer is', async () => {
    const old = await makes(ada);
    const beas = await makes(bea);
    await convertOwnSpace(h.db.env, ADA, SPACE);
    // What that conversion left: both held as Ada's.
    run('UPDATE items SET owner_id = ?', ADA);
    run('UPDATE own_space_undo SET made_by = NULL');
    run('DELETE FROM events WHERE item_id = ?', old);
    const own = await person(ADA, { teams: [{ id: SPACE, own: true }] });
    const newer = (await makeItem(own.auth!, {})).id;
    run('DELETE FROM events WHERE item_id = ?', newer);
    shared(200);
    await settled();
    expect([old, beas, newer].map(row)).toEqual([
      { owner_id: ADA, team_id: SPACE, made_by: 'unknown' },
      { owner_id: BEA, team_id: SPACE, made_by: null },
      { owner_id: ADA, team_id: SPACE, made_by: null },
    ]);
  });

  it('wait for the next run when this one is spent, and the cron carries them on', async () => {
    for (const id of ['my_user_a', 'my_user_b', 'my_user_c']) shared(200, id);
    expect(await backfillMakers(h.db.env, budgetOf({ ms: 60_000, calls: 2 }))).toEqual({
      spaces: 2,
      left: true,
    });
    const said = vi.spyOn(console, 'info').mockImplementation(() => {});
    await worker.scheduled({ cron: FREQUENT_CRON } as ScheduledController, h.db.env);
    expect(said).toHaveBeenCalledWith('[index] makers settled', { spaces: 1, left: false });
    said.mockClear();
    await worker.scheduled({ cron: FREQUENT_CRON } as ScheduledController, h.db.env);
    expect(said.mock.calls.flat()).not.toContain('[index] makers settled');
    said.mockRestore();
  });

  it('are found in a space shared as the code went out, which the first run looks for once', async () => {
    const audit = (team: string, type: string) =>
      run(
        `INSERT INTO team_audit_events (team_id, id, type, app, title, occurred_at) VALUES (?, ?, ?, 'liveworkspace', 'T', 1)`,
        team,
        `${team}:${type}`,
        type,
      );
    // As the migration leaves it.
    run('DELETE FROM maker_backfill');
    shared(0, '');
    audit(SPACE, 'my_work_shared');
    audit('my_user_zed', 'drive_connected');
    audit(TEAM, 'team_joined');
    expect(await settled()).toEqual({ spaces: 1, left: false });
    audit('my_user_late', 'my_work_shared');
    expect(await settled()).toEqual({ spaces: 0, left: false });
    expect(all('SELECT space_id FROM maker_backfill ORDER BY space_id')).toEqual([
      { space_id: '' },
      { space_id: SPACE },
    ]);
  });
});

describe('an account that closes', () => {
  it('is no longer named on what it made, which is its owner’s from then on', async () => {
    const beas = await makes(bea);
    expect(await purgePerson(h.db.env, BEA, [], plenty())).toMatchObject({ done: true });
    expect(row(beas)).toEqual({ owner_id: ADA, team_id: null, made_by: null });
    expect(JSON.stringify(all('SELECT * FROM items'))).not.toContain(BEA);
  });

  it('takes nothing others made in its My Work with it', async () => {
    shared(200);
    const beas = await makes(bea);
    const archived = await makes(bea);
    await ok(`/items/${archived}/archive`, bea, 'POST');
    const before = await makes(bea);
    fromBefore(before);
    const hers = await makes(ada);
    const old = await makes(ada);
    run(`UPDATE items SET made_by = 'unknown' WHERE id = ?`, old);
    await settle();
    expect(await purgePerson(h.db.env, ADA, [SPACE], plenty())).toMatchObject({
      done: true,
      items: 2,
    });
    expect(all('SELECT id, owner_id, scope, made_by FROM items ORDER BY id')).toEqual(
      [
        { id: beas, owner_id: BEA, scope: `t:${SPACE}`, made_by: null },
        { id: archived, owner_id: BEA, scope: `a:t:${SPACE}`, made_by: null },
        { id: before, owner_id: BEA, scope: `t:${SPACE}`, made_by: null },
      ].sort((a, b) => (a.id < b.id ? -1 : 1)),
    );
    expect(
      all<{ item_id: string }>('SELECT item_id FROM purge_tombstones')
        .map((t) => t.item_id)
        .sort(),
    ).toEqual([hers, old].sort());
    expect(all('SELECT * FROM maker_backfill WHERE space_id = ?', SPACE)).toEqual([]);
  });
});

describe('the plans', () => {
  const plan = (text: string, ...args: (string | number | null)[]) =>
    all<{ detail: string }>(`EXPLAIN QUERY PLAN ${text}`, ...(args as string[])).map(
      (line) => line.detail,
    );
  // `value`s of a json_each and a subquery of one row are no table.
  const scans = (lines: string[]) =>
    lines.filter((line) =>
      /^SCAN (items|events|e|i|b|u|own_space_undo|team_audit_events)\b/.test(line),
    );

  it('read a file by its id, its events by theirs, and never walk a table', () => {
    for (const text of [MAKER('items'), UNKNOWN('items'), MADE_BY_LEFT, MADE_BY_BACK("'x'")]) {
      const lines = plan(`SELECT ${text} FROM items WHERE id = 'x'`);
      expect(scans(lines)).toEqual([]);
      expect(lines.join('\n')).toMatch(/events_item \(item_id=\?\)/);
      expect(lines.join('\n')).toMatch(/SEARCH b USING .*\(space_id=\?\)/);
    }
  });

  it('settle one person’s files by their owner, and find what a closing account made by its id', () => {
    const asked: string[] = [];
    const db = { prepare: (text: string) => (asked.push(text), { bind: () => null }) };
    settleMakers(db as unknown as D1Database, ADA);
    for (const text of [...asked, HANDED_OVER]) expect(scans(plan(text))).toEqual([]);
    expect(plan(asked[0]!).join('\n')).toMatch(/SEARCH items USING INDEX items_owner/);
    expect(plan(`SELECT rowid FROM items WHERE made_by = 'x' LIMIT 5`).join()).toMatch(
      /items_made_by \(made_by=\?\)/,
    );
    expect(
      plan('SELECT space_id FROM maker_backfill WHERE done_at IS NULL ORDER BY space_id').join(),
    ).toMatch(/maker_backfill_waiting/);
  });
});

describe('0053_item_makers.sql', () => {
  const MIGRATIONS = fileURLToPath(new URL('../migrations/', import.meta.url).href);
  const read = (file: string) => readFileSync(MIGRATIONS + file, 'utf8');
  const NAME = '0053_item_makers.sql';

  it('lists the My Works that were shared, and reads moves out of a team from the audit log', () => {
    const db = new DatabaseSync(':memory:');
    for (const file of readdirSync(MIGRATIONS)
      .filter((f) => f.endsWith('.sql') && f < NAME)
      .sort())
      db.exec(read(file));
    const item = (id: string, owner = ADA, team: string | null = null) =>
      db
        .prepare(
          `INSERT INTO items (id, app, kind, owner_id, team_id, scope, title, created_at, updated_at)
           VALUES (?, 'liveplanner', 'plan', ?, ?, ?, 'T', 1, 1)`,
        )
        .run(id, owner, team, team ? `t:${team}` : `p:${owner}`);
    let n = 0;
    const audit = (team: string, type: string, at: number, more: Record<string, unknown> = {}) =>
      db
        .prepare(
          `INSERT INTO team_audit_events (team_id, id, type, app, actor_id, item_id, title, detail, occurred_at)
           VALUES (?, ?, ?, 'liveplanner', ?, ?, 'T', ?, ?)`,
        )
        .run(
          team,
          `e${n++}`,
          type,
          (more['actor'] as string) ?? null,
          (more['item'] as string) ?? null,
          more['detail'] === undefined ? null : JSON.stringify(more['detail']),
          at,
        );
    const into = (item: string, actor: string, at: number, fromOwnerId?: string) =>
      audit(TEAM, 'moved', at, {
        item,
        actor,
        detail: { teamId: null, fromTeamId: TEAM, ...(fromOwnerId ? { fromOwnerId } : {}) },
      });
    audit(SPACE, 'team_joined', 90);
    audit(SPACE, 'my_work_shared', 50);
    audit('my_user_zed', 'drive_connected', 5);
    audit(TEAM, 'team_joined', 5);
    for (const id of [
      'brought',
      'taken',
      'hers',
      'again',
      'newer',
      'silent',
      'guests',
      'back',
      'older',
    ])
      item(id);
    item('zeds', 'user_zed');
    item('left', ADA, TEAM);
    into('brought', BEA, 10, CY);
    into('taken', ADA, 10, CY);
    into('hers', BEA, 10);
    // The owner bringing what was already theirs: the move before decides, and alone it says nothing.
    into('back', ADA, 10);
    into('older', BEA, 10, CY);
    into('older', ADA, 20);
    into('again', BEA, 10, CY);
    into('again', BEA, 20, BEA);
    into('newer', BEA, 10, CY);
    into('guests', BEA, 10, 'guest_1');
    into('zeds', BEA, 10, CY);
    into('left', BEA, 10, CY);
    audit(TEAM, 'moved', 30, { item: 'silent', detail: { teamId: TEAM, fromTeamId: null } });
    const event = (id: string, type: string, detail: string | null) =>
      db
        .prepare(
          `INSERT INTO events (id, app, item_id, actor_id, type, title, detail, occurred_at)
           VALUES (?, 'liveplanner', ?, ?, ?, 'T', ?, 99)`,
        )
        .run(`ev-${id}`, id, BEA, type, detail);
    event('newer', 'moved', JSON.stringify({ fromOwnerId: BEA, teamId: null }));
    // Filed in a folder: whose it is isn't said.
    event('brought', 'moved', JSON.stringify({ folderName: 'F', teamId: null }));

    db.exec('BEGIN');
    db.exec(read(NAME));
    db.exec('COMMIT');
    expect(db.prepare('SELECT * FROM maker_backfill ORDER BY space_id').all()).toEqual([
      { space_id: '', shared_at: 0, done_at: null },
      { space_id: SPACE, shared_at: 50, done_at: null },
    ]);
    const made = Object.fromEntries(
      (
        db.prepare('SELECT id, made_by FROM items').all() as {
          id: string;
          made_by: string | null;
        }[]
      ).map((r) => [r.id, r.made_by]),
    );
    expect(made).toEqual({
      brought: CY,
      taken: ADA,
      hers: ADA,
      back: null,
      older: CY,
      again: BEA,
      newer: null,
      silent: null,
      guests: ADA,
      zeds: null,
      left: null,
    });
    // One walk of the audit log; each file and its events by id.
    const update = read(NAME).slice(read(NAME).indexOf('UPDATE items SET'));
    const lines = (db.prepare(`EXPLAIN QUERY PLAN ${update}`).all() as { detail: string }[]).map(
      (line) => line.detail,
    );
    expect(lines.filter((line) => /^SCAN (items|i|events|e)\b/.test(line))).toEqual([]);
    expect(lines.filter((line) => /^SCAN a\b/.test(line))).toHaveLength(1);
  });
});
