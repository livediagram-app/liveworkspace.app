// A picture uploaded for a plan by one route and placed on its cards by another (liveplanner/docs/specs/015-api/
// mcp-server.md §4.5b, Work Tracker 1718): the CLI's upload (`liveplanner image add`, @liveplanner/agent-verbs'
// uploadForPlan as the CLI runs it), then the one MCP's change_with_app_tool → change_cards, through this Worker's own
// entry into liveplanner's real MCP package. One stand-in api behind both keeps the plans' grants as the real one does
// (a grant per plan, recorded by the plan's upload route; `POST /images/grants?p=` answers only those), so a picture
// uploaded for another plan, or only to a gallery, is still refused, by either route.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApiClient } from '@liveworkspace/api-client';
import { issueTokens } from '@liveworkspace/mcp-kit/oauth-tokens';
import { applyItemChanges, readPlanState, uploadForPlan } from '@liveplanner/agent-verbs';
import { APPS, type Binding } from './apps';
import { forgetCatalogues } from './app-client';
import { forgetBearers } from './bearer';
import type { Env } from './env';
import { oneMcp } from './one-mcp';

// liveplanner's tools reach the resvg renderer through ./image-result, which plain node cannot load; nothing here
// draws a picture of a tab.
vi.mock('../../../../liveplanner/apps/mcp/src/image-result', () => ({
  imageResult: () => ({ content: [{ type: 'text', text: 'stub image' }] }),
}));

const worker = oneMcp<Env>((e) => e);
const HOST = 'mcp.liveworkspace.test';
const ACCOUNT = 'lwt_ada';
const PLAN = 'plan-a';
const OTHER = 'plan-b';
const be32 = (n: number) => [(n >>> 24) & 0xff, (n >>> 16) & 0xff, (n >>> 8) & 0xff, n & 0xff];
const png = (seed: number) =>
  new Uint8Array([
    0x89,
    0x50,
    0x4e,
    0x47,
    0x0d,
    0x0a,
    0x1a,
    0x0a,
    ...be32(13),
    0x49,
    0x48,
    0x44,
    0x52,
    ...be32(4),
    ...be32(3),
    8,
    6,
    0,
    0,
    seed,
  ]);

// A card type with a Designs field that holds pictures, and one card of it on each plan.
const WORK = {
  id: 'work',
  label: 'Work Item',
  newTitle: 'New work',
  glyph: 'item',
  color: '#7c3aed',
  fields: ['title', 'f-designs'],
  custom: [{ id: 'f-designs', label: 'Designs', kind: 'image', multiple: true }],
};
const by = { id: 'ada', name: 'Ada', color: '#7c3aed' };

// The stand-in liveplanner api: each person's gallery, each plan's grants and cards, and every write it was asked for.
let gallery: Map<string, { owner: string; bytes: string }>;
let grants: Map<string, Set<string>>;
let fields: Map<string, Record<string, unknown>>;
let writes: { plan: string; body: unknown }[];

async function api(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const path = url.pathname.replace(/^\/api/, '');
  const owner = request.headers.get('Authorization') ?? '';
  const plan = url.searchParams.get('p');
  if (path === '/images' && request.method === 'POST') {
    const bytes = Array.from(new Uint8Array(await request.arrayBuffer())).join();
    let id = [...gallery].find(([, s]) => s.owner === owner && s.bytes === bytes)?.[0];
    const deduped = Boolean(id);
    if (!id) {
      id = `img-${gallery.size + 1}`;
      gallery.set(id, { owner, bytes });
    }
    // The plan's upload route records the grant; the gallery's own (no p) records none.
    if (plan) grants.get(plan)!.add(id);
    const image = { id, contentType: 'image/png', byteSize: 29, width: 4, height: 3, createdAt: 1 };
    return Response.json({ image: { ...image, originalName: 'mock.png' }, deduped });
  }
  if (path === '/images/grants' && request.method === 'POST') {
    const { ids } = await request.json<{ ids: string[] }>();
    const held = ids.filter((id) => grants.get(plan!)!.has(id) && gallery.has(id));
    return Response.json({
      images: held.map((id) => ({ id, name: 'mock.png', size: 29, type: 'image/png' })),
    });
  }
  const cards = /^\/projects\/([^/]+)\/items(?:\/(card-1))?$/.exec(path);
  if (cards) {
    const id = cards[1]!;
    const card = () => ({
      id: 'card-1',
      type: 'work',
      key: 1,
      rank: 'i',
      fields: fields.get(id)!,
      rev: 1,
      createdAt: 0,
      updatedAt: 0,
      createdBy: by,
      updatedBy: by,
    });
    if (!cards[2]) return Response.json({ items: [card()], rev: 1 });
    const body = await request.json<{ set?: Record<string, unknown> }>();
    writes.push({ plan: id, body });
    fields.set(id, { ...fields.get(id)!, ...body.set });
    return Response.json({ item: card() });
  }
  const planOf = /^\/projects\/([^/]+)\/plan$/.exec(path);
  if (planOf) return Response.json({ boards: [], statuses: [], types: [WORK], itemTypesRev: 1 });
  return Response.json({ error: 'not_found' }, { status: 404 });
}
const apiBinding = {
  fetch: (input: RequestInfo, init?: RequestInit) => api(new Request(input, init)),
};

// The CLI: `liveplanner image add <plan> <file>`, which runs uploadForPlan with its own client and door.
const cli = createApiClient({
  baseUrl: 'https://www.liveplanner.test/api',
  fetch: (request) => api(request),
  headers: () => ({ Authorization: `Bearer ${ACCOUNT}` }),
});
const cliUpload = async (plan: string, seed: number) =>
  (await uploadForPlan(cli, plan, { bytes: png(seed), name: 'mock.png' }, 'cli')).id;
// The CLI's `liveplanner item set <plan> '#1' --fields Designs=<id>`: the same change, through the CLI's door.
const cliPlace = async (plan: string, id: string) =>
  applyItemChanges(
    cli,
    plan,
    [{ op: 'set', item: '#1', fields: { Designs: id } }],
    await readPlanState(cli, plan),
    'cli',
  );
// The gallery's own upload, for no plan: the picture is in Ada's gallery and no plan's.
const galleryOnly = async (seed: number) =>
  (
    await (
      await api(
        new Request('https://www.liveplanner.test/api/images', {
          method: 'POST',
          headers: { Authorization: `Bearer ${ACCOUNT}`, 'Content-Type': 'image/png' },
          body: png(seed),
        }),
      )
    ).json<{ image: { id: string } }>()
  ).image.id;

function mockKV(): KVNamespace {
  const m = new Map<string, string>();
  return {
    get: async (k: string, type?: string): Promise<unknown> => {
      const v = m.get(k);
      if (v == null) return null;
      return type === 'json' ? JSON.parse(v) : v;
    },
    put: async (k: string, v: string) => void m.set(k, v),
    delete: async (k: string) => void m.delete(k),
  } as unknown as KVNamespace;
}

const ctx = {
  waitUntil: () => {},
  passThroughOnException: () => {},
  props: {},
} as unknown as ExecutionContext;

let env: Env;

// liveplanner's real MCP package, run as this Worker runs it (app-workers.ts): its own env, its api the stand-in.
async function liveplanner(): Promise<Fetcher> {
  const pkg = (await import('@liveplanner/mcp')).default;
  const appEnv = {
    API: apiBinding,
    OAUTH_KV: env.OAUTH_KV,
    CONSENT_BASE_URL: 'https://www.liveplanner.test',
  };
  return {
    fetch: (input: RequestInfo | URL, init?: RequestInit) =>
      pkg.fetch(new Request(input, init), appEnv, ctx),
    connect: () => {
      throw new Error('no sockets');
    },
  } as unknown as Fetcher;
}

// The other apps list no tools: only liveplanner's are in play.
const quiet = {
  fetch: async (input: RequestInfo, init?: RequestInit) => {
    const { id, method } = await new Request(input, init).json<{ id: number; method: string }>();
    return Response.json({
      jsonrpc: '2.0',
      id,
      result: method === 'tools/list' ? { tools: [] } : {},
    });
  },
} as unknown as Fetcher;

beforeEach(async () => {
  forgetCatalogues();
  forgetBearers();
  gallery = new Map();
  grants = new Map([
    [PLAN, new Set()],
    [OTHER, new Set()],
  ]);
  fields = new Map([
    [PLAN, { title: 'Mocks' }],
    [OTHER, { title: 'Other mocks' }],
  ]);
  writes = [];
  vi.stubGlobal('fetch', async (input: RequestInfo) => {
    throw new Error(`unexpected fetch ${String(input instanceof Request ? input.url : input)}`);
  });
  env = {
    ...(Object.fromEntries(APPS.map((a) => [a.binding, quiet])) as Record<Binding, Fetcher>),
    OAUTH_KV: mockKV(),
  };
  env.LIVEPLANNER = await liveplanner();
});
afterEach(() => vi.unstubAllGlobals());

// change_cards through the one MCP: change_with_app_tool, as a client connected to it calls it.
async function changeCards(plan: string, designs: unknown) {
  const token = (
    await issueTokens(env.OAUTH_KV, {
      aud: `https://${HOST}/mcp`,
      clientId: 'client',
      upstream: ACCOUNT,
    })
  ).access_token;
  const response = await worker.fetch(
    new Request(`https://${HOST}/mcp`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        Accept: 'application/json, text/event-stream',
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
        params: {
          name: 'change_with_app_tool',
          arguments: {
            tool: 'change_cards',
            arguments: {
              projectId: plan,
              changes: [{ op: 'set', item: '#1', fields: { Designs: designs } }],
            },
          },
        },
      }),
    }),
    env,
    ctx,
  );
  const body = await response.json<{
    result: { content: { text: string }[]; isError?: boolean };
  }>();
  return body.result;
}

describe('a picture the CLI uploaded for a plan, placed through the one MCP’s change_cards', () => {
  it('lands on that plan’s card', async () => {
    const id = await cliUpload(PLAN, 1);
    const result = await changeCards(PLAN, { add: [id] });
    expect(result.isError, result.content[0]?.text).not.toBe(true);
    expect(writes).toEqual([{ plan: PLAN, body: { set: { 'f-designs': [id] } } }]);
  });

  it('is refused on another plan’s card, naming the plan and the MCP’s upload tool', async () => {
    const id = await cliUpload(PLAN, 1);
    const result = await changeCards(OTHER, { add: [id] });
    expect(result.isError).toBe(true);
    expect(result.content[0]!.text).toContain(`Picture "${id}" was not uploaded for plan ${OTHER}`);
    // The one MCP says the app's tool by the name its own list gives it.
    expect(result.content[0]!.text).toContain(
      `Upload it for this plan with upload_plan_image (projectId "${OTHER}"), then place the id it answers.`,
    );
    expect(writes).toEqual([]);
  });

  it('refuses a picture only in the gallery, by either route', async () => {
    const id = await galleryOnly(2);
    const mcp = await changeCards(PLAN, { add: [id] });
    expect(mcp.isError).toBe(true);
    expect(mcp.content[0]!.text).toContain(`was not uploaded for plan ${PLAN}`);
    const viaCli = await cliPlace(PLAN, id);
    expect(viaCli.refusal?.message).toContain(
      `Upload it for this plan with: liveplanner image add ${PLAN} <file>`,
    );
    expect(writes).toEqual([]);
  });

  it('is refused through the CLI on another plan too, and placed through it on its own', async () => {
    const id = await cliUpload(PLAN, 1);
    expect((await cliPlace(OTHER, id)).refusal?.message).toContain(
      `was not uploaded for plan ${OTHER}`,
    );
    expect((await cliPlace(PLAN, id)).refusal).toBeUndefined();
    expect(writes).toEqual([{ plan: PLAN, body: { set: { 'f-designs': [id] } } }]);
  });

  it('takes pictures off with a set that keeps fewer, never asking about the ones it keeps', async () => {
    const kept = await cliUpload(PLAN, 1);
    const gone = await cliUpload(PLAN, 2);
    await changeCards(PLAN, { add: [kept, gone] });
    // The grants lapse (the record a plan keeps of an old upload is not what keeps a held picture on a card).
    grants.get(PLAN)!.clear();
    const result = await changeCards(PLAN, { set: [kept] });
    expect(result.isError, result.content[0]?.text).not.toBe(true);
    expect(writes.at(-1)).toEqual({ plan: PLAN, body: { set: { 'f-designs': [kept] } } });
  });
});
