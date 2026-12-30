// A plan back from Archived or the Trash (plan-standing.ts owePushes and askIfBack; docs/specs/030-forms/forms.md
// "Publishing and the form link", Work Tracker 2091): archiving takes the plan's form codes and Inbox rows off the
// index, so the plan owes them again once it is back and the same form link works with no step for its owner. Through
// the real worker and room, against a stand-in index that archives as liveworkspace/apps/index does: its rows gone, and
// a form pushed meanwhile dropped. Every lost call between the two heals: a push through the outbox, a move out nobody
// told the plan of and a code the index lost through the daily upkeep.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { COLLAB_CARDS_TAB } from '@liveworkspace/index-client';
import type { FormLinkResponse } from '@liveplanner/api-schema';
import { automationWorld, type AutomationWorld } from './automations/test-automation-world';
import { MAINTENANCE_EVERY_MS } from './plan-room-content';
import { endRepeatWorld } from './test-repeat-world';

vi.mock('../auth/accounts', async () => (await import('./test-accounts-mock')).accountsMock);

const INDEX_KEY = 'index-key';
const MINUTE = 60_000;

let w: AutomationWorld;
let index: {
  forms: Map<string, string>;
  collab: string[];
  archived: boolean;
  trashed: boolean;
  // Everything it is asked, or the form pushes alone.
  down: boolean | 'forms';
  scopes: unknown;
  asked: number;
};

const pass = (ms: number) => vi.setSystemTime(Date.now() + ms);
const room = () => w.plans.get('A')!.room;
const wake = () => room().alarm();

// The index's word of where the plan stands, as it is told; `lost`, the call never arrives.
async function stand(archived: boolean, trashed: boolean, lost = false) {
  pass(1);
  Object.assign(index, { archived, trashed });
  if (archived) {
    index.forms.clear();
    index.collab = [];
  }
  if (lost) return;
  const res = await w.raw(
    new Request('https://api.test/api/internal/items/A/standing', {
      method: 'POST',
      headers: { Authorization: `Bearer ${INDEX_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ archived, trashed, at: Date.now() }),
    }),
  );
  expect(res.status).toBe(200);
}

// The worker keeps a code's answer for a minute at most: every visit here is past it.
const visit = async (code: string) => {
  pass(2 * MINUTE);
  return (await w.raw(new Request(`https://api.test/api/forms/${code}`))).status;
};
const answer = async (code: string) =>
  (
    await w.raw(
      new Request(`https://api.test/api/forms/${code}/responses`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ answers: { q1: 'It broke' } }),
      }),
    )
  ).status;

const FORM = {
  heading: 'Bug Report',
  sections: [
    {
      id: 's1',
      questions: [
        { id: 'q1', type: 'short', prompt: 'Summary', required: true, goesTo: { to: 'title' } },
      ],
    },
  ],
  destination: { tabId: 't1', typeId: 'task', status: 'todo' },
};

async function publish(): Promise<string> {
  const itemTypes = {
    version: 1,
    types: [
      {
        id: 'task',
        label: 'Task',
        newTitle: 'New task',
        glyph: 'task',
        color: '#0284c7',
        fields: ['title', 'status'],
        custom: [],
      },
    ],
  };
  const sent = [
    await w.send('PUT', '/api/projects/A/item-types', { itemTypes, itemTypesRev: 0 }),
    await w.send('PUT', '/api/projects/A/tabs/f1', {
      id: 'f1',
      name: 'Form',
      kind: 'form',
      elements: [],
      form: FORM,
    }),
  ];
  expect(sent.map((r) => r.status < 300)).toEqual([true, true]);
  const res = await w.send('POST', '/api/projects/A/tabs/f1/form-link');
  expect(res.status).toBe(200);
  await wake();
  return (await res.json<FormLinkResponse>()).link!.code;
}

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  for (const level of ['info', 'debug', 'warn'] as const)
    vi.spyOn(console, level).mockImplementation(() => {});
  w = await automationWorld();
  // The room wakes with the env it is given.
  Reflect.set(w.env, 'INDEX_KEY', INDEX_KEY);
  w.plans.get('A')!.restart();
  index = {
    forms: new Map(),
    collab: [],
    archived: false,
    trashed: false,
    down: false,
    scopes: null,
    asked: 0,
  };
  vi.stubGlobal('fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const [kind, id, part, tab] = url.pathname.replace(/^.*\/app\//, '').split('/');
    if (index.down === true || (index.down === 'forms' && part === 'forms'))
      return new Response('{"error":"down"}', { status: 503 });
    if (kind === 'item-scopes') {
      index.asked += 1;
      const away = index.archived || index.trashed;
      return Response.json(index.scopes ?? { scopes: [{ id: 'A', team: null, owner: 'o', away }] });
    }
    if (kind === 'forms') {
      const held = [...index.forms].find(([, code]) => code === id);
      return held
        ? Response.json({ itemId: 'A', tabId: held[0] })
        : Response.json({ error: 'not_found' }, { status: 404 });
    }
    if (kind === 'items' && part === 'forms' && init?.method === 'PUT' && !index.archived) {
      const body = typeof init.body === 'string' ? init.body : '{}';
      const { form } = JSON.parse(body) as { form?: { code: string } | null };
      if (form) index.forms.set(tab!, form.code);
      else if (form === null) index.forms.delete(tab!);
    }
    if (kind === 'items' && part === 'collab' && !index.archived) index.collab.push(tab!);
    return new Response(null, { status: 204 });
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  endRepeatWorld();
});

describe('a published form on a plan that was archived', () => {
  it('answers as missing while it is archived, and at the same code once it is back', async () => {
    const code = await publish();
    expect(await visit(code)).toBe(200);
    await stand(true, false);
    expect(await visit(code)).toBe(404);
    expect(await answer(code)).toBe(404);

    await stand(false, false);
    await wake();
    expect(index.forms.get('f1')).toBe(code);
    expect(await visit(code)).toBe(200);
    expect(await answer(code)).toBe(201);
  });

  it('owes every tab and the cards again, a live form first', async () => {
    await publish();
    await stand(true, false);
    await stand(false, false);
    await wake();
    expect(index.collab).toEqual(['f1', 't1', COLLAB_CARDS_TAB]);
  });

  it('comes back when the word that it was archived was lost', async () => {
    const code = await publish();
    await stand(true, false, true);
    await stand(false, false);
    await wake();
    expect(await visit(code)).toBe(200);
  });

  it('keeps a deleted link gone', async () => {
    const code = await publish();
    expect((await w.send('DELETE', '/api/projects/A/tabs/f1/form-link')).status).toBe(200);
    await stand(true, false);
    await stand(false, false);
    await wake();
    expect(index.forms.size).toBe(0);
    expect(await visit(code)).toBe(404);
  });

  it('is still owed when the plan sleeps before it is sent', async () => {
    const code = await publish();
    await stand(true, false);
    await stand(false, false);
    w.plans.get('A')!.restart();
    expect((await w.send('GET', '/api/projects/A')).status).toBe(200);
    pass(2 * MINUTE);
    await wake();
    expect(index.forms.get('f1')).toBe(code);
  });

  it.each([true, 'forms'] as const)(
    'is tried again when the index does not take the push (down: %s)',
    async (down) => {
      const code = await publish();
      await stand(true, false);
      await stand(false, false);
      index.down = down;
      await wake();
      expect(index.forms.size).toBe(0);
      index.down = false;
      pass(2 * MINUTE);
      await wake();
      expect(index.forms.get('f1')).toBe(code);
    },
  );
});

describe('a lost word that the plan is back', () => {
  it('heals at the daily upkeep, asked of the index, for a move out and a restore', async () => {
    const code = await publish();
    for (const [archived, trashed] of [
      [true, false],
      [false, true],
    ] as const) {
      await stand(archived, trashed);
      await stand(false, false, true);
      expect(await visit(code)).toBe(404);
      pass(MAINTENANCE_EVERY_MS);
      await wake();
      expect(room().standing.putAway).toBe(false);
      await wake();
      expect(await visit(code)).toBe(200);
    }
  });

  it('stays put away while the index says so, says nothing of it, or cannot answer', async () => {
    const code = await publish();
    await stand(true, false);
    const upkeep = async () => {
      pass(MAINTENANCE_EVERY_MS);
      await wake();
    };
    await upkeep();
    expect(index.asked).toBe(1);
    // An index from before `away`, and one that no longer knows the plan.
    index.scopes = { scopes: [{ id: 'A', team: null, owner: 'o' }] };
    await upkeep();
    index.scopes = { scopes: [] };
    await upkeep();
    index.down = true;
    await upkeep();
    expect(room().standing.putAway).toBe(true);
    index.down = false;
    expect(await visit(code)).toBe(404);
  });

  it('is not asked while the plan is live', async () => {
    await publish();
    pass(MAINTENANCE_EVERY_MS);
    await wake();
    expect(index.asked).toBe(0);
  });
});

describe('a form broken before plans owed their forms again', () => {
  it('works again at the next daily upkeep, with nobody opening the plan', async () => {
    const code = await publish();
    index.forms.clear();
    expect(await visit(code)).toBe(404);
    pass(MAINTENANCE_EVERY_MS);
    await wake();
    expect(await visit(code)).toBe(200);
  });
});

describe('a plan back from the Trash', () => {
  it('shows its form at the same code, missing until then', async () => {
    const code = await publish();
    await stand(false, true);
    expect(await visit(code)).toBe(404);
    await stand(false, false);
    expect(await visit(code)).toBe(200);
    expect(await answer(code)).toBe(201);
  });
});
