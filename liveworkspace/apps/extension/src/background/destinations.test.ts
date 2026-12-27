import { beforeEach, describe, expect, it, vi } from 'vitest';
import { APP_ITEMS, type AppName } from '@liveworkspace/sites';
import type { Place, SendPayload } from '../shared/places';
import { RpcError } from '../shared/rpc';
import type { Api } from './api';
import {
  bytesOf,
  contentBox,
  createDestinations,
  DESCRIPTION_MAX,
  descriptionOf,
  markdownOf,
  plainOf,
} from './destinations';

type Call = {
  app: AppName;
  path: string;
  init: { method?: string; body?: unknown; raw?: unknown; headers?: Record<string, string> };
};

const PNG = `data:image/png;base64,${btoa('png-bytes')}`;

function sse(...events: object[]) {
  return new Response(events.map((e) => `event: x\ndata: ${JSON.stringify(e)}\n\n`).join(''), {
    status: 200,
    headers: { 'Content-Type': 'text/event-stream' },
  });
}

function setup(answers: Record<string, unknown> = {}, items: Record<string, unknown>[] = []) {
  const calls: Call[] = [];
  const app = vi.fn(async (name: AppName, path: string, init: Call['init'] = {}) => {
    calls.push({ app: name, path, init });
    const key = `${init.method ?? 'GET'} ${path}`;
    const found = Object.entries(answers).find(([k]) => k === key);
    if (!found) throw new RpcError('not_found', `no answer for ${key}`, 404);
    return found[1];
  });
  const index = {
    listItems: vi.fn(async () => ({ items, nextCursor: null })),
    getItem: vi.fn(async (id: string) => ({ item: items.find((i) => i.id === id) })),
  };
  const raw = vi.fn(async () =>
    sse(
      { type: 'delta', text: 'A page about pay. [1]' },
      {
        type: 'done',
        text: 'A page about pay [1]. It says retry.',
        sources: [],
        provider: 'built-in',
        model: 'm',
      },
    ),
  );
  const api = {
    index,
    app,
    raw,
    itemsSegment: (n: AppName) => `${APP_ITEMS[n].apiNoun}s`,
    workspace: () => 'https://www.liveworkspace.app',
  } as unknown as Api;
  return { calls, app, index, raw, d: createDestinations(api) };
}

const payload = (over: Partial<SendPayload> = {}): SendPayload => ({
  title: 'Checkout · Acme',
  url: 'https://acme.example/checkout',
  quote: 'Your bank needs to confirm this payment.',
  note: null,
  summary: null,
  image: null,
  ...over,
});

const item = (id: string, app: AppName, over: Record<string, unknown> = {}) => ({
  id,
  app,
  title: `Item ${id}`,
  access: 'edit',
  ...over,
});

describe('the pieces', () => {
  it('reads a data URL’s bytes', () => {
    expect(new TextDecoder().decode(bytesOf(PNG).bytes)).toBe('png-bytes');
    expect(bytesOf(PNG).type).toBe('image/png');
    expect(new TextDecoder().decode(bytesOf('data:text/plain,hi%20there').bytes)).toBe('hi there');
    expect(() => bytesOf('nope')).toThrow(RpcError);
  });

  it('writes the page as Markdown and as plain text, the link always last', () => {
    const md = markdownOf(
      payload({ note: 'Seen on retry', summary: 'Payments fail.', url: 'https://x.example/a (b)' }),
    );
    expect(md).toEqual([
      '> Your bank needs to confirm this payment.',
      'Seen on retry',
      'Payments fail.',
      '[Checkout · Acme](https://x.example/a%20%28b%29)',
    ]);
    expect(plainOf(payload())).toBe(
      '“Your bank needs to confirm this payment.”\n\nCheckout · Acme\nhttps://acme.example/checkout',
    );
  });

  it('finds a canvas’s right edge and top, or none', () => {
    expect(
      contentBox([
        { x: 0, y: 40, width: 100, height: 20 },
        { x: 300, y: 10, width: 50 },
        { points: [] },
      ]),
    ).toEqual({ right: 350, top: 10 });
    expect(contentBox([])).toBeNull();
  });
});

describe('places', () => {
  it('lists a plan’s columns, leaving out what the person can only view', async () => {
    const { d, index } = setup(
      {
        'GET /projects/p1/plan': {
          boards: [
            {
              tabId: 't1',
              title: 'Board',
              types: null,
              columns: [
                { status: 'todo', name: 'To do' },
                { status: 'doing', name: 'Doing' },
              ],
            },
            { tabId: 't2', title: 'Retired', types: [], columns: [{ status: 'x', name: 'X' }] },
          ],
          types: [{ id: 'card' }],
        },
      },
      [
        item('p1', 'liveplanner', { title: 'Q1 Launch' }),
        item('p2', 'liveplanner', { access: 'view' }),
      ],
    );
    const places = await d.places({ kind: 'card' });
    expect(index.listItems).toHaveBeenCalledWith({
      view: 'recent',
      q: undefined,
      app: 'liveplanner',
      limit: 6,
    });
    expect(places).toEqual([
      {
        kind: 'card',
        itemId: 'p1',
        title: 'Q1 Launch',
        part: 't1\ntodo\ncard',
        partName: 'Board › To do',
      },
      {
        kind: 'card',
        itemId: 'p1',
        title: 'Q1 Launch',
        part: 't1\ndoing\ncard',
        partName: 'Board › Doing',
      },
    ]);
  });

  it('searches with q, names one item with itemId, and lists pages and tabs', async () => {
    const { d, index } = setup(
      {
        'GET /documents/kb/pages': {
          pages: [
            { tab: 'pg1', title: 'On-call' },
            { tab: 'f', title: 'file', kind: 'connected' },
          ],
        },
        'GET /documents/d1': {
          document: {
            tabs: [
              { id: 'c', name: 'Q1', connection: { id: 'x', app: 'liveplanner', itemId: 'p' } },
              { id: 't1', name: 'Flow' },
            ],
          },
        },
        'GET /designs/s1': { design: { tabs: [{ id: 'a', name: '' }] } },
      },
      [item('kb', 'liveknowledge'), item('d1', 'livediagram'), item('s1', 'livedesign')],
    );
    expect(await d.places({ kind: 'knowledge', q: ' on ' })).toEqual([
      { kind: 'knowledge', itemId: 'kb', title: 'Item kb', part: 'pg1', partName: 'On-call' },
    ]);
    expect(index.listItems).toHaveBeenCalledWith({
      view: 'all',
      q: 'on',
      app: 'liveknowledge',
      limit: 6,
    });
    expect(await d.places({ kind: 'diagram', itemId: 'd1' })).toEqual([
      { kind: 'diagram', itemId: 'd1', title: 'Item d1', part: 't1', partName: 'Flow' },
    ]);
    expect(index.getItem).toHaveBeenCalledWith('d1');
    expect(await d.places({ kind: 'design' })).toEqual([
      { kind: 'design', itemId: 's1', title: 'Item s1', part: 'a', partName: 'Untitled' },
    ]);
  });

  it('leaves out an item whose parts can’t be read', async () => {
    const { d } = setup({}, [item('d9', 'livedocuments')]);
    expect(await d.places({ kind: 'doc' })).toEqual([]);
  });
});

describe('send and undo', () => {
  const card: Place = {
    kind: 'card',
    itemId: 'p1',
    title: 'Q1 Launch',
    part: 't1\ntodo\ncard',
    partName: 'To do',
  };

  it('makes a card in the column with the picture uploaded for the plan, and deletes it on Undo', async () => {
    const { d, calls } = setup({
      'POST /images?p=p1': {
        image: { id: 'img1', contentType: 'image/png', byteSize: 9, width: 800, height: 400 },
      },
      'POST /projects/p1/items': { item: { id: 'c1' } },
      'DELETE /projects/p1/items/c1': undefined,
    });
    const result = await d.send({
      place: card,
      payload: payload({ image: { dataUrl: PNG, width: 800, height: 400 } }),
    });
    expect(calls[0]).toMatchObject({
      app: 'liveplanner',
      path: '/images?p=p1',
      init: {
        method: 'POST',
        headers: {
          'Content-Type': 'image/png',
          'X-Image-Width': '800',
          'X-Image-Height': '400',
          'X-Image-Original-Name': encodeURIComponent('Checkout · Acme.png'),
        },
      },
    });
    expect(new TextDecoder().decode(calls[0]!.init.raw as Uint8Array)).toBe('png-bytes');
    expect(calls[1]).toEqual({
      app: 'liveplanner',
      path: '/projects/p1/items',
      init: {
        method: 'POST',
        body: {
          type: 'card',
          fields: {
            title: 'Checkout · Acme',
            description:
              '“Your bank needs to confirm this payment.”\n\nCheckout · Acme\nhttps://acme.example/checkout',
            attachments: [
              { id: 'img1', name: 'Checkout · Acme.png', size: 9, type: 'image/png', cover: true },
            ],
          },
          place: { status: 'todo' },
        },
      },
    });
    expect(result).toMatchObject({
      label: 'Q1 Launch › To do',
      undo: { kind: 'card', planId: 'p1', cardId: 'c1' },
    });
    expect(result.link).toMatch(/p1#t=t1&item=c1$/);
    await d.undoSend({ place: card, undo: result.undo });
    expect(calls[2]).toMatchObject({ path: '/projects/p1/items/c1', init: { method: 'DELETE' } });
  });

  it('cuts a long selection to what a card’s description holds, keeping the note and the link', async () => {
    const { d, calls } = setup({ 'POST /projects/p1/items': { item: { id: 'c1' } } });
    const long = payload({ quote: 'word '.repeat(4000), note: 'Read this' });
    await d.send({ place: card, payload: long });
    const { description } = (calls[0]!.init.body as { fields: { description: string } }).fields;
    expect(description.length).toBeLessThanOrEqual(DESCRIPTION_MAX);
    expect(description.length).toBeGreaterThan(DESCRIPTION_MAX - 10);
    expect(description).toMatch(
      /…”\n\nRead this\n\nCheckout · Acme\nhttps:\/\/acme\.example\/checkout$/,
    );
    expect(descriptionOf(payload())).toBe(plainOf(payload()));
  });

  it('refuses a card with no column', async () => {
    const { d } = setup();
    await expect(d.send({ place: { ...card, part: null }, payload: payload() })).rejects.toThrow(
      'Pick a column',
    );
  });

  it('appends a section to a knowledgebase page, the picture where [picture] is, and reverts its changeset', async () => {
    const { d, calls } = setup({
      'POST /images': {
        image: { id: 'img2', contentType: 'image/png', byteSize: 9, width: 640, height: 320 },
      },
      'PUT /documents/kb/pages/pg1': { tab: { id: 'pg1', rev: 4 }, changesetId: 'cs_k' },
      'POST /documents/kb/changesets/cs_k/revert': {},
    });
    const place: Place = {
      kind: 'knowledge',
      itemId: 'kb',
      title: 'Handbook',
      part: 'pg1',
      partName: 'On-call',
    };
    const result = await d.send({
      place,
      payload: payload({
        image: { dataUrl: PNG, width: 640, height: 320 },
        summary: 'It fails on retry.',
      }),
    });
    expect(calls[1]).toEqual({
      app: 'liveknowledge',
      path: '/documents/kb/pages/pg1',
      init: {
        method: 'PUT',
        body: {
          markdown:
            '## Checkout · Acme\n\n[picture]\n\n> Your bank needs to confirm this payment.\n\nIt fails on retry.\n\n[Checkout · Acme](https://acme.example/checkout)',
          mode: 'append',
          picture: { imageId: 'img2', width: 640, height: 320, alt: 'Checkout · Acme' },
        },
      },
    });
    expect(result.label).toBe('Handbook › On-call');
    expect(result.link).toMatch(/kb#t=pg1$/);
    await d.undoSend({ place, undo: result.undo });
    expect(calls[2]).toMatchObject({
      app: 'liveknowledge',
      path: '/documents/kb/changesets/cs_k/revert',
      init: { method: 'POST' },
    });
  });

  it('puts a picture right of a diagram’s content with a note under it, and reverts it', async () => {
    const { d, calls } = setup({
      'POST /images': {
        image: { id: 'img3', contentType: 'image/png', byteSize: 9, width: 960, height: 480 },
      },
      'GET /documents/d1/tabs/t1': { tab: { elements: [{ x: 0, y: 10, width: 100, height: 50 }] } },
      'POST /documents/d1/tabs/t1/changesets': { changeset: { id: 'cs_d' } },
      'POST /documents/d1/changesets/cs_d/revert': {},
    });
    const place: Place = {
      kind: 'diagram',
      itemId: 'd1',
      title: 'Checkout Flow',
      part: 't1',
      partName: 'Flow',
    };
    const result = await d.send({
      place,
      payload: payload({ image: { dataUrl: PNG, width: 960, height: 480 } }),
    });
    const cs = calls.find((c) => c.path.endsWith('/changesets'))!;
    const ops = (cs.init.body as { operations: Record<string, unknown>[]; summary: string })
      .operations;
    const id = (ops[0]!.element as { id: string }).id;
    expect(id).toMatch(/^clip-[a-z0-9]{6}$/);
    expect(ops).toEqual([
      {
        op: 'add',
        element: {
          id,
          type: 'image',
          x: 180,
          y: 10,
          width: 480,
          height: 240,
          imageId: 'img3',
          naturalWidth: 960,
          naturalHeight: 480,
          alt: 'Checkout · Acme',
          aspectLocked: true,
        },
      },
      {
        op: 'add',
        kind: 'sticky',
        fields: { label: plainOf(payload()) },
        place: { rel: 'below', ref: id, gap: 24 },
      },
    ]);
    expect((cs.init.body as { summary: string }).summary).toBe('From the browser');
    await d.undoSend({ place, undo: result.undo });
    expect(calls.at(-1)).toMatchObject({
      app: 'livediagram',
      path: '/documents/d1/changesets/cs_d/revert',
    });
  });

  it('adds a note alone to a design’s first tab when nothing but words was sent', async () => {
    const { d, calls } = setup({
      'GET /designs/s1': { design: { tabs: [{ id: 'a', name: 'Home' }] } },
      'POST /designs/s1/tabs/a/changesets': { changeset: null },
    });
    const result = await d.send({
      place: { kind: 'design', itemId: 's1', title: 'Site', part: null, partName: null },
      payload: payload(),
    });
    expect((calls[1]!.init.body as { operations: unknown[] }).operations).toEqual([
      { op: 'add', kind: 'sticky', fields: { label: plainOf(payload()) } },
    ]);
    expect(result).toMatchObject({ label: 'Site', undo: null });
  });

  it('appends a quote and the link to a doc’s article', async () => {
    const { d, calls } = setup({ 'POST /documents/x/tabs/t/pages': { changesetId: 'cs_x' } });
    const result = await d.send({
      place: { kind: 'doc', itemId: 'x', title: 'Notes', part: 't', partName: 'Article' },
      payload: payload(),
    });
    expect(calls[0]!.init.body).toEqual({
      article: {
        markdown:
          '> Your bank needs to confirm this payment.\n\n[Checkout · Acme](https://acme.example/checkout)',
        mode: 'append',
      },
    });
    expect(result.undo).toEqual({
      kind: 'changeset',
      app: 'livedocuments',
      itemId: 'x',
      changesetId: 'cs_x',
    });
  });

  it('refuses an undo it did not make, and a send with no link', async () => {
    const { d } = setup();
    await expect(d.undoSend({ place: card, undo: { kind: 'nope' } })).rejects.toMatchObject({
      code: 'refused',
    });
    await expect(
      d.undoSend({
        place: card,
        undo: { kind: 'changeset', app: 'evil', itemId: 'a', changesetId: 'b' },
      }),
    ).rejects.toMatchObject({ code: 'refused' });
    await expect(d.send({ place: card, payload: payload({ url: '' }) })).rejects.toThrow(
      'Nothing to send',
    );
  });
});

describe('summarise', () => {
  let s: ReturnType<typeof setup>;
  beforeEach(() => {
    s = setup();
  });

  it('asks the platform’s Ask AI about the page and takes the citations out', async () => {
    expect(
      await s.d.summarise({ title: 'Pay', url: 'https://a.example', text: 'Payment text' }),
    ).toBe('A page about pay. It says retry.');
    const [url, init] = s.raw.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toMatch(/\/api\/ask$/);
    const body = JSON.parse(init.body as string) as {
      question: string;
      passages: { id: string; text: string; kind: string }[];
    };
    expect(body.passages).toEqual([
      expect.objectContaining({ id: 'page-1', text: 'Payment text', kind: 'Web Page' }),
    ]);
  });

  it('is refused when no AI answers', async () => {
    s.raw.mockResolvedValueOnce(
      new Response(JSON.stringify({ error: 'ask_unavailable', message: 'No AI here' }), {
        status: 503,
      }),
    );
    await expect(s.d.summarise({ title: 'a', url: 'b', text: 'c' })).rejects.toMatchObject({
      code: 'refused',
      message: 'No AI here',
    });
    s.raw.mockResolvedValueOnce(sse({ type: 'error', kind: 'x', message: 'Limit reached' }));
    await expect(s.d.summarise({ title: 'a', url: 'b', text: 'c' })).rejects.toMatchObject({
      code: 'refused',
      message: 'Limit reached',
    });
  });
});
