import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { FormDefinition } from '@liveplanner/forms';
import type { RouteIdentity } from './plan-route';
import { endRepeatWorld } from './test-repeat-world';
import { automationWorld, type AutomationWorld } from './automations/test-automation-world';

// A plan in the Trash or archived shows no form (docs/specs/030-forms/forms.md "Abuse and limits": every miss, a
// project in the Trash among them, answers the same 404 form_not_found). The form link is answered inside the plan's
// room, which hears where the plan stands from the index's push: put away, its form, its pictures, its responses
// and its reports all answer as a missing form, and once it is back the same link answers again.
vi.mock('../auth/accounts', async () => (await import('./test-accounts-mock')).accountsMock);

const INDEX_KEY = 'index-key';
const CODE = 'Fq7wX2bLm9Rt4Yp8Kd3sZa';

const form: FormDefinition = {
  v: 1,
  heading: 'Ideas',
  sections: [
    {
      id: 's-1',
      title: '',
      questions: [
        { id: 'q-sum', type: 'short', prompt: 'Summary', required: true, goesTo: { to: 'title' } },
      ],
    },
  ],
  destination: { tabId: 't1', typeId: 'task', status: 'todo' },
};

let w: AutomationWorld;
beforeEach(async () => {
  vi.spyOn(console, 'info').mockImplementation(() => {});
  vi.spyOn(console, 'debug').mockImplementation(() => {});
  w = await automationWorld();
  Reflect.set(w.env, 'INDEX_KEY', INDEX_KEY);
  const put = await w.send('PUT', '/api/projects/A/tabs/ftab', {
    id: 'ftab',
    name: 'Ideas',
    kind: 'form',
    elements: [],
    form,
  });
  expect(put.status).toBeLessThan(300);
  w.plans
    .get('A')!
    .db.prepare(
      'INSERT INTO form_links (code, project_id, tab_id, open, created_at) VALUES (?, ?, ?, 1, 1)',
    )
    .run(CODE, 'A', 'ftab');
});
afterEach(() => {
  vi.restoreAllMocks();
  endRepeatWorld();
});

// The index's push, as the index sends it.
let told = 0;
const tell = (archived: boolean, trashed: boolean) =>
  w.raw(
    new Request('https://api.test/api/internal/items/A/standing', {
      method: 'POST',
      headers: { Authorization: `Bearer ${INDEX_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ archived, trashed, at: Date.now() + ++told }),
    }),
  );

// A respondent: no account, no grant, as the worker hands a public form request to the plan's room.
const RESPONDENT: RouteIdentity = {
  accountUserId: null,
  verifiedUserId: null,
  accountEmail: null,
  owner: null,
  token: null,
  workbench: null,
  teams: null,
  bearer: null,
  grant: null,
} as never;

const ask = (method: string, path: string, body?: unknown) =>
  w.plans.get('A')!.room.route(
    'A',
    new Request(`https://api.test/api/forms/${CODE}${path}`, {
      method,
      headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '203.0.113.9' },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    }),
    RESPONDENT,
  );

describe('a form link on a plan put away', () => {
  it('answers form_not_found while the plan is in the Trash or archived, and the form again once back', async () => {
    expect((await ask('GET', '')).status).toBe(200);

    for (const [archived, trashed] of [
      [false, true],
      [true, false],
    ] as const) {
      expect((await tell(archived, trashed)).status).toBeLessThan(300);
      const read = await ask('GET', '');
      expect(read.status).toBe(404);
      expect(await read.json()).toEqual({ error: 'form_not_found' });
      const sent = await ask('POST', '/responses', { answers: { 'q-sum': 'Hello' } });
      expect(sent.status).toBe(404);
      expect((await ask('POST', '/reports', { reason: 'spam', browser: 'browser-1' })).status).toBe(
        404,
      );
    }

    expect((await tell(false, false)).status).toBeLessThan(300);
    expect((await ask('GET', '')).status).toBe(200);
  });
});
