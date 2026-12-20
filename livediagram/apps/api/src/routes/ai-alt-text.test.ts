import { afterEach, describe, expect, it, vi } from 'vitest';
import { captureTelemetry, TELEMETRY_ON } from '@liveworkspace/telemetry/testing';
import type { TelemetryWireEvent } from '@liveworkspace/telemetry';
import { ALT_PICTURE_MAX_BYTES, type AiAltTextResponse } from '@livediagram/api-schema';
import type { Element } from '@livediagram/document';
import { accountsServiceFor } from '../test-accounts-service';
import { sqliteD1, testShareLink, type SqliteD1 } from '../test-sqlite-d1';
import type { Env } from '../types';
import { handleDocuments } from './documents';
import { altTextRequest, jpegOf } from './ai-alt-text';
import { makeTestRouteContext } from './test-route-context';

// Diagram Check's Write with AI end to end on real SQLite (docs/specs/008-canvas/diagram-check.md "Alt text"): who is
// answered, a picture and the tab described by a scripted built-in AI, nothing written, and every refusal.

const keyFor = vi.hoisted(() => vi.fn<(...args: unknown[]) => Promise<unknown>>(async () => null));
vi.mock('@liveworkspace/auth-client/ai-key', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@liveworkspace/auth-client/ai-key')>()),
  personAiKey: keyFor,
}));

const spent = vi.hoisted(() => ({ n: 0, cap: Infinity }));
vi.mock('@liveworkspace/ask/server', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@liveworkspace/ask/server')>()),
  spendAsk: vi.fn(async () => {
    spent.n += 1;
    return spent.n <= spent.cap;
  }),
}));

const OWNER = 'user_owner';
const PICTURE = 'data:image/jpeg;base64,/9j/4AAQSkZJRg==';
const box = (id: string, label = id): Element => ({
  id,
  type: 'shape',
  shape: 'square',
  x: 0,
  y: 0,
  width: 160,
  height: 64,
  label,
});

const pending: Promise<unknown>[] = [];
let sent: TelemetryWireEvent[] = [];
type Who = { owner?: string; account?: boolean; token?: boolean; headers?: Record<string, string> };

function call(db: SqliteD1, path: string, body?: unknown, who: Who = {}, method = 'POST') {
  const owner = who.owner ?? OWNER;
  const account = who.account ?? true;
  return handleDocuments(
    makeTestRouteContext(method, path, {
      env: db.env,
      owner,
      accountUserId: account && !who.token ? owner : null,
      verifiedUserId: account ? owner : null,
      body,
      headers: who.headers,
      token: who.token ? { id: 'tok_1' } : null,
      waitUntil: (p) => void pending.push(p),
    }),
  );
}

async function setUp(elements: Element[] = [box('a', 'Orders')], reply = '"A flow of orders."') {
  sent = captureTelemetry();
  const asked: { messages: { role: string; content: unknown }[] }[] = [];
  const db = sqliteD1({
    DOCUMENT_ROOM: {
      idFromName: (name: string) => name,
      get: () => ({ fetch: async () => new Response(null, { status: 204 }) }),
    },
    AI: {
      run: async (_model: string, input: { messages: { role: string; content: unknown }[] }) => {
        asked.push(input);
        return { response: reply };
      },
    },
    ...TELEMETRY_ON,
  } as unknown as Partial<Env>);
  const accounts = accountsServiceFor(db.env);
  accounts.accounts.set(OWNER, { name: 'Webber', email: null });
  const created = await call(db, '/api/documents', {
    id: 'D',
    name: 'Board',
    tabs: [{ id: 't1', name: 'Board', elements }],
  });
  expect(created.status).toBe(201);
  return { db, asked };
}

const write = (db: SqliteD1, body: unknown, who: Who = {}, method = 'POST') =>
  call(db, '/api/documents/D/tabs/t1/ai-alt-text', body, who, method);
const quiet = () => {
  vi.spyOn(console, 'info').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
};

afterEach(async () => {
  await Promise.all(pending.splice(0));
  vi.restoreAllMocks();
  spent.n = 0;
  spent.cap = Infinity;
  keyFor.mockReset();
  keyFor.mockResolvedValue(null);
});

describe('POST …/ai-alt-text', () => {
  it('describes the tab from its outline on built-in AI, writing nothing and logging no words', async () => {
    quiet();
    const { db, asked } = await setUp();
    const res = await write(db, { target: 'tab' });
    expect(res.status).toBe(200);
    expect(await res.json<AiAltTextResponse>()).toEqual({
      text: 'A flow of orders.',
      provider: 'built-in',
    });
    expect(JSON.stringify(asked[0]!.messages)).toContain('Orders');
    expect(spent.n).toBe(1);
    await Promise.all(pending.splice(0));
    expect(sent.map((e) => `${e.category}·${e.action}·${e.type}`)).toContain(
      'UI·Ran·DiagramCheckAltTextAi',
    );
    expect(console.info).toHaveBeenCalledWith(
      '[alt-text] written',
      expect.objectContaining({ answer: 'written', target: 'tab', provider: 'built-in' }),
    );
    expect(JSON.stringify((console.info as ReturnType<typeof vi.fn>).mock.calls)).not.toContain(
      'flow of orders',
    );
  });

  it('describes a picture sent as a JPEG', async () => {
    quiet();
    const { db, asked } = await setUp();
    const res = await write(db, { target: 'image', picture: PICTURE });
    expect(res.status).toBe(200);
    expect(JSON.stringify(asked[0]!.messages)).not.toContain('outline');
  });

  it('refuses a picture that is not a small JPEG data URL', async () => {
    quiet();
    const { db, asked } = await setUp();
    for (const picture of [
      undefined,
      'data:image/png;base64,AAAA',
      'data:image/jpeg;base64,AA*A',
      `data:image/jpeg;base64,${'A'.repeat(Math.ceil((ALT_PICTURE_MAX_BYTES * 4) / 3) + 8)}`,
    ]) {
      const res = await write(db, { target: 'image', picture });
      expect(res.status).toBe(400);
      expect((await res.json<{ error: string }>()).error).toBe('alt_text_invalid');
    }
    expect((await write(db, { target: 'nothing' })).status).toBe(400);
    expect(asked).toHaveLength(0);
  });

  it('refuses an empty tab, a guest, a token, a Viewer and another verb', async () => {
    quiet();
    const { db } = await setUp([]);
    expect((await write(db, { target: 'tab' })).status).toBe(422);
    const guest = await write(db, { target: 'tab' }, { account: false });
    expect([401, 403]).toContain(guest.status);
    const token = await write(db, { target: 'tab' }, { token: true });
    expect((await token.json<{ error: string }>()).error).toBe('alt_text_forbidden');
    testShareLink(db, 'D', 'VIEWCODE', 'view');
    testShareLink(db, 'D', 'PARTCODE', 'participate');
    for (const code of ['VIEWCODE', 'PARTCODE']) {
      const res = await write(
        db,
        { target: 'tab' },
        { owner: 'user_viewer', headers: { 'X-Share-Code': code } },
      );
      expect(res.status).toBe(403);
    }
    expect((await write(db, undefined, {}, 'GET')).status).toBe(405);
  });

  it('refuses a one-tab Editor link, and answers an Editor link to the whole canvas', async () => {
    quiet();
    const { db, asked } = await setUp();
    testShareLink(db, 'D', 'TABEDIT', 'edit', 't1');
    testShareLink(db, 'D', 'EDITCODE', 'edit');
    const editor = (code: string) => ({ owner: 'user_editor', headers: { 'X-Share-Code': code } });
    const oneTab = await write(db, { target: 'tab' }, editor('TABEDIT'));
    expect(oneTab.status).toBe(403);
    expect((await oneTab.json<{ error: string }>()).error).toBe('forbidden');
    expect(asked).toHaveLength(0);
    expect(spent.n).toBe(0);
    const whole = await write(db, { target: 'tab' }, editor('EDITCODE'));
    expect(whole.status).toBe(200);
    expect((await whole.json<AiAltTextResponse>()).text).toBe('A flow of orders.');
  });

  it('says when the AI answers nothing usable', async () => {
    quiet();
    const { db } = await setUp([box('a')], '   ');
    const res = await write(db, { target: 'tab' });
    expect(res.status).toBe(502);
    expect((await res.json<{ error: string }>()).error).toBe('alt_text_failed');
  });

  it("answers today's limit from Ask's count", async () => {
    quiet();
    spent.cap = 0;
    const { db } = await setUp();
    const res = await write(db, { target: 'tab' });
    expect(res.status).toBe(429);
    expect((await res.json<{ error: string }>()).error).toBe('alt_text_built_in_limit');
  });

  it('refuses a body it cannot read', async () => {
    quiet();
    const { db } = await setUp();
    const res = await write(db, 'not json');
    expect(res.status).toBe(400);
  });
});

describe('jpegOf and altTextRequest', () => {
  it('reads only a JPEG data URL of base64', () => {
    expect(jpegOf(PICTURE)).toBe('/9j/4AAQSkZJRg==');
    expect(jpegOf(42)).toBeNull();
    expect(jpegOf('data:image/jpeg;base64,')).toBeNull();
    expect(jpegOf('data:image/jpeg;base64,AAA')).toBeNull();
    expect(jpegOf('data:image/jpeg;base64,A=AA')).toBeNull();
  });

  it('asks with the picture, or with the outline', () => {
    const picture = altTextRequest({ picture: 'AAAA' });
    expect(picture.messages[0]!.content).toEqual([
      { type: 'image', mediaType: 'image/jpeg', data: 'AAAA' },
      { type: 'text', text: 'Write the alt text for this picture.' },
    ]);
    expect(altTextRequest({ outline: 'a: Orders' }).messages[0]!.content).toContain('a: Orders');
    expect(picture.maxTokens).toBe(300);
  });
});
