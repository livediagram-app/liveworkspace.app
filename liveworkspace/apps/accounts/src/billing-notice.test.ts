// Someone whose card pays and who leaves (liveworkspace/docs/specs/003-accounts/accounts.md "Telling billing", "Telling
// people about billing"): how they stand, as the subscription service asks it; every way of leaving nudges it; and the
// emails it asks for, each to the right people, with no card and nobody else's address.
import type { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { handleAccountApi } from './account-api.ts';
import type { Auth } from './auth.ts';
import { cardNeededEmail, cardStoppedEmail } from './billing-notice.ts';
import { storeDeletionCode } from './deletion-code.ts';
import type { Env } from './env.ts';
import { addClient, addUser, testD1 } from './test-d1.ts';

const BASE = 'https://liveworkspace.app';
const PEOPLE = {
  ada: { id: 'user_ada', name: 'Ada Byron', email: 'ada@example.com' },
  bea: { id: 'user_bea', name: 'Bea Lee', email: 'bea@example.com' },
  cy: { id: 'user_cy', name: 'Cy', email: 'cy@example.com' },
} as const;
type Who = keyof typeof PEOPLE;
/** Noon UTC on 10 February 2027. */
const ENDS = Date.UTC(2027, 1, 10, 12);

let env: Env;
let sql: DatabaseSync;
let signedIn: Who;
let after: Promise<unknown>[];
let people: string[];
let mails: { to: string; subject: string; text: string; html: string }[];
let send: () => Promise<unknown>;
let pays: () => Response | Promise<Response>;

const basic = (id: string) => `Basic ${btoa(`${id}:secret`)}`;
const auth = {
  api: {
    getSession: async () => ({ user: { ...PEOPLE[signedIn], emailVerified: true }, session: {} }),
  },
  handler: async () => Response.json({ active: false }),
  $context: Promise.resolve({
    internalAdapter: {
      deleteUser: async (id: string) => {
        sql.prepare('DELETE FROM "user" WHERE id = ?').run(id);
      },
    },
  }),
} as unknown as Auth;

beforeEach(() => {
  for (const level of ['info', 'warn', 'error'] as const)
    vi.spyOn(console, level).mockImplementation(() => {});
  const d1 = testD1();
  sql = d1.sql;
  for (const person of Object.values(PEOPLE)) {
    addUser(sql, person);
    sql.prepare('UPDATE "user" SET name = ? WHERE id = ?').run(person.name, person.id);
  }
  addClient(sql, 'billing', null);
  addClient(sql, 'an-app', 'livediagram.app');
  after = [];
  people = [];
  mails = [];
  send = async () => ({ messageId: 'm' });
  pays = () => Response.json({ spaces: [] });
  env = {
    BASE_URL: BASE,
    EMAIL_FROM: 'sign-in@liveworkspace.app',
    AUTH_DB: d1.db,
    ENVIRONMENT: 'production',
    SUBSCRIPTION_KEY: 'lw-key',
    EMAIL: {
      send: async (mail: (typeof mails)[number]) => {
        mails.push(mail);
        return send();
      },
    },
    SUBSCRIPTION: {
      fetch: async (url: string, init: RequestInit) => {
        if (url.endsWith('/internal/pays')) {
          expect(new Headers(init.headers).get('authorization')).toBe('Bearer lw-key');
          return pays();
        }
        people.push(...(JSON.parse(String(init.body)).people ?? []));
        return Response.json({ received: true }, { status: 202 });
      },
    },
  } as unknown as Env;
});
afterEach(() => vi.restoreAllMocks());

async function as(who: Who, method: string, path: string, body?: unknown) {
  signedIn = who;
  const res = await handleAccountApi(
    new Request(`${BASE}/api/account${path}`, {
      method,
      headers: { 'content-type': 'application/json', origin: BASE },
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
    env,
    auth,
    (promise) => void after.push(promise),
  );
  await Promise.all(after);
  return { status: res.status, body: (await res.json().catch(() => null)) as any };
}
async function service(path: string, body: unknown, client = 'billing') {
  const res = await handleAccountApi(
    new Request(`${BASE}/api/account/internal/${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: basic(client) },
      body: JSON.stringify(body),
    }),
    env,
    auth,
  );
  return { status: res.status, body: (await res.json().catch(() => null)) as any };
}
const membersOf = async (team: string) =>
  (await as('ada', 'GET', `/teams/${team}/members`)).body.members as {
    id: string;
    userId: string;
  }[];
const memberId = async (team: string, who: Who) =>
  (await membersOf(team)).find((m) => m.userId === PEOPLE[who].id)!.id;
/** A team of Ada's with Bea its other admin and Cy a member. */
async function garden(): Promise<{ id: string; organisationId: string }> {
  const team = (await as('ada', 'POST', '/teams', { name: 'Garden' })).body;
  for (const [who, role] of [
    ['bea', 'admin'],
    ['cy', 'member'],
  ] as const) {
    const invited = await as('ada', 'POST', `/teams/${team.id}/members`, {
      email: PEOPLE[who].email,
      role,
    });
    await as(who, 'POST', `/invitations/${invited.body.id}/accept`);
  }
  mails.length = 0;
  people.length = 0;
  return team;
}
/** When whoever is asked about began to pay: before anything here happened, unless told otherwise. */
const LONG_AGO = 1;
const stands = async (...payers: [string, string, (number | null)?][]) =>
  (
    await service('payers/standing', {
      payers: payers.map(([owner, account, since = LONG_AGO]) => ({ owner, account, since })),
    })
  ).body as { payers: string[]; recorded: boolean[] };
const standing = async (...payers: [string, string, (number | null)?][]) =>
  (await stands(...payers)).payers;

describe('how a payer stands', () => {
  it('is admin, member or gone of a space, in the order asked', async () => {
    const { id, organisationId } = await garden();
    const t = `t:${id}`;
    expect(await standing([t, 'user_cy'], [t, 'user_ada'], [t, 'user_never'])).toEqual([
      'member',
      'admin',
      'gone',
    ]);
    // In it as a member, and its organisation's admin: they run it.
    sql.prepare('INSERT INTO organisation_admin VALUES (?, ?, 1)').run(organisationId, 'user_cy');
    expect(await standing([t, 'user_cy'], [`o:${organisationId}`, 'user_cy'])).toEqual([
      'admin',
      'admin',
    ]);
    sql.prepare('DELETE FROM organisation_admin WHERE userId = ?').run('user_cy');
    // An organisation has no members of its own.
    expect(await standing([`o:${organisationId}`, 'user_cy'])).toEqual(['gone']);
  });

  // subscription.md "Whose card pays": every row of its table for someone who isn't in the space.
  describe.each([
    ['its organisation’s admin', true],
    ['not its organisation’s admin', false],
  ])('for someone out of the space, %s', (_, runs) => {
    const AT = Date.UTC(2027, 0, 10);
    let t: string;
    let team: { id: string; organisationId: string };
    beforeEach(async () => {
      team = await garden();
      t = `t:${team.id}`;
      if (runs)
        sql
          .prepare('INSERT INTO organisation_admin VALUES (?, ?, 1)')
          .run(team.organisationId, 'user_bea');
    });
    const outAt = async (at: number) => {
      vi.useFakeTimers({ now: at, toFake: ['Date'] });
      await as('ada', 'DELETE', `/teams/${team.id}/members/${await memberId(team.id, 'bea')}`);
      vi.useRealTimers();
    };
    const comes = async (accepts: boolean) => {
      const { body } = await as('ada', 'POST', `/teams/${team.id}/members`, {
        email: PEOPLE.bea.email,
      });
      if (accepts) await as('bea', 'POST', `/invitations/${body.id}/accept`);
    };

    it('who left at or after their payment began: gone, and on record', async () => {
      await outAt(AT);
      expect(await stands([t, 'user_bea', AT - 1], [t, 'user_bea', AT])).toEqual({
        payers: ['gone', 'gone'],
        recorded: [true, true],
      });
    });

    it('who had left before, never joined or whose start isn’t known: only that admin goes on', async () => {
      await outAt(AT);
      const said = runs ? 'admin' : 'gone';
      expect(await standing([t, 'user_bea', AT + 1], [t, 'user_bea', null])).toEqual([said, said]);
      sql.prepare('DELETE FROM team_member WHERE userId = ?').run('user_bea');
      expect(await stands([t, 'user_bea', AT])).toEqual({ payers: [said], recorded: [false] });
    });

    it('who is invited again: still gone, and here once they accept', async () => {
      await outAt(AT);
      await comes(false);
      expect(await standing([t, 'user_bea', AT - 1])).toEqual(['gone']);
      sql.prepare(`DELETE FROM team_member WHERE status = 'invited'`).run();
      await comes(true);
      expect(await standing([t, 'user_bea', AT - 1])).toEqual([runs ? 'admin' : 'member']);
    });

    it('who was in it more than once: by when they last left', async () => {
      await outAt(AT);
      await comes(true);
      await outAt(AT + 5);
      expect(await standing([t, 'user_bea', AT + 3])).toEqual(['gone']);
      expect(await standing([t, 'user_bea', AT + 6])).toEqual([runs ? 'admin' : 'gone']);
    });

    it('who only had an invitation withdrawn: never in it, so not by when that was', async () => {
      sql.prepare('DELETE FROM team_member WHERE userId = ?').run('user_bea');
      await comes(false);
      const { id } = sql.prepare(`SELECT id FROM team_member WHERE status = 'invited'`).get()!;
      await as('ada', 'DELETE', `/teams/${team.id}/members/${id}`);
      expect(await stands([t, 'user_bea'])).toEqual({
        payers: [runs ? 'admin' : 'gone'],
        recorded: [false],
      });
    });
  });

  it('says whether the leaving is on record: a closed account’s is, one it finds nothing of is not', async () => {
    const { id, organisationId } = await garden();
    const t = `t:${id}`;
    await storeDeletionCode(env.AUTH_DB, 'user_bea', '123456');
    expect((await as('bea', 'POST', '/close', { code: '123456' })).status).toBe(200);
    expect(
      await stands(
        [t, 'user_bea'],
        [t, 'user_bea', Date.now() + 60_000],
        [`o:${organisationId}`, 'user_bea'],
        [t, 'user_ada'],
      ),
    ).toEqual({ payers: ['gone', 'gone', 'gone', 'admin'], recorded: [true, false, false, false] });
    // A database that had lost its people, not deleted them: their places are as they were.
    sql.exec('PRAGMA foreign_keys = OFF');
    sql.prepare('DELETE FROM "user" WHERE id = ?').run('user_cy');
    expect((await stands([t, 'user_cy'])).payers).toEqual(['gone']);
    sql.prepare(`DELETE FROM team_member WHERE email = 'Deleted account'`).run();
    expect((await stands([t, 'user_cy'])).recorded).toEqual([false]);
  });

  it('is unknown where this database can’t say', async () => {
    const { id } = await garden();
    expect(
      await standing(['t:none', 'user_ada'], ['p:user_ada', 'user_ada'], [`t:${id}`, 'not an id!']),
    ).toEqual(['unknown', 'unknown', 'unknown']);
    sql.prepare('UPDATE team SET deletedAt = 1 WHERE id = ?').run(id);
    expect(await standing([`t:${id}`, 'user_never'])).toEqual(['unknown']);
  });

  it('refuses what it can’t read', async () => {
    expect((await service('payers/standing', {})).status).toBe(400);
    expect((await service('payers/standing', { payers: [{ owner: 't:a' }] })).status).toBe(400);
    // Since when is said to be unknown, never left out.
    for (const since of [undefined, 'yesterday'])
      expect(
        (
          await service('payers/standing', {
            payers: [{ owner: 't:a', account: 'user_ada', since }],
          })
        ).status,
      ).toBe(400);
    const many = Array.from({ length: 101 }, () => ({
      owner: 't:a',
      account: 'user_ada',
      since: null,
    }));
    expect((await service('payers/standing', { payers: many })).status).toBe(400);
  });
});

describe('nudging billing about a person', () => {
  it('happens when they leave, are removed or lose admin, and not when they gain it', async () => {
    const { id } = await garden();
    const cy = await memberId(id, 'cy');
    await as('ada', 'PATCH', `/teams/${id}/members/${cy}`, { role: 'admin' });
    expect(people).toEqual([]);
    await as('ada', 'PATCH', `/teams/${id}/members/${cy}`, { role: 'member' });
    expect(people.splice(0)).toEqual(['user_cy']);
    await as('ada', 'DELETE', `/teams/${id}/members/${cy}`);
    expect(people.splice(0)).toEqual(['user_cy']);
    const bea = await memberId(id, 'bea');
    await as('bea', 'DELETE', `/teams/${id}/members/${bea}`);
    expect(people.splice(0)).toEqual(['user_bea']);
  });

  it('happens when they stop being an organisation’s admin, in its spaces or not', async () => {
    const { organisationId } = await garden();
    sql.prepare('INSERT INTO organisation_admin VALUES (?, ?, 1)').run(organisationId, 'user_bea');
    const gone = await as('ada', 'DELETE', `/organisations/${organisationId}/admins/user_bea`);
    expect(gone.status).toBe(200);
    expect(people).toContain('user_bea');
  });

  it('never holds anyone in: a service that is down is only logged', async () => {
    const { id } = await garden();
    env.SUBSCRIPTION = {
      fetch: async () => {
        throw new Error('down');
      },
    } as unknown as Fetcher;
    const cy = await memberId(id, 'cy');
    expect((await as('ada', 'DELETE', `/teams/${id}/members/${cy}`)).status).toBe(200);
  });
});

describe('the emails', () => {
  const ask = (kind: string, owner: string, payer = 'user_bea', more: object = {}) =>
    service('billing/notice', { kind, owner, payer, endsAt: ENDS, paidUntilThen: true, ...more });

  it('tells the one who left, alone, that nothing more is taken', async () => {
    const { id } = await garden();
    await as('ada', 'DELETE', `/teams/${id}/members/${await memberId(id, 'bea')}`);
    expect(await ask('stopped', `t:${id}`)).toEqual({ status: 200, body: { sent: 1 } });
    expect(mails.map((mail) => mail.to)).toEqual(['bea@example.com']);
    expect(mails[0]!.subject).toBe('Your card won’t be charged again for Garden');
    expect(mails[0]!.text).toContain('you’re no longer in it');
    expect(mails[0]!.text).toContain(
      'until February 10, 2027. Nothing more is taken from your card',
    );
    expect(mails[0]!.text).not.toMatch(/ada/i);
  });

  it('tells its other admins who paid and when Pro ends, with one button and no address', async () => {
    const { id } = await garden();
    await ask('card_needed', `t:${id}`);
    await ask('reminder', `t:${id}`);
    expect(mails.map((mail) => mail.to)).toEqual(['ada@example.com', 'ada@example.com']);
    const [first, second] = mails;
    expect(first!.subject).toBe('Pro ends in Garden on February 10, 2027');
    expect(first!.text).toContain('Bea Lee paid for Pro in Garden and is no longer in it');
    expect(second!.subject).toBe('Reminder: Pro ends in Garden on February 10, 2027');
    for (const { text, html } of mails) {
      expect(text).toContain(`Add a Card: ${BASE}/explorer?settings=subscription`);
      expect(html.match(/Add a Card/g)).toHaveLength(1);
      expect(text + html).not.toContain('bea@example.com');
    }
  });

  it('writes to an organisation’s admins about its own, with its Billing tab', async () => {
    const { organisationId } = await garden();
    await ask('card_needed', `o:${organisationId}`);
    expect(mails.map((mail) => mail.to)).toEqual(['ada@example.com']);
    expect(mails[0]!.text).toContain('is no longer one of its admins');
    expect(mails[0]!.text).toContain(`/explorer/organisation?id=${organisationId}&tab=billing`);
  });

  // Someone who paid as the organisation's admin and never joined is not told they left, nor are the admins.
  it('says of one who never had a place that they no longer run it, never that they left', async () => {
    const { id, organisationId } = await garden();
    await as('ada', 'DELETE', `/teams/${id}/members/${await memberId(id, 'bea')}`);
    sql.prepare('DELETE FROM team_member WHERE userId = ?').run('user_bea');
    // An invitation they never accepted is no place in it.
    await as('ada', 'POST', `/teams/${id}/members`, { email: PEOPLE.bea.email });
    sql
      .prepare('DELETE FROM organisation_admin WHERE organisationId = ? AND userId = ?')
      .run(organisationId, 'user_bea');
    mails.length = 0;
    await ask('stopped', `t:${id}`);
    await ask('card_needed', `t:${id}`);
    const [theirs, admins] = mails;
    expect(theirs!.text).toContain(
      'Your card paid for Pro in Garden, and you no longer run it as an organisation admin.',
    );
    expect(admins!.text).toContain(
      'Bea Lee paid for Pro in Garden and no longer runs it as an organisation admin, so their card',
    );
    for (const { text } of mails) expect(text).not.toMatch(/no longer in it|has left/);
  });

  it('says a payer with no account left has closed it', async () => {
    const { id } = await garden();
    await ask('card_needed', `t:${id}`, 'user_closed');
    expect(mails[0]!.text).toContain(
      'The person who paid for Pro in Garden has closed their account, so their card',
    );
  });

  it('says the day by the reader’s own clock, and escapes a name', () => {
    const paid = { id: 't', name: '<b>R&D</b>', organisation: false };
    expect(cardStoppedEmail(BASE, paid, 'x').html).not.toContain('<b>R&D');
    expect(cardStoppedEmail(BASE, { ...paid, organisation: true }, 'x').text).toContain(
      'one of its admins',
    );
    expect(cardNeededEmail(BASE, paid, 'x', { payer: null }).text).toContain(
      'The person who paid for Pro in <b>R&D</b> is no longer in it',
    );
  });

  it('says a card is charged at once in grace, when no paid month is left', () => {
    const paid = { id: 't', name: 'Garden', organisation: false };
    for (const reminder of [false, true]) {
      const { text } = cardNeededEmail(BASE, paid, 'x', { payer: 'Bea', free: false, reminder });
      expect(text).toContain('charged as you add it');
      expect(text).not.toContain('pay nothing');
    }
  });

  it('tells whoever pays what the other admins may do, only where there is another', async () => {
    const { id } = await garden();
    expect(await ask('admins_may_manage', `t:${id}`)).toEqual({ status: 200, body: { sent: 1 } });
    expect(mails.map((mail) => mail.to)).toEqual(['bea@example.com']);
    expect(mails[0]!.subject).toBe('From February 10, 2027, other admins can cancel Pro in Garden');
    expect(mails[0]!.text).toContain('never see your card');
    expect(mails[0]!.text).toContain(`${BASE}/explorer/team?id=${id}&tab=people`);
    expect(mails[0]!.text + mails[0]!.html).not.toMatch(/ada/i);
    mails.length = 0;
    const alone = (await as('cy', 'POST', '/teams', { name: 'Quiet' })).body;
    const nobody = { status: 409, body: { error: 'nobody_to_tell' } };
    expect(await ask('admins_may_manage', `t:${alone.id}`, 'user_cy')).toEqual(nobody);
    // Its organisation's other admin may act for it too.
    sql
      .prepare('INSERT INTO organisation_admin VALUES (?, ?, 1)')
      .run(alone.organisationId, 'user_ada');
    expect(await ask('admins_may_manage', `t:${alone.id}`, 'user_cy')).toMatchObject({
      status: 200,
    });
    expect(await ask('admins_may_manage', `o:${alone.organisationId}`, 'user_cy')).toMatchObject({
      status: 200,
    });
    expect(mails.at(-1)!.text).toContain('the organisation’s other admins');
  });

  it('tells whoever pays which admin cancelled, the day it ends and how to resume', async () => {
    const { id } = await garden();
    const cancelled = (more: object, payer = 'user_bea', owner = `t:${id}`) =>
      ask('cancelled', owner, payer, { by: 'user_ada', mayResume: true, ...more });
    expect(await cancelled({})).toEqual({ status: 200, body: { sent: 1 } });
    expect(mails.map((mail) => mail.to)).toEqual(['bea@example.com']);
    const mail = mails[0]!;
    expect(mail.subject).toBe('Pro was cancelled in Garden');
    expect(mail.text).toMatch(
      /^Ada[^,]*, another admin, cancelled Pro in Garden\. It stays on until February 10, 2027\./,
    );
    expect(mail.text).toContain('won’t be charged for it again unless it’s resumed');
    expect(mail.text).toContain(`Manage Billing: ${BASE}/explorer?settings=subscription`);
    expect(mail.text + mail.html).not.toContain('ada@example.com');
    // Another card, or an organisation, pays next: nothing to resume.
    await cancelled({ mayResume: false });
    expect(mails[1]!.text).not.toMatch(/resume|Manage Billing/);
    // Whoever cancelled has closed their account since.
    await cancelled({ by: 'user_gone' });
    expect(mails[2]!.text).toMatch(/^Another admin cancelled Pro in Garden\./);
    expect((await cancelled({ by: undefined })).status).toBe(400);
    const organisationId = (
      sql.prepare('SELECT organisationId AS o FROM team WHERE id = ?').get(id) as { o: string }
    ).o;
    await cancelled({}, 'user_bea', `o:${organisationId}`);
    expect(mails[3]!.text).toContain(
      `${BASE}/explorer/organisation?id=${organisationId}&tab=billing`,
    );
    // An address nobody has confirmed is sent nothing, and it isn't asked for again.
    sql.prepare(`UPDATE "user" SET emailVerified = 0 WHERE id = 'user_bea'`).run();
    expect(await cancelled({})).toEqual({ status: 200, body: { sent: 0 } });
    expect(mails).toHaveLength(4);
  });

  it('is an error only when nobody was sent one', async () => {
    const { id } = await garden();
    await as('ada', 'PATCH', `/teams/${id}/members/${await memberId(id, 'cy')}`, { role: 'admin' });
    let first = true;
    send = async () => {
      if (first) {
        first = false;
        throw new Error('refused');
      }
      return { messageId: 'm' };
    };
    expect(await ask('card_needed', `t:${id}`)).toEqual({ status: 200, body: { sent: 1 } });
    send = async () => {
      throw new Error('refused');
    };
    expect((await ask('card_needed', `t:${id}`)).status).toBe(502);
  });

  it('has nobody to write to for a closed account, a deleted space or a My Work', async () => {
    const { id } = await garden();
    for (const [owner, payer] of [
      [`t:${id}`, 'user_closed'],
      ['t:none', 'user_bea'],
      ['p:user_ada', 'user_ada'],
    ] as const)
      expect((await ask('stopped', owner, payer)).body).toEqual({ sent: 0 });
  });

  it('is asked for by a platform service only, and in full', async () => {
    const { id } = await garden();
    const notice = { kind: 'stopped', owner: `t:${id}`, payer: 'user_bea', endsAt: ENDS };
    expect((await service('billing/notice', notice, 'an-app')).status).toBe(403);
    expect(console.error).toHaveBeenCalledWith(
      expect.stringContaining('the client asking belongs to an app'),
      { app: 'livediagram.app' },
    );
    for (const bad of [{ kind: 'hello' }, { owner: 1 }, { payer: '' }, { endsAt: 'soon' }])
      expect((await service('billing/notice', { ...notice, ...bad })).status).toBe(400);
    expect(mails).toEqual([]);
  });
});

describe('closing an account that pays for a space', () => {
  async function closes(who: Who) {
    await storeDeletionCode(env.AUTH_DB, PEOPLE[who].id, '123456');
    const closed = await as(who, 'POST', '/close', { code: '123456' });
    expect(closed.status, JSON.stringify(closed.body)).toBe(200);
  }

  it('tells them once it has closed, by the address they had', async () => {
    const { id } = await garden();
    pays = () =>
      Response.json({
        spaces: [
          { owner: `t:${id}`, endsAt: ENDS },
          { owner: 't:none', endsAt: ENDS },
        ],
      });
    await closes('bea');
    const told = mails.filter((mail) => mail.subject.includes('won’t be charged'));
    expect(told.map((mail) => mail.to)).toEqual(['bea@example.com']);
    expect(told[0]!.text).toContain('you’ve closed your account');
    expect(people).toEqual(['user_bea']);
  });

  it('closes all the same when billing can’t say, or an email fails', async () => {
    const { id } = await garden();
    pays = () => Promise.reject(new Error('down'));
    await closes('cy');
    pays = () => Response.json({ spaces: [{ owner: `t:${id}`, endsAt: ENDS }] });
    send = async () => {
      throw new Error('refused');
    };
    await closes('bea');
    expect(people).toEqual(['user_cy', 'user_bea']);
  });

  it('asks nothing where there is no key, or no Pro', async () => {
    await garden();
    pays = () => new Response(null, { status: 404 });
    await closes('cy');
    env.SUBSCRIPTION_KEY = undefined;
    await closes('bea');
    expect(mails.filter((mail) => mail.subject.includes('charged'))).toEqual([]);
  });
});
