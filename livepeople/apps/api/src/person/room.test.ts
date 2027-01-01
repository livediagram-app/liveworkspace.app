import { readFile, type PersonFile } from '@livepeople/people';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { holdRoomState } from '@liveworkspace/automations/testing/room-world';
import type { Env } from '../types';
import { PersonRoom } from './room';
import { caller, CATCHUP, OWNER, PAT, roomState } from './testing';

const reach = vi.hoisted(() => ({ opens: new Set<string>() }));
vi.mock('../accounts', async (original) => ({
  ...(await original<typeof import('../accounts')>()),
  profileOf: async (_env: unknown, id: string) => ({
    name: id === 'user_owner' ? 'Olive Owner' : 'Pat',
    color: null,
  }),
  recipientsOf: async (_env: unknown, ids: string[]) =>
    new Map(ids.map((id) => [id, `${id}@example.com`])),
  canOpen: async (_env: unknown, _item: string, id: string) => reach.opens.has(id),
  teamPeople: async () => [
    { id: 'm1', userId: 'user_pat', name: 'Pat', email: 'user_pat@example.com', status: 'joined' },
    { id: 'm2', userId: 'user_owner', name: 'Olive Owner', email: null, status: 'joined' },
  ],
}));
vi.mock('@liveworkspace/index-app', async (original) => ({
  ...(await original<typeof import('@liveworkspace/index-app')>()),
  accountsAllowance:
    () =>
    async ({ count = 1 }: { count?: number }) =>
      count,
}));

type Mail = { to: string; subject: string; html: string; text?: string };
/** What a reply holds, as these tests read it. */
type Reply = {
  id: string;
  version: number;
  html: string;
  snapshot: { id: string };
  records: { id: string; mine: boolean }[];
};
const ID = 'p1';
const belongs = { owner: OWNER, team: 'team_1' };

function world() {
  const { state, db } = roomState(ID);
  const { settled } = holdRoomState(state);
  const mail: Mail[] = [];
  const env = {
    EMAIL: { send: async (m: Mail) => ({ messageId: String(mail.push(m)) }) },
  } as unknown as Env;
  const make = () => new PersonRoom(state as unknown as DurableObjectState, env);
  const room = make();
  const send = async (method: string, path: string, body?: unknown, who = caller('owner')) => {
    const response = await room.route(
      ID,
      new Request(`https://x.test/api/persons/${ID}${path && `/${path}`}`, {
        method,
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      }),
      { caller: who, belongs, name: 'Priya Shah' },
    );
    return { status: response.status, body: await response.json<Reply>() };
  };
  const rule = (trigger: object, step: object) =>
    send('POST', 'automations', {
      name: 'R',
      on: true,
      timeZone: 'UTC',
      trigger,
      conditions: [],
      steps: [step],
    });
  const wake = async (days = 0) => {
    if (days) vi.setSystemTime(Date.now() + days * 86_400_000);
    await settled();
    await room.alarm();
    await settled();
  };
  const toPriya = () => mail.filter((m) => m.to === 'priya@example.com');
  return { room, make, db, mail, toPriya, send, rule, wake };
}

beforeEach(() => {
  vi.useFakeTimers({ now: new Date('2026-12-03T09:00:00Z'), toFake: ['Date'] });
  reach.opens = new Set([OWNER, PAT]);
  for (const level of ['info', 'warn', 'debug'] as const)
    vi.spyOn(console, level).mockImplementation(() => {});
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('a file', () => {
  it('starts when whoever made it in the Explorer first opens it, under the name it has there', async () => {
    const { send } = world();
    const { body } = await send('GET', '');
    expect(body).toMatchObject({
      name: 'Priya Shah',
      ownerId: OWNER,
      teamId: 'team_1',
      records: [],
    });
  });
  it('belongs to its owner even when someone else opens it first, who still gets only their own level', async () => {
    const { send } = world();
    const { body } = await send('GET', '', undefined, caller('view', PAT));
    expect(body).toMatchObject({ ownerId: OWNER, level: 'view' });
    expect((await send('POST', 'records', { record: CATCHUP }, caller('view', PAT))).status).toBe(
      403,
    );
  });
  it('comes back after its object has slept', async () => {
    const { send, make } = world();
    await send('POST', 'records', { record: CATCHUP });
    expect(await make().exportFile(ID)).toContain('A long month');
  });
  it('is gone once purged', async () => {
    const { room, send } = world();
    await send('GET', '');
    await room.purge(ID);
    expect(await room.exportFile(ID)).toBeNull();
  });
  it('starts from what another exported, once', async () => {
    const { room, send } = world();
    await send('POST', 'records', { record: CATCHUP });
    const text = (await room.exportFile(ID))!;
    const copy = world().room;
    const file = readFile(text)!;
    expect(await copy.create(ID, { ...belongs, name: 'Copy' }, file)).toBe(true);
    expect(await copy.create(ID, { ...belongs, name: 'Copy' }, file)).toBe(false);
    expect(await copy.exportFile(ID)).toContain('A long month');
  });
});

describe('snapshots', () => {
  it('puts the file back, each comment still its writer’s, and is for editors alone', async () => {
    const { send } = world();
    const pat = caller('participate', PAT);
    await send(
      'POST',
      'records',
      { record: { kind: 'comment', date: '2026-12-01', text: 'Well done' } },
      pat,
    );
    const taken = await send('POST', 'snapshots', { name: 'Before' });
    expect(taken.status).toBe(201);
    const { body: added } = await send('POST', 'records', { record: CATCHUP });
    const at = `snapshots/${taken.body.snapshot.id}/revert`;
    expect((await send('POST', at, {}, pat)).status).toBeGreaterThanOrEqual(400);
    expect(
      (await send('POST', at, {}, caller('owner', OWNER, 'Claude'))).status,
    ).toBeGreaterThanOrEqual(400);
    expect((await send('POST', at, {})).status).toBe(200);
    const { records } = (await send('GET', '', undefined, pat)).body;
    expect(records).toHaveLength(1);
    expect(records[0]).toMatchObject({ mine: true });
    expect(records[0]!.id).not.toBe(added.id);
  });
});

it('puts a snapshot back with who each action is for, and the card it became', async () => {
  const { send, room } = world();
  const { body: made } = await send('POST', 'records', { record: CATCHUP });
  await send('PUT', `records/${made.id}/actions/a2`, { sentTo: 'plan1' });
  const { body } = await send('POST', 'snapshots', { name: 'Before' });
  await send('DELETE', `records/${made.id}`);
  expect((await send('POST', `snapshots/${body.snapshot.id}/revert`, {})).status).toBe(200);
  const back = JSON.parse((await room.exportFile(ID))!) as PersonFile;
  expect(back.records[0]!.record).toMatchObject({
    actions: [
      { id: 'a1', assignee: PAT },
      { id: 'a2', sentTo: 'plan1' },
    ],
  });
});

describe('the summary email', () => {
  const setUp = async (w: ReturnType<typeof world>, email: string | null = 'priya@example.com') => {
    await w.send('PATCH', '', { details: { email } });
    expect((await w.rule({ kind: 'catchup_finished' }, { kind: 'email_summary' })).status).toBe(
      201,
    );
  };
  it('goes to the person after a finished catchup, holding what the preview held and nothing private', async () => {
    const w = world();
    await setUp(w);
    const { body: record } = await w.send('POST', 'records', { record: CATCHUP });
    const { body: preview } = await w.send('GET', `summary/${record.id}`);
    await w.wake();
    expect(w.toPriya()).toHaveLength(1);
    const [sent] = w.toPriya();
    expect(sent!.to).toBe('priya@example.com');
    expect(sent!.html.replace(/href="[^"]*"( style="[^"]*">Stop these emails)/, 'href="#"$1')).toBe(
      preview.html,
    );
    expect(sent!.html).toContain('Olive Owner');
    for (const secret of ['Thinking of leaving', 'tough', 'A long month', 'Workload'])
      expect(JSON.stringify(sent).toLowerCase()).not.toContain(secret.toLowerCase());
  });
  it('is not sent for a catchup an assistant finished', async () => {
    const w = world();
    await setUp(w);
    await w.send('POST', 'records', { record: CATCHUP }, { ...caller('owner'), agent: 'Claude' });
    await w.wake();
    expect(w.toPriya()).toEqual([]);
  });
  it('is never sent without a rule, for a draft, twice, or without an address', async () => {
    const none = world();
    await none.send('POST', 'records', { record: CATCHUP });
    await none.wake();
    expect(none.toPriya()).toEqual([]);

    const w = world();
    await setUp(w);
    const { body } = await w.send('POST', 'records', { record: { ...CATCHUP, draft: true } });
    await w.wake();
    expect(w.toPriya()).toEqual([]);
    const { body: done } = await w.send('PUT', `records/${body.id}`, {
      version: 1,
      record: CATCHUP,
    });
    await w.wake();
    await w.send('PUT', `records/${body.id}`, {
      version: done.version,
      record: { ...CATCHUP, headline: 'Edited' },
    });
    await w.wake();
    expect(w.toPriya()).toHaveLength(1);

    const unaddressed = world();
    await setUp(unaddressed, null);
    await unaddressed.send('POST', 'records', { record: CATCHUP });
    await unaddressed.wake();
    expect(unaddressed.toPriya()).toEqual([]);
  });
  it('stops for good once they ask it to', async () => {
    const w = world();
    await setUp(w);
    await w.send('POST', 'records', { record: CATCHUP });
    await w.wake();
    const token = /[?&;]t=([\w-]+)/.exec(w.toPriya()[0]!.html)![1]!;
    expect(await w.room.emailOptOut(ID, token)).toBe(true);
    await w.send('POST', 'records', { record: CATCHUP });
    await w.wake();
    expect(w.toPriya()).toHaveLength(1);
  });
  it('cannot be set up by someone who may only read or comment', async () => {
    const w = world();
    await w.send('GET', '');
    const rule = {
      name: 'R',
      on: true,
      timeZone: 'UTC',
      trigger: { kind: 'catchup_finished' },
      conditions: [],
      steps: [{ kind: 'email_summary' }],
    };
    for (const level of ['view', 'participate', null] as const)
      expect(
        (await w.send('POST', 'automations', rule, caller(level, PAT))).status,
      ).toBeGreaterThanOrEqual(403);
  });
});

describe('an assigned action', () => {
  const given = async () => {
    const w = world();
    await w.send('POST', 'records', { record: CATCHUP });
    // The Inbox and phones need services this test has not; the email is the part to read.
    vi.setSystemTime(Date.now() + 1000);
    await w.wake();
    return w.mail;
  };
  it('tells whoever it is given to, with its own words and none of the catchup’s', async () => {
    const mail = await given();
    expect(mail.map((m) => m.to)).toEqual(['user_pat@example.com']);
    expect(mail[0]!.html).toContain('Move the launch');
    expect(JSON.stringify(mail)).not.toMatch(/Priya|A long month|Thinking of leaving|Pair on/);
  });
  it('tells nobody when their file keeps its actions', async () => {
    const w = world();
    await w.send('PATCH', '', { details: { actionsTo: 'file' } });
    await w.send('POST', 'records', { record: CATCHUP });
    await w.wake();
    expect(w.mail).toEqual([]);
  });
  it('tells nobody who can’t open the file', async () => {
    reach.opens.delete(PAT);
    expect(await given()).toEqual([]);
  });
});

describe('what falls due', () => {
  it('nudges whoever keeps the file once, when it has been longer than usual', async () => {
    const w = world();
    await w.send('POST', 'records', { record: { ...CATCHUP, actions: [] } });
    await w.wake(16);
    expect(w.mail).toEqual([]);
    await w.wake(2);
    await w.wake(5);
    expect(w.mail.map((m) => [m.to, m.subject])).toEqual([
      ['user_owner@example.com', 'Time for a catchup with Priya Shah'],
    ]);
    expect(w.mail[0]!.html).not.toContain('tough');
  });
  it('nudges nobody about a file in the Trash or one its keeper can no longer open', async () => {
    const trashed = world();
    await trashed.send('GET', '');
    await trashed.room.takeStanding(ID, { archived: false, trashed: true, at: Date.now() });
    await trashed.wake(30);
    expect(trashed.mail).toEqual([]);

    reach.opens.clear();
    const left = world();
    await left.send('GET', '');
    await left.wake(30);
    expect(left.mail).toEqual([]);
  });
  it('starts nothing for a day already past when it was written down', async () => {
    const w = world();
    await w.send('PATCH', '', { details: { nudge: { mode: 'off' } } });
    const mails = (kind: string) =>
      w.rule({ kind }, { kind: 'email', to: { owner: true }, subject: kind, body: 'x' });
    for (const kind of ['action_overdue', 'review_ending', 'catchup_tomorrow']) await mails(kind);
    // Long after the file was made, with nothing having fallen due since.
    vi.setSystemTime(new Date('2027-03-01T09:00:00Z'));
    const overdue = (id: string, due: string) =>
      w.send('POST', 'records', {
        record: { kind: 'action', date: '2027-01-01', actions: [{ id, text: id, due }] },
      });
    await overdue('long', '2027-01-15');
    await overdue('yesterday', '2027-02-28');
    await w.send('POST', 'reviews', { content: { start: '2027-01-01', end: '2027-02-28' } });
    await w.send('PATCH', '', { details: { planned: { date: '2027-02-10' } } });
    await w.wake();
    await w.wake(1);
    expect(w.mail).toEqual([]);
    // One written down in time still does.
    await overdue('soon', '2027-03-02');
    await w.wake(1);
    expect(w.mail.map((m) => m.subject)).toEqual(['action_overdue']);
  });
  it('still starts what falls due today after another save first', async () => {
    const w = world();
    await w.send('PATCH', '', { details: { nudge: { mode: 'off' } } });
    await w.rule(
      { kind: 'action_overdue' },
      { kind: 'email', to: { owner: true }, subject: 'Overdue', body: '{{action.text}}' },
    );
    reach.opens.delete(PAT);
    await w.send('POST', 'records', { record: CATCHUP });
    vi.setSystemTime(new Date('2026-12-11T07:00:00Z'));
    await w.send('PATCH', '', { details: { title: 'Designer' } });
    vi.setSystemTime(new Date('2026-12-11T08:00:01Z'));
    await w.wake();
    expect(w.mail.map((m) => m.subject)).toEqual(['Overdue']);
  });
  it('nudges nobody for a gap that was over before the catchup was written down', async () => {
    const w = world();
    await w.send('GET', '');
    vi.setSystemTime(new Date('2026-12-10T09:00:00Z'));
    await w.send('PATCH', '', { details: { rhythm: 'weekly' } });
    await w.send('POST', 'records', { record: { ...CATCHUP, date: '2026-11-20', actions: [] } });
    await w.wake();
    await w.wake(30);
    expect(w.mail).toEqual([]);
  });
  it('starts a rule when an action passes its due day', async () => {
    const w = world();
    await w.send('PATCH', '', { details: { nudge: { mode: 'off' } } });
    await w.rule(
      { kind: 'action_overdue' },
      {
        kind: 'email',
        to: { owner: true },
        subject: 'Overdue',
        body: '{{action.text}} was due {{action.due}}',
      },
    );
    reach.opens.delete(PAT);
    await w.send('POST', 'records', { record: CATCHUP });
    await w.wake(8);
    await w.wake(1);
    expect(w.mail.map((m) => m.subject)).toEqual(['Overdue']);
    expect(w.mail[0]!.html).toContain('Move the launch was due 2026-12-10');
  });
});

it('takes a closed account’s name off what they added', async () => {
  const w = world();
  await w.send('POST', 'records', { record: CATCHUP });
  await w.send(
    'POST',
    'records',
    { record: { kind: 'comment', date: '2026-12-01', text: 'Well done' } },
    caller('participate', PAT),
  );
  expect(await w.room.anonymise(ID, PAT, [])).toBeGreaterThan(0);
  const text = (await w.room.exportFile(ID))!;
  expect(text).not.toContain(PAT);
  expect(text).not.toContain('Pat Participant');
  expect(text).toContain('Well done');
});
