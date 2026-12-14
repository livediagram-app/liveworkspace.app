// Plan records over HTTP (liveworkspace/docs/specs/004-index/plan-records.md): a Sheet's rows or a Board's cards read
// on the reader's own access only (never the reading diagram's), the door it calls on the plan app's key, the watch
// only with the reader item's own grant, and a tab-scoped link kept to its own tab's Sheet or Board.
import type { PlanRecordsRead } from '@liveworkspace/index-client';
import { describe, expect, it } from 'vitest';
import { body, call, h, makeItem, person, settle, useHarness, type AppCall } from './test-support';

useHarness({
  INDEX_KEY_LIVEDIAGRAM: 'ld-key',
  APP_ORIGIN_LIVEDIAGRAM: 'https://livediagram.app',
});

const RECORDS = {
  sourceName: 'Services',
  tabId: 'tab-1',
  fields: ['Service', 'Status', 'Owner'],
  records: [{ id: 'r2', n: '2', values: ['Payments', 'Down', 'Ada K.'] }],
  choices: { Status: [{ v: 'Down', c: '#e11d48' }] },
};
const SHEETS = { sheets: [{ id: 's1', name: 'Services', tabId: 'tab-1', a1: 'A1:C9' }] };
const LISTING = {
  boards: [{ id: 'tab-2', name: 'Roadmap', tabId: 'tab-2' }],
  metrics: [],
  filters: { priorities: [], labels: [], people: [], types: [] },
};
const ROWS = { kind: 'rows', sheetId: 's1' };
const CARDS = { kind: 'cards', boardId: 'tab-2' };

function planApp(answer: (c: AppCall) => Response | undefined = () => undefined) {
  h.appAnswer = (c) => {
    const given = answer(c);
    if (given) return given;
    if (c.url.endsWith('/plan-records')) return Response.json(RECORDS);
    if (c.url.endsWith('/sheets')) return Response.json(SHEETS);
    if (c.url.endsWith('/plan-data')) return Response.json(LISTING);
    return new Response(null, { status: 202 });
  };
}

const readRecords = (
  auth: string | null,
  planId: string,
  input: Record<string, unknown> = ROWS,
  headers: Record<string, string> = {},
) => call(`/items/${planId}/plan-records`, { method: 'POST', auth, body: input, headers });

async function setup() {
  const ada = await person('user_ada');
  const plan = await makeItem(ada.auth, { app: 'liveplanner', title: 'Infra Status' });
  const diagram = await makeItem(ada.auth, { app: 'livediagram', title: 'Architecture' });
  await settle();
  h.appCalls = [];
  planApp();
  return { ada, plan, diagram };
}

const doorCalls = () => h.appCalls.filter((c) => c.url.endsWith('/plan-records'));

async function share(ownerAuth: string, itemId: string, input: Record<string, unknown>) {
  const res = await call(`/items/${itemId}/share`, {
    method: 'POST',
    auth: ownerAuth,
    body: input,
  });
  return (await body<{ link: { code: string } }>(res)).link.code;
}

async function linkVisitor(ownerAuth: string, itemId: string, input: Record<string, unknown>) {
  const code = await share(ownerAuth, itemId, input);
  const bo = await person('user_bo');
  await call(`/share/${code}`, { auth: bo.auth, headers: { 'X-Share-Code': code } });
  return { bo, code };
}

describe('reading plan records', () => {
  it("reads a Sheet's rows through the plan app's door on its own key", async () => {
    const { ada, plan } = await setup();
    const res = await readRecords(ada.auth, plan.id);
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toContain('no-store');
    expect(await body<PlanRecordsRead>(res)).toEqual({
      ...RECORDS,
      itemId: plan.id,
      itemName: 'Infra Status',
      kind: 'rows',
      readAt: expect.any(Number),
    });
    const [door] = doorCalls();
    expect(door!.url).toBe(`https://liveplanner.app/api/internal/items/${plan.id}/plan-records`);
    expect(door!.headers.get('Authorization')).toBe('Bearer lp-key');
    expect(door!.body).toEqual(ROWS);
  });

  it("reads a Board's cards", async () => {
    const { ada, plan } = await setup();
    planApp((c) =>
      c.url.endsWith('/plan-records') ? Response.json({ ...RECORDS, tabId: 'tab-2' }) : undefined,
    );
    const res = await readRecords(ada.auth, plan.id, CARDS);
    expect((await body<PlanRecordsRead>(res)).kind).toBe('cards');
    expect(doorCalls()[0]!.body).toEqual(CARDS);
  });

  it("never reads on the diagram's access: a diagram reader who cannot open the plan gets nothing", async () => {
    const { ada, plan, diagram } = await setup();
    // Bo may edit the diagram, but has never been given the plan.
    const { bo } = await linkVisitor(ada.auth, diagram.id, { level: 'edit' });
    const grant = await body<{ grant: string }>(
      await call(`/items/${diagram.id}/grant`, { method: 'POST', auth: bo.auth }),
    );
    const res = await readRecords(
      bo.auth,
      plan.id,
      { ...ROWS, watch: { itemId: diagram.id } },
      { 'X-Index-Grant': grant.grant ?? '' },
    );
    expect(res.status).toBe(404);
    expect(await body(res)).toEqual({ error: 'not_found' });
    expect(doorCalls()).toHaveLength(0);
  });

  it('answers as missing to a stranger, no token, a share code, an app, or an item that is no plan', async () => {
    const { ada, plan, diagram } = await setup();
    const cy = await person('user_cy');
    expect((await readRecords(cy.auth, plan.id)).status).toBe(404);
    expect((await readRecords(null, plan.id)).status).toBe(404);
    const code = await share(ada.auth, plan.id, { level: 'view' });
    expect((await readRecords(cy.auth, plan.id, ROWS, { 'X-Share-Code': code })).status).toBe(404);
    expect(
      (
        await readRecords('lp-key', plan.id, ROWS, {
          'X-Index-App': 'liveplanner',
          'X-Index-Person': 'user_ada',
        })
      ).status,
    ).toBe(404);
    expect((await readRecords(ada.auth, diagram.id)).status).toBe(404);
    expect(doorCalls()).toHaveLength(0);
  });

  it('reads for someone the plan was shared with, on their own access', async () => {
    const { ada, plan } = await setup();
    const { bo } = await linkVisitor(ada.auth, plan.id, { level: 'view' });
    expect((await readRecords(bo.auth, plan.id)).status).toBe(200);
  });

  it("keeps a tab-scoped link's reader on its own tab's Sheet or Board", async () => {
    const { ada, plan } = await setup();
    const { bo } = await linkVisitor(ada.auth, plan.id, { level: 'view', tabId: 'tab-2' });
    // The Sheet sits on tab-1, off the link's tab.
    expect((await readRecords(bo.auth, plan.id)).status).toBe(404);
    planApp((c) =>
      c.url.endsWith('/plan-records') ? Response.json({ ...RECORDS, tabId: 'tab-2' }) : undefined,
    );
    expect((await readRecords(bo.auth, plan.id, CARDS)).status).toBe(200);
  });

  // A formula on the Sheet reading the plan's cards reads only the cards the reader's tab shows: the index names the
  // tab to the door from the reader's access, and never takes a scope the reader sent.
  it("names a tab-scoped reader's tab to the door for a Sheet's rows, and no scope a reader sent", async () => {
    const { ada, plan } = await setup();
    const { bo } = await linkVisitor(ada.auth, plan.id, { level: 'view', tabId: 'tab-1' });
    expect((await readRecords(bo.auth, plan.id)).status).toBe(200);
    expect(doorCalls()[0]!.body).toEqual({ ...ROWS, scope: 'tab-1' });
    h.appCalls = [];
    expect((await readRecords(ada.auth, plan.id, { ...ROWS, scope: 'tab-2' })).status).toBe(200);
    expect(doorCalls()[0]!.body).toEqual(ROWS);
  });

  it('checks the tab before a watch is asked for, so a refused read leaves no watch', async () => {
    const { ada, plan, diagram } = await setup();
    const { bo } = await linkVisitor(ada.auth, plan.id, { level: 'view', tabId: 'tab-2' });
    await linkVisitor(ada.auth, diagram.id, { level: 'view' });
    const res = await call(`/items/${diagram.id}/grant`, { method: 'POST', auth: ada.auth });
    const { grant } = await body<{ grant: string }>(res);
    h.appCalls = [];
    const refused = await readRecords(
      bo.auth,
      plan.id,
      { ...ROWS, watch: { itemId: diagram.id } },
      { 'X-Index-Grant': grant },
    );
    expect(refused.status).toBe(404);
    expect(doorCalls()).toHaveLength(0);
  });

  it('refuses a malformed ask before reading anything', async () => {
    const { ada, plan } = await setup();
    const res = await readRecords(ada.auth, plan.id, { kind: 'rows' });
    expect(res.status).toBe(400);
    expect(await body(res)).toEqual({ error: 'invalid_source' });
    expect(doorCalls()).toHaveLength(0);
  });

  it.each([
    [404, 404, 'not_found'],
    [400, 400, 'invalid_source'],
    [500, 503, 'source_unavailable'],
  ])("answers the door's %i as %i", async (doorStatus, status, error) => {
    const { ada, plan } = await setup();
    planApp((c) =>
      c.url.endsWith('/plan-records')
        ? Response.json({ error: 'x' }, { status: doorStatus })
        : undefined,
    );
    const res = await readRecords(ada.auth, plan.id);
    expect(res.status).toBe(status);
    expect(await body(res)).toEqual({ error });
  });

  it('answers a malformed door read as unavailable', async () => {
    const { ada, plan } = await setup();
    planApp((c) => (c.url.endsWith('/plan-records') ? Response.json({ fields: 'no' }) : undefined));
    expect((await readRecords(ada.auth, plan.id)).status).toBe(503);
  });

  it('answers only POST', async () => {
    const { ada, plan } = await setup();
    expect((await call(`/items/${plan.id}/plan-records`, { auth: ada.auth })).status).toBe(404);
  });

  it("passes the diagram on as a watcher only with the diagram's own grant", async () => {
    const { ada, plan, diagram } = await setup();
    const res = await call(`/items/${diagram.id}/grant`, { method: 'POST', auth: ada.auth });
    const { grant } = await body<{ grant: string }>(res);
    h.appCalls = [];
    await readRecords(
      ada.auth,
      plan.id,
      { ...CARDS, watch: { itemId: diagram.id } },
      { 'X-Index-Grant': grant },
    );
    await readRecords(ada.auth, plan.id, { ...ROWS, watch: { itemId: diagram.id } });
    expect(doorCalls().map((c) => c.body)).toEqual([{ ...CARDS, watcher: diagram.id }, ROWS]);
  });
});
