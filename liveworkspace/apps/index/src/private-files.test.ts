// A person's file (livepeople) at every door the apps share (livepeople/docs/specs/013-workspace/sharing.md "Kept
// private everywhere"): its links always ask for an account and none is public, and neither it nor its name goes into
// another file, a call or a message by the platform's own doing.
import { PRIVATE_FILE_NAME, type SentFrom } from '@liveworkspace/index-client';
import { describe, expect, it } from 'vitest';
import { body, call, h, makeItem, person, settle, useHarness } from './test-support';

useHarness();

const NAME = 'Priya Nair';

async function world() {
  const ada = await person('user_ada');
  const ben = await person('user_ben');
  const priya = await makeItem(ada.auth, { app: 'livepeople', title: NAME });
  await settle();
  h.appCalls = [];
  return { ada, ben, priya };
}
const post = (auth: string | null, path: string, payload: unknown) =>
  call(path, { method: 'POST', auth, body: payload });

async function linkOf(auth: string, id: string) {
  const res = await post(auth, `/items/${id}/share`, { level: 'view' });
  expect(res.status).toBe(201);
  return (await body<{ link: { code: string } }>(res)).link.code;
}

describe('a link to a person', () => {
  it('tells nobody signed out, and no guest, who it is, with no rule ever set', async () => {
    const { ada, ben, priya } = await world();
    const code = await linkOf(ada.auth, priya.id);
    const guest = await person('guest_g', { guest: true });
    for (const auth of [null, guest.auth]) {
      for (const res of [
        await call(`/share/${code}`, { auth }),
        await call(`/items/${priya.id}`, { auth, headers: { 'X-Share-Code': code } }),
        await post(auth, `/items/${priya.id}/grant`, {}),
      ]) {
        expect([401, 404]).toContain(res.status);
        const said = await res.text();
        expect(said).not.toContain(NAME);
        expect(said).not.toContain('user_ada');
      }
    }
    expect((await call(`/share/${code}`, { auth: ben.auth })).status).toBe(200);
  });

  it('keeps asking for an account when the rule is turned off, and says so', async () => {
    const { ada, priya } = await world();
    const code = await linkOf(ada.auth, priya.id);
    const off = await call(`/items/${priya.id}/share-sign-in`, {
      method: 'PUT',
      auth: ada.auth,
      body: { requireAccount: false, domains: [] },
    });
    expect(await body(off)).toEqual({ signIn: { requireAccount: true, domains: [] } });
    expect((await call(`/share/${code}`)).status).toBe(401);
    const listed = await body<{ signIn: unknown }>(
      await call(`/items/${priya.id}/share`, { auth: ada.auth }),
    );
    expect(listed.signIn).toEqual({ requireAccount: true, domains: [] });
  });

  it('is never public', async () => {
    const { ada, priya } = await world();
    const res = await post(ada.auth, `/items/${priya.id}/share`, { public: true });
    expect(res.status).toBe(400);
    expect(await body(res)).toEqual({ error: 'private_file' });
  });
});

describe('a person and other files', () => {
  it('is never sent on, written up or called about', async () => {
    const { ada, priya } = await world();
    const plan = await makeItem(ada.auth, { app: 'liveplanner', title: 'Launch' });
    const kb = await makeItem(ada.auth, { app: 'liveknowledge', title: 'Notes' });
    await settle();
    h.appCalls = [];
    const place = { app: 'livepeople', itemId: priya.id, tabId: 't1', elementId: 'e1' };
    const asks: [string, unknown][] = [
      [
        `/items/${plan.id}/plan-sends`,
        {
          board: 'b1',
          column: 'To Do',
          cards: [
            {
              title: 'T',
              places: [{ ...place, kind: 'element', part: null, label: 'L', text: 'T' }],
            },
          ],
        },
      ],
      [
        '/knowledge-sends/sections',
        {
          knowledgebase: kb.id,
          place: { page: 'page-1', after: 'h-2' },
          heading: 'H',
          markdown: 'M',
          source: { app: 'livepeople', itemId: priya.id, tabId: 't1', elementIds: ['e1'] },
        },
      ],
      [
        '/diagram-sends/diagrams',
        {
          name: 'D',
          graph: {
            nodes: [
              { id: 'a', label: 'A' },
              { id: 'b', label: 'B' },
            ],
            edges: [{ from: 'a', to: 'b' }],
          },
          source: { ...place, label: 'L' },
        },
      ],
      [`/items/${priya.id}/write-up`, { knowledgebase: kb.id, title: 'T', body: 'B' }],
      [`/items/${priya.id}/calls`, {}],
    ];
    for (const [path, ask] of asks) {
      const res = await post(ada.auth, path, ask);
      expect([path, res.status, await body(res)]).toEqual([path, 400, { error: 'private_file' }]);
    }
    expect(h.appCalls).toEqual([]);
  });

  it('is not named by an agent’s card, even for its own owner', async () => {
    const { ada, priya } = await world();
    const plan = await makeItem(ada.auth, { app: 'liveplanner', title: 'Launch' });
    const res = await call(`/app/items/${plan.id}/plan-sends`, {
      method: 'POST',
      auth: 'lp-key',
      headers: { 'X-Index-App': 'liveplanner' },
      body: {
        person: 'user_ada',
        cards: [
          {
            id: 'c1',
            title: 'T',
            column: 'To Do',
            done: false,
            sentFrom: { app: 'livepeople', itemId: priya.id, text: 'T' },
          },
        ],
      },
    });
    expect(res.status).toBe(200);
    expect(await body<{ sentFrom: (SentFrom | null)[] }>(res)).toMatchObject({ sentFrom: [null] });
  });

  it('is not named on the share list of a file connected from it', async () => {
    const { ada, priya } = await world();
    const doc = await makeItem(ada.auth, { app: 'livediagram', title: 'Flow' });
    const code = await linkOf(ada.auth, doc.id);
    h.db.sql
      .prepare(
        `INSERT INTO connections (id, host_item_id, host_tab_id, target_item_id, share_code, created_at)
         VALUES ('cn_1', ?, 't1', ?, ?, 1)`,
      )
      .run(priya.id, doc.id, code);
    const said = await (await call(`/items/${doc.id}/share`, { auth: ada.auth })).text();
    expect(said).toContain(PRIVATE_FILE_NAME);
    expect(said).not.toContain(NAME);
  });
});
