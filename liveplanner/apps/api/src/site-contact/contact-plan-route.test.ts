// POST /api/internal/site-contact-plan (docs/specs/015-api/api.md "Internal"): livesites's key, the index's item made
// as the site's owner, then the plan's own create in its room with that grant; a refused create purges the item.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Env } from '../types';

const createItemGrant = vi.fn<(...a: unknown[]) => unknown>();
const dropRefusedCreate = vi.fn<(...a: unknown[]) => unknown>();
vi.mock('@liveworkspace/index-app', () => ({
  createItemGrant: (...a: unknown[]) => createItemGrant(...a),
  dropRefusedCreate: (...a: unknown[]) => dropRefusedCreate(...a),
  itemAgentOf: () => null,
}));
vi.mock('../index-service', () => ({ indexService: { app: 'liveplanner' } }));
const route = vi.fn<(request: Request, identity: unknown) => Promise<Response>>();
vi.mock('../plan-client', () => ({ planRoom: () => ({ route }) }));

const { handleSiteContactPlan, readContactPlanBody } = await import('./contact-plan-route');

const env = { LIVEPLANNER_KEY_LIVESITES: 'k-live' } as unknown as Env;
const BODY = {
  owner: 'u1',
  siteName: 'Bakery',
  fields: [
    { label: 'Name', kind: 'text' },
    { label: 'Email', kind: 'email' },
    { label: 'Message', kind: 'textarea' },
  ],
};
const post = (body: unknown = BODY, key = 'k-live') =>
  handleSiteContactPlan(
    new Request('https://planner.internal/api/internal/site-contact-plan', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
    env,
  );
const grant = { item: 'x', role: 'edit', sub: 'u1', owner: 'u1' };

beforeEach(() => {
  createItemGrant.mockReset().mockResolvedValue({ grant, item: { folderId: null, teamId: null } });
  dropRefusedCreate.mockReset().mockResolvedValue(undefined);
  route.mockReset().mockResolvedValue(new Response('{}', { status: 201 }));
});

describe('POST /api/internal/site-contact-plan', () => {
  it("makes the index's item as the owner, then the plan with that grant", async () => {
    const res = await post();
    expect(res.status).toBe(201);
    const answer = await res.json<Record<string, string>>();
    expect(answer).toMatchObject({
      name: 'Bakery Enquiries',
      typeId: 'sc-enquiry',
      status: 'sc-new',
    });
    const [, , , caller, planId, create] = createItemGrant.mock.calls[0]!;
    expect(caller).toEqual({ kind: 'delegate', personId: 'u1', teams: [] });
    expect(planId).toBe(answer.planId);
    expect(create).toMatchObject({ title: 'Bakery Enquiries', intent: 'plan:board' });
    const [request, identity] = route.mock.calls[0]!;
    expect(new URL(request.url).pathname).toBe('/api/projects');
    expect(request.method).toBe('POST');
    const sent = await request.json<Record<string, unknown>>();
    expect(sent).toMatchObject({ id: answer.planId, name: 'Bakery Enquiries' });
    expect((sent.itemTypes as { types: { id: string }[] }).types[0]!.id).toBe('sc-enquiry');
    expect(identity).toMatchObject({ owner: 'u1', accountUserId: 'u1', token: null, grant });
  });

  it('refuses a wrong key before anything else', async () => {
    expect((await post(BODY, 'nope')).status).toBe(401);
    expect(createItemGrant).not.toHaveBeenCalled();
  });

  it('refuses a malformed body', async () => {
    for (const body of [
      { ...BODY, owner: '' },
      { ...BODY, siteName: 3 },
      { ...BODY, fields: [{ label: 'A', kind: 'rating' }] },
      { ...BODY, fields: Array.from({ length: 51 }, () => ({ label: 'A', kind: 'text' })) },
    ])
      expect((await post(body)).status).toBe(400);
    expect(createItemGrant).not.toHaveBeenCalled();
    expect(readContactPlanBody(BODY)).toMatchObject({ owner: 'u1', siteName: 'Bakery' });
  });

  it("answers the index's refusal as it is", async () => {
    createItemGrant.mockResolvedValueOnce(new Response('{"error":"item_limit"}', { status: 403 }));
    expect((await post()).status).toBe(403);
    expect(route).not.toHaveBeenCalled();
  });

  it("purges the item when the plan's room refuses the create", async () => {
    route.mockResolvedValueOnce(new Response('{}', { status: 400 }));
    expect((await post()).status).toBe(400);
    expect(dropRefusedCreate).toHaveBeenCalledWith(
      { app: 'liveplanner' },
      env,
      { kind: 'delegate', personId: 'u1', teams: [] },
      expect.any(String),
      400,
    );
    route.mockRejectedValueOnce(new Error('down'));
    expect((await post()).status).toBe(503);
  });
});
