// A person's day of invitations (liveworkspace/docs/specs/003-accounts/accounts.md "A person's day of invitations").
import { beforeEach, describe, expect, it } from 'vitest';
import { handleAccountApi } from '../account-api.ts';
import type { Auth } from '../auth.ts';
import type { Env } from '../env.ts';
import { addUser, testD1 } from '../test-d1.ts';
import { takeQuotaUses } from '../workbench/store-statements.ts';
import { INVITE_EMAILS_PER_DAY, takeInviteEmails } from './invite-day.ts';

const BASE = 'https://liveworkspace.app';
type Ask = { kind: string; max: number; count: number; whole?: boolean; personId: string };

let env: Env;
let mail: string[];
let left: number;
let asks: Ask[];

const auth = {
  api: {
    getSession: async () => ({
      user: { id: 'user_ada', name: 'Ada', email: 'ada@example.com', emailVerified: true },
      session: {},
    }),
  },
} as unknown as Auth;

beforeEach(() => {
  const { db, sql } = testD1();
  addUser(sql, { id: 'user_ada', email: 'ada@example.com', name: 'Ada' });
  mail = [];
  asks = [];
  left = INVITE_EMAILS_PER_DAY;
  env = {
    BASE_URL: BASE,
    EMAIL_FROM: 'sign-in@liveworkspace.app',
    AUTH_DB: db,
    ENVIRONMENT: 'production',
    EMAIL: { send: async (m: { to: string }) => void mail.push(m.to) },
    // Ada's store, with `left` of her day to give.
    WORKBENCH: {
      idFromName: (name: string) => name,
      idFromString: (id: string) => id,
      get: () => ({
        takeQuota: async (ask: Ask) => {
          asks.push(ask);
          if (ask.count > left) return 0;
          left -= ask.count;
          return ask.count;
        },
      }),
    },
  } as unknown as Env;
});

async function post(path: string, body: unknown) {
  const res = await handleAccountApi(
    new Request(`${BASE}/api/account${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: BASE },
      body: JSON.stringify(body),
    }),
    env,
    auth,
  );
  return { status: res.status, body: (await res.json()) as Record<string, any> };
}

const members = () =>
  env.AUTH_DB.prepare("SELECT COUNT(*) AS n FROM team_member WHERE status = 'invited'").first('n');

describe('a person’s day of invitations', () => {
  it('counts each invitation, and past the day saves and sends nothing', async () => {
    const team = (await post('/teams', { name: 'Design' })).body;
    left = 1;
    expect((await post(`/teams/${team.id}/members`, { email: 'a@x.example' })).status).toBe(201);
    const refused = await post(`/teams/${team.id}/members`, { email: 'b@x.example' });
    expect(refused).toMatchObject({ status: 429, body: { error: 'invite_limit_reached' } });
    expect(mail).toEqual(['a@x.example']);
    expect(await members()).toBe(1);
    expect(asks[0]).toMatchObject({
      personId: 'user_ada',
      kind: 'accounts:team-invite',
      whole: true,
    });
  });

  it('counts a resend', async () => {
    const team = (await post('/teams', { name: 'Design' })).body;
    const invited = (await post(`/teams/${team.id}/members`, { email: 'a@x.example' })).body;
    left = 0;
    const again = await post(`/teams/${team.id}/members/${invited.id}/resend`, {});
    expect(again).toMatchObject({ status: 429, body: { error: 'invite_limit_reached' } });
    expect(mail).toHaveLength(1);
  });

  it('takes an import whole or refuses it whole, and counts none with its emails off', async () => {
    const team = (await post('/teams', { name: 'Design', organisation: 'Northwind' })).body;
    const org = (await env.AUTH_DB.prepare('SELECT organisationId FROM team WHERE id = ?')
      .bind(team.id)
      .first('organisationId')) as string;
    const rows = ['a', 'b', 'c'].map((n, i) => ({
      row: i + 2,
      firstName: n,
      lastName: '',
      email: `${n}@x.example`,
      team: 'Design',
      role: 'Member',
    }));
    const send = (sendEmails: boolean, check = false) =>
      post(`/organisations/${org}/import`, { rows, createMissingTeams: false, sendEmails, check });
    left = 2;
    // The check only reports: nothing is taken.
    expect((await send(true, true)).status).toBe(200);
    expect(asks).toEqual([]);
    expect(await send(true)).toMatchObject({
      status: 429,
      body: { error: 'invite_limit_reached' },
    });
    expect(await members()).toBe(0);
    expect(left).toBe(2);
    asks = [];
    expect((await send(false)).status).toBe(200);
    expect(asks).toEqual([]);
    expect(await members()).toBe(3);
    expect(mail).toEqual([]);
  });

  it('never asks for more than a whole day', async () => {
    expect(await takeInviteEmails(env, 'user_ada', INVITE_EMAILS_PER_DAY + 1)).toBe(false);
    expect(await takeInviteEmails(env, 'user_ada', INVITE_EMAILS_PER_DAY)).toBe(true);
    expect(await takeInviteEmails(env, 'user_ada', 1)).toBe(false);
  });
});

describe('an allowance taken whole', () => {
  it('writes nothing when all of it does not fit', () => {
    let used = 2;
    const wrote: number[] = [];
    const sql = {
      exec: (query: string, ...args: unknown[]) => {
        if (query.includes('INSERT')) {
          wrote.push(args[0] as number);
          used += args[0] as number;
        }
        return { toArray: () => [{ n: used }] };
      },
    } as unknown as Parameters<typeof takeQuotaUses>[0];
    const ask = { kind: 'k', max: 5, windowMs: 1000, now: 1 };
    expect(takeQuotaUses(sql, { ...ask, count: 4, whole: true })).toBe(0);
    expect(wrote).toEqual([]);
    expect(takeQuotaUses(sql, { ...ask, count: 3, whole: true })).toBe(3);
    expect(takeQuotaUses(sql, { ...ask, count: 1 })).toBe(0);
  });
});
