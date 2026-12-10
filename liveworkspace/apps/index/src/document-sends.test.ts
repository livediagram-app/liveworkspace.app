// Send to Slide Deck and Send to Infographic on the index (liveworkspace/docs/specs/004-index/send-to.md "Where the new
// document lands"): an empty livedocuments document of the person's own through the template door, beside the source
// when it is theirs and in no team; refused to a guest, an agent, a reader who cannot open the source, a bad ask.
import { describe, expect, it } from 'vitest';
import { body, call, h, makeItem, person, settle, useHarness, type AppCall } from './test-support';

const APPS = ['livediagram', 'livedocuments'] as const;
useHarness(
  Object.fromEntries(
    APPS.flatMap((app) => [
      [`INDEX_KEY_${app.toUpperCase()}`, `${app}-key`],
      [`APP_ORIGIN_${app.toUpperCase()}`, `https://${app}.app`],
    ]),
  ),
);

const appOf = (c: AppCall) => new URL(c.url).hostname.replace(/\.app$/, '');
const doorCalls = () => h.appCalls.filter((c) => c.url.endsWith('/items/from-template'));

// livedocuments' template door as it answers: the owner's document made through the index's own create.
function answerDoor(auth: string, fail = false) {
  h.appAnswer = async (c) => {
    if (!c.url.endsWith('/items/from-template')) return new Response(null, { status: 200 });
    if (fail) return new Response(null, { status: 503 });
    const input = c.body as { folderId: string | null; name: string };
    const item = await makeItem(auth, {
      app: appOf(c),
      title: input.name,
      ...(input.folderId ? { folderId: input.folderId } : {}),
    });
    return Response.json({ id: item.id }, { status: 201 });
  };
}

const make = (auth: string | null, payload: unknown, method = 'POST') =>
  call('/document-sends/documents', { method, auth, body: payload });

// Ada's diagram in a folder of hers.
async function source() {
  const ada = await person('user_ada');
  const folder = await body<{ folder: { id: string } }>(
    await call('/folders', { method: 'POST', auth: ada.auth, body: { name: 'Retros' } }),
  );
  const doc = await makeItem(ada.auth, {
    app: 'livediagram',
    title: 'Retro',
    folderId: folder.folder.id,
  });
  await settle();
  h.appCalls = [];
  return { ada, doc, folderId: folder.folder.id };
}

describe('a new document for a send', () => {
  it("makes an empty deck of the person's own beside their source, and links to it", async () => {
    const { ada, doc, folderId } = await source();
    answerDoor(ada.auth);
    const res = await make(ada.auth, { kind: 'slides', name: 'Retro Deck', sourceId: doc.id });
    expect(res.status).toBe(201);
    const made = await body<{ item: { id: string; app: string; access: string }; link: string }>(
      res,
    );
    expect(made.item).toMatchObject({ app: 'livedocuments', access: 'edit' });
    expect(made.link).toMatch(new RegExp(`/document/${made.item.id}$`));
    expect(doorCalls().map((c) => [appOf(c), c.body])).toEqual([
      [
        'livedocuments',
        { owner: 'user_ada', folderId, name: 'Retro Deck', template: 'blank-slide-deck' },
      ],
    ]);
  });

  it("starts an infographic at the top of the person's My Work beside someone else's source", async () => {
    const { ada, doc } = await source();
    const ben = await person('user_ben');
    const share = await body<{ link: { code: string } }>(
      await call(`/items/${doc.id}/share`, {
        method: 'POST',
        auth: ada.auth,
        body: { level: 'view' },
      }),
    );
    expect((await call(`/share/${share.link.code}`, { auth: ben.auth })).status).toBe(200);
    h.appCalls = [];
    answerDoor(ben.auth);
    const res = await make(ben.auth, { kind: 'infographic', name: 'Facts', sourceId: doc.id });
    expect(res.status).toBe(201);
    expect(doorCalls()[0]!.body).toEqual({
      owner: 'user_ben',
      folderId: null,
      name: 'Facts',
      template: 'blank-infographic',
    });
  });

  it('refuses a guest, a bad ask, a source the person cannot open, and says when livedocuments fails', async () => {
    const { ada, doc } = await source();
    const guest = await person('guest_x', { guest: true });
    const cara = await person('user_cara');
    answerDoor(ada.auth);
    expect((await make(null, { kind: 'slides', name: 'A', sourceId: doc.id })).status).toBe(401);
    expect((await make(guest.auth, { kind: 'slides', name: 'A', sourceId: doc.id })).status).toBe(
      403,
    );
    expect((await make(ada.auth, { kind: 'article', name: 'A', sourceId: doc.id })).status).toBe(
      400,
    );
    expect((await make(ada.auth, { kind: 'slides', name: '', sourceId: doc.id })).status).toBe(400);
    expect((await make(cara.auth, { kind: 'slides', name: 'A', sourceId: doc.id })).status).toBe(
      404,
    );
    expect((await make(ada.auth, { kind: 'slides', name: 'A', sourceId: 'missing' })).status).toBe(
      404,
    );
    expect((await call('/document-sends/documents', { auth: ada.auth })).status).toBe(404);
    expect((await make(ada.auth, {}, 'PUT')).status).toBe(404);
    expect(
      (await call('/document-sends/other', { method: 'POST', auth: ada.auth, body: {} })).status,
    ).toBe(404);
    expect(doorCalls()).toEqual([]);
    answerDoor(ada.auth, true);
    const failed = await make(ada.auth, { kind: 'slides', name: 'A', sourceId: doc.id });
    expect(failed.status).toBe(503);
    expect(await body(failed)).toMatchObject({ error: 'document_unavailable' });
  });

  it('refuses a source in the Trash', async () => {
    const { ada, doc } = await source();
    expect((await call(`/items/${doc.id}`, { method: 'DELETE', auth: ada.auth })).status).toBe(204);
    answerDoor(ada.auth);
    expect((await make(ada.auth, { kind: 'slides', name: 'A', sourceId: doc.id })).status).toBe(
      404,
    );
  });
});
