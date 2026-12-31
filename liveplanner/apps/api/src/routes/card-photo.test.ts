import { answerEvents, fakeFetch, streamResponse } from '@liveworkspace/ai/testing';
import type { KeyAnswer } from '@liveworkspace/ai';
import { BUILT_IN_VISION_MODEL } from '@liveworkspace/ai';
import { ASK_BUILT_IN_PER_PERSON_PER_DAY } from '@liveworkspace/ask';
import { askCountName, spendAskIn } from '@liveworkspace/ask/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CARD_PHOTO_AI_MAX_BYTES,
  CARD_PHOTO_BODY_MAX,
  CARD_PHOTO_WORDS,
  type ItemTypeCatalogue,
} from '@liveplanner/items';
import type { CardPhotoResponse } from '@liveplanner/api-schema';
import type { PlanGrant } from '../index-service';
import type { AutomationsAi, Env } from '../types';
import { handleCardPhoto } from './card-photo';
import { makeTestRouteContext } from './test-route-context';

// Add from Photo's read (docs/specs/026-plan/card-from-photo.md "The read"), Workers AI a stand-in binding, the plan's
// room a stand-in holding a catalogue and labels: who may read, what the model is sent (the type from the plan, never
// the body; the photo as a picture), Ask's count and credit, the second ask, an unreadable photo, and that nothing of
// the photo, the type or the reply is logged. No network.
const keyFor = vi.hoisted(() => vi.fn(async (..._args: unknown[]): Promise<unknown> => null));
vi.mock('@liveworkspace/auth-client/ai-key', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@liveworkspace/auth-client/ai-key')>()),
  personAiKey: keyFor,
}));
const grantNow = vi.hoisted(() => ({ value: null as unknown }));
vi.mock('./plan-grant', () => ({
  resolvePlanGrant: vi.fn(async () => grantNow.value),
}));
const pro = vi.hoisted(() => ({ on: false, refusal: null as unknown }));
vi.mock('@liveworkspace/ask/server', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@liveworkspace/ask/server')>()),
  askCreditsOf: (opts: { grant: (id: string) => unknown }) =>
    pro.on ? { grant: opts.grant, payer: opts.grant('p1') } : null,
  builtInPayer: async (door: unknown) =>
    door ? { scope: 'p:p1', theirs: true, others: null } : null,
  chargePayer: async () => pro.refusal,
}));
// The plan's room: its catalogue and the labels its cards use.
const plan = vi.hoisted(() => ({
  itemTypes: null as unknown,
  labels: [] as string[],
  labelReads: 0,
}));
vi.mock('../plan-client', () => ({
  planRoom: () => ({
    outline: async () => ({ itemTypes: plan.itemTypes }),
    labels: async () => {
      plan.labelReads += 1;
      return plan.labels;
    },
  }),
}));
const events: string[] = [];
vi.mock('../server-telemetry', () => ({
  reportServerEvent: async (_env: unknown, category: string, action: string, type: string) =>
    void events.push(`${category}·${action}·${type}`),
}));

const CATALOGUE: ItemTypeCatalogue = {
  version: 1,
  types: [
    {
      id: 'fix',
      label: 'Fix',
      newTitle: 'New fix',
      glyph: 'item',
      color: '#2563eb',
      fields: ['title', 'description', 'labels', 'assignee', 'f-tag', 'f-damaged'],
      custom: [
        { id: 'f-tag', label: 'Asset Tag', kind: 'text' },
        { id: 'f-damaged', label: 'Damaged', kind: 'checkbox' },
      ],
    },
  ],
} as unknown as ItemTypeCatalogue;

type Call = { model: string; inputs: Record<string, unknown> };
let calls: Call[];
let replies: unknown[];
const run: AutomationsAi['run'] = (model, inputs) => {
  calls.push({ model, inputs });
  const next = replies.length > 1 ? replies.shift() : replies[0];
  return next instanceof Error ? Promise.reject(next) : Promise.resolve({ response: next });
};
type Sent = {
  role: string;
  content: string | { type: string; text?: string; image_url?: { url: string } }[];
};
const messages = (i = 0) => calls[i]!.inputs['messages'] as Sent[];

const IMAGE = `data:image/jpeg;base64,${'QUJD'.repeat(10)}`;
const CHAIR = {
  card: {
    title: 'Office chair, left armrest snapped off',
    description: 'Black mesh chair. Asset sticker reads LW-0482.',
    labels: ['Furniture', 'Repair'],
    fields: { 'Asset Tag': 'LW-0482', Damaged: true, Assignee: 'Sam' },
  },
};
const BODY = { projectId: 'p1', typeId: 'fix', column: 'To Do', image: IMAGE, teamId: 'team_9' };
const grantOf = (level: 'edit' | 'participate' | 'view', trashed = false): PlanGrant => ({
  item: 'p1',
  level,
  tab: null,
  sub: 'user_a',
  team: 'team_1',
  exp: 9_999_999_999,
  shareCode: null,
  token: 'signed',
  ...(trashed ? { trashed: true } : {}),
});

let stores: Map<string, Map<string, unknown>>;
let env: Env;
let waits: Promise<unknown>[];
let logs: unknown[][];
beforeEach(() => {
  keyFor.mockReset();
  keyFor.mockResolvedValue(null);
  pro.on = false;
  pro.refusal = null;
  plan.itemTypes = CATALOGUE;
  plan.labels = ['Furniture', 'Kitchen'];
  plan.labelReads = 0;
  vi.unstubAllGlobals();
  calls = [];
  replies = [CHAIR];
  events.length = 0;
  waits = [];
  logs = [];
  vi.spyOn(console, 'info').mockImplementation((...args) => void logs.push(args));
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  stores = new Map();
  const ns = {
    idFromName: (name: string) => name,
    get: (name: string) => {
      const map = stores.get(name) ?? new Map<string, unknown>();
      stores.set(name, map);
      const storage = {
        get: async <T>(k: string) => map.get(k) as T | undefined,
        put: async <T>(k: string, v: T) => void map.set(k, v),
      };
      return { spendAsk: (day: string, cap: number) => spendAskIn(storage, day, cap) };
    },
  };
  env = { AI: { run }, PLAN_ROOM: ns } as unknown as Env;
});
afterEach(() => vi.restoreAllMocks());

type Who = 'account' | 'guest' | 'nobody';
const read = async (
  body: unknown = BODY,
  opts: { who?: Who; grant?: PlanGrant | null; rawBody?: string } = {},
) => {
  const who = opts.who ?? 'account';
  grantNow.value = opts.grant === undefined ? grantOf('edit') : opts.grant;
  const identity =
    who === 'account'
      ? { owner: 'user_a', accountUserId: 'user_a' }
      : who === 'guest'
        ? { owner: 'guest_1' }
        : {};
  const res = await handleCardPhoto(
    makeTestRouteContext('POST', '/api/card-photo', {
      ...identity,
      ...(opts.rawBody !== undefined ? { rawBody: opts.rawBody } : { body }),
      env,
      waitUntil: (p) => void waits.push(p),
    }),
  );
  await Promise.all(waits);
  return res;
};
const error = (res: Response) => res.json<{ error: string; message: string }>();

describe('who may read a photo', () => {
  it('refuses a guest (403) and asks someone with no identity to sign in (401), asking nothing', async () => {
    const guest = await read(BODY, { who: 'guest' });
    expect(guest.status).toBe(403);
    expect(await error(guest)).toEqual({
      error: 'card_photo_needs_account',
      message: CARD_PHOTO_WORDS.needsAccount,
    });
    expect((await read(BODY, { who: 'nobody' })).status).toBe(401);
    expect(calls).toEqual([]);
    expect(stores.size).toBe(0);
  });

  it('refuses no access, a plan in the Trash and a Viewer, by the grant; serves a Participant', async () => {
    for (const grant of [null, grantOf('edit', true)]) {
      const res = await read(BODY, { grant });
      expect(res.status).toBe(403);
      expect((await error(res)).error).toBe('card_photo_no_access');
    }
    const viewer = await read(BODY, { grant: grantOf('view') });
    expect(viewer.status).toBe(403);
    expect(await error(viewer)).toEqual({
      error: 'card_photo_not_allowed',
      message: CARD_PHOTO_WORDS.viewer,
    });
    expect(calls).toEqual([]);
    expect((await read(BODY, { grant: grantOf('participate') })).status).toBe(200);
    // The key asked for is the plan's space's, by the grant, never the team the page named.
    expect(keyFor.mock.calls.at(-1)![2]).toBe('team_1');
  });

  it('answers only POST /api/card-photo', async () => {
    const get = await handleCardPhoto(
      makeTestRouteContext('GET', '/api/card-photo', { accountUserId: 'user_a', env }),
    );
    expect(get.status).toBe(405);
    const deeper = await handleCardPhoto(
      makeTestRouteContext('POST', '/api/card-photo/x', { accountUserId: 'user_a', env }),
    );
    expect(deeper.status).toBe(404);
  });

  it('refuses a person with No AI on (403 ai_off), even with built-in AI picked', async () => {
    keyFor.mockResolvedValue({ status: 'off' } satisfies KeyAnswer);
    for (const body of [BODY, { ...BODY, ai: 'built-in' }]) {
      const res = await read(body);
      expect(res.status).toBe(403);
      expect((await error(res)).error).toBe('ai_off');
    }
    expect(calls).toEqual([]);
  });
});

describe('the body', () => {
  it('refuses one that is not JSON, misses a field, or names a type the plan lacks (400)', async () => {
    for (const res of [
      await read(undefined, { rawBody: 'nope' }),
      await read({ ...BODY, typeId: '' }),
      await read({ ...BODY, column: 4 }),
      await read({ ...BODY, typeId: 'not-a-type' }),
    ]) {
      expect(res.status).toBe(400);
      expect(await error(res)).toEqual({
        error: 'card_photo_invalid',
        message: CARD_PHOTO_WORDS.invalid,
      });
    }
    expect(calls).toEqual([]);
  });

  it('refuses a body or a photo over its bound, and a photo that is not a JPEG data URL (413)', async () => {
    const big = `data:image/jpeg;base64,${'A'.repeat(Math.ceil((CARD_PHOTO_AI_MAX_BYTES + 4) / 3) * 4)}`;
    for (const res of [
      await read({ ...BODY, image: big }),
      await read({ ...BODY, image: 'data:image/png;base64,QUJD' }),
      await read(undefined, { rawBody: 'x'.repeat(CARD_PHOTO_BODY_MAX + 1) }),
    ]) {
      expect(res.status).toBe(413);
      expect((await error(res)).error).toBe('card_photo_too_large');
    }
    expect(calls).toEqual([]);
  });
});

describe('a read', () => {
  it('sends the type from the plan, its labels and the photo as a picture to the vision model', async () => {
    const res = await read({ ...BODY, typeId: 'fix' });
    expect(res.status).toBe(200);
    expect(await res.json<CardPhotoResponse>()).toEqual({
      card: {
        title: 'Office chair, left armrest snapped off',
        description: 'Black mesh chair. Asset sticker reads LW-0482.',
        labels: ['Furniture', 'Repair'],
        fields: { 'f-tag': 'LW-0482', 'f-damaged': true },
      },
      // The Assignee is never filled: dropped.
      dropped: 1,
      provider: 'built-in',
    });
    expect(calls[0]!.model).toBe(BUILT_IN_VISION_MODEL);
    const user = messages()[1]!.content as {
      type: string;
      text?: string;
      image_url?: { url: string };
    }[];
    expect(JSON.parse(user[0]!.text!)).toEqual({
      typeName: 'Fix',
      column: 'To Do',
      fields: [
        { name: 'Asset Tag', kind: 'text' },
        { name: 'Damaged', kind: 'checkbox' },
      ],
      labels: ['Furniture', 'Kitchen'],
    });
    expect(user[1]).toEqual({ type: 'image_url', image_url: { url: IMAGE } });
    expect(events).toEqual(['Plan·Ran·CardFromPhoto']);
    // Only counts and the answer are logged: never the photo, the type's fields or the reply.
    expect(logs).toContainEqual([
      '[card-photo] read',
      expect.objectContaining({ answer: 'card', source: 'built-in', asks: 1, kept: 5, dropped: 1 }),
    ]);
    const logged = JSON.stringify(logs);
    for (const secret of ['QUJD', 'LW-0482', 'Asset Tag', 'Office chair'])
      expect(logged).not.toContain(secret);
  });

  it('reads no labels for a type without them', async () => {
    plan.itemTypes = {
      version: 1,
      types: [{ ...CATALOGUE.types[0]!, fields: ['title', 'description'], custom: [] }],
    };
    const res = await read();
    expect(res.status).toBe(200);
    expect(plan.labelReads).toBe(0);
    const user = messages()[1]!.content as { text?: string }[];
    expect((JSON.parse(user[0]!.text!) as Record<string, unknown>)['labels']).toBeUndefined();
  });

  it('answers an unreadable photo with its reason, asking once', async () => {
    replies = [{ unreadable: 'blurry' }];
    const res = await read();
    expect(await res.json<CardPhotoResponse>()).toEqual({
      unreadable: 'blurry',
      provider: 'built-in',
    });
    expect(calls).toHaveLength(1);
    expect(logs).toContainEqual([
      '[card-photo] read',
      expect.objectContaining({ answer: 'unreadable', reason: 'blurry' }),
    ]);
  });

  it('asks once more with the check’s words when the reply doesn’t read, then gives up in fixed words', async () => {
    replies = ['not json', { card: { title: '' } }];
    const res = await read();
    expect(res.status).toBe(422);
    expect(await error(res)).toEqual({
      error: 'card_photo_unreadable',
      message: CARD_PHOTO_WORDS.failed,
    });
    expect(calls).toHaveLength(2);
    const second = messages(1)[1]!.content as { text?: string }[];
    expect((JSON.parse(second[0]!.text!) as Record<string, unknown>)['previous']).toEqual({
      refused: 'reply: the reply must be one JSON object',
    });
    expect(events).toEqual(['Plan·Ran·CardFromPhoto', 'Plan·Ran·CardFromPhoto']);
  });

  it('says a model failure in its own words, never the model’s', async () => {
    replies = [new Error('the model said private things')];
    const res = await read();
    expect(res.status).toBe(503);
    expect(await error(res)).toEqual({
      error: 'card_photo_unavailable',
      message: CARD_PHOTO_WORDS.failed,
    });
  });

  it('says AI isn’t set up where there is no binding', async () => {
    env = { ...env, AI: undefined };
    const res = await read();
    expect(res.status).toBe(503);
    expect(await error(res)).toEqual({
      error: 'card_photo_unavailable',
      message: CARD_PHOTO_WORDS.notSetUp,
    });
  });
});

describe('Ask’s count and credit', () => {
  it('counts a built-in read as one of Ask’s questions, and refuses past the day', async () => {
    expect((await read()).status).toBe(200);
    const room = stores.get(askCountName('user_a'))!;
    expect([...room.values()]).toEqual([expect.objectContaining({ count: 1 })]);
    for (let i = 1; i < ASK_BUILT_IN_PER_PERSON_PER_DAY; i++) await read();
    const capped = await read();
    expect(capped.status).toBe(429);
    expect((await error(capped)).error).toBe('ask_built_in_limit');
    expect(calls).toHaveLength(ASK_BUILT_IN_PER_PERSON_PER_DAY);
  });

  it('with Pro on, says the credits are used in the kit’s words, asking nothing', async () => {
    pro.on = true;
    pro.refusal = {
      status: 429,
      error: 'ai_credits_used',
      message: "This month's AI credits are used. A space with its own AI key still answers.",
      more: { limit: 'aiCreditsPerMonth' },
    };
    const res = await read();
    expect(res.status).toBe(429);
    expect(await res.json()).toMatchObject({
      error: 'ai_credits_used',
      limit: 'aiCreditsPerMonth',
    });
    expect(calls).toEqual([]);
  });

  it('reads on a key, counting nothing, the picture reaching the provider as a picture', async () => {
    keyFor.mockResolvedValue({
      status: 'key',
      source: 'team',
      provider: 'anthropic',
      model: 'claude-sonnet-5-5',
      key: 'sk-ant-api03-planted-secret-key-1825',
    } satisfies KeyAnswer);
    const faked = fakeFetch(() => streamResponse(answerEvents([JSON.stringify(CHAIR)])));
    vi.stubGlobal('fetch', faked.fetch);
    const res = await read();
    expect(res.status).toBe(200);
    expect(await res.json<CardPhotoResponse>()).toMatchObject({ provider: 'anthropic' });
    expect(calls).toEqual([]);
    expect(stores.size).toBe(0);
    expect(JSON.stringify(faked.sent[0]!.body)).toContain('"type":"image"');
  });
});
