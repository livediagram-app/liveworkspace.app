// POST /api/connected/contact-plan (docs/specs/050-connected-content/blueprints/reads-and-publish.md "The api's
// doors"; section-library.md "A plan made for the answers"): a signed-in account only, liveplanner asked with
// livesites's key and the verified account id, its answer or a refusal said in words.
import { describe, expect, it, vi } from 'vitest';
import type { Env } from '../types';
import { handleConnected } from '../routes/connected';
import { makeTestRouteContext } from '../routes/test-route-context';
import { CONTACT_PLAN_WORDS, readContactPlanRequest } from './contact-plan';

const BODY = {
  siteName: ' Bakery ',
  fields: [
    { label: 'Your Name', kind: 'text' },
    { label: 'Email', kind: 'email' },
    { label: 'Message', kind: 'textarea' },
  ],
};

function plannerEnv(answer: Response | Error) {
  const fetch = vi.fn(async (_req: Request) => {
    if (answer instanceof Error) throw answer;
    return answer;
  });
  const env = {
    INDEX_ORIGIN: 'https://index.test',
    LIVEPLANNER_KEY: 'k-live',
    LIVEPLANNER_API: { fetch },
  } as unknown as Env;
  return { env, fetch };
}

const call = (
  env: Env,
  opts: { body?: unknown; account?: string | null; token?: boolean } = {},
) => {
  const ctx = makeTestRouteContext('POST', '/api/connected/contact-plan', {
    owner: opts.account === null ? 'guest_1' : 'user_a',
    accountUserId: opts.account === undefined ? 'user_a' : opts.account,
    env,
    body: opts.body ?? BODY,
  });
  ctx.bearer = 'tok';
  if (opts.token) ctx.token = { id: 't1' };
  return handleConnected(ctx);
};

const made = () =>
  new Response(
    JSON.stringify({
      planId: 'p_new',
      name: 'Bakery Enquiries',
      typeId: 'sc-enquiry',
      status: 'sc-new',
    }),
    { status: 201 },
  );

describe('POST /api/connected/contact-plan', () => {
  it('asks liveplanner with its key and the verified account, and answers the plan chosen', async () => {
    const { env, fetch } = plannerEnv(made());
    const res = await call(env);
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({
      plan: { itemId: 'p_new', name: 'Bakery Enquiries' },
      cardTypeId: 'sc-enquiry',
      status: 'sc-new',
    });
    const req = fetch.mock.calls[0]![0];
    expect(new URL(req.url).pathname).toBe('/api/internal/site-contact-plan');
    expect(req.headers.get('Authorization')).toBe('Bearer k-live');
    expect(await req.json()).toEqual({
      owner: 'user_a',
      siteName: 'Bakery',
      fields: BODY.fields,
    });
  });

  it('asks a guest or an API token to sign in, and never reaches liveplanner', async () => {
    const { env, fetch } = plannerEnv(made());
    for (const opts of [{ account: null }, { token: true }]) {
      const res = await call(env, opts);
      expect(res.status).toBe(401);
      expect(await res.json()).toEqual({
        error: 'signed_out',
        message: CONTACT_PLAN_WORDS.signedOut,
      });
    }
    expect(fetch).not.toHaveBeenCalled();
  });

  it('refuses a malformed form', async () => {
    const { env, fetch } = plannerEnv(made());
    for (const body of [
      { siteName: 'B', fields: [{ label: 'A', kind: 'rating' }] },
      { siteName: 'B', fields: 'x' },
      { fields: [] },
      { siteName: 'B', fields: Array.from({ length: 51 }, () => ({ label: 'A', kind: 'text' })) },
    ])
      expect((await call(env, { body })).status).toBe(400);
    expect(fetch).not.toHaveBeenCalled();
    expect(readContactPlanRequest({ siteName: '  ', fields: [] })).toEqual({
      siteName: 'Website',
      fields: [],
    });
  });

  it("says it couldn't make the plan when liveplanner refuses, fails or isn't bound", async () => {
    for (const answer of [new Response('{}', { status: 403 }), new Error('down')]) {
      const res = await call(plannerEnv(answer).env);
      expect(res.status).toBe(502);
      expect(await res.json()).toEqual({
        error: 'unavailable',
        message: CONTACT_PLAN_WORDS.failed,
      });
    }
    const unbound = { INDEX_ORIGIN: 'https://index.test' } as unknown as Env;
    expect((await call(unbound)).status).toBe(503);
  });

  it('answers the fixture plan in a local run with fixed sources', async () => {
    const res = await call({ CONNECTED_FIXTURES: 'true' } as unknown as Env);
    expect(res.status).toBe(201);
    expect(await res.json()).toMatchObject({
      plan: { itemId: 'plan_enquiries' },
      cardTypeId: 'task',
    });
  });
});
