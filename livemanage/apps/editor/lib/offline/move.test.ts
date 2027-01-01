// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { newDetails, readFile, writeFile, type PersonFile } from '@livemanage/people';
import { keptPerson, MemoryPerson } from '@livemanage/person-file';
import { ApiError, registerTokenProvider } from '../api/core';
import { askPerson, createKept, listActions, openLink } from '../person/client';
import { keepInMemory } from '@/test/kept-in-memory';
import { askKept, inboxRows, keepFile, readKept } from './kept';
import { moveFailure, offlineFailure, syncToAccount, takeOffline } from './move';

const WHO = { id: 'user_sam', name: 'Sam Okafor' };
const FILE: PersonFile = {
  name: 'Priya Nair',
  details: newDetails(),
  records: [
    {
      id: 'c1',
      addedAt: 1,
      addedBy: { name: 'Sam Okafor', agent: null },
      record: {
        kind: 'catchup',
        date: '2026-10-01',
        time: null,
        minutes: null,
        draft: false,
        sentiment: 'good',
        headline: 'Fine',
        parts: [],
        themes: [],
        actions: [
          { id: 'a1', text: 'Mine', due: null, doneOn: null, assignee: WHO.id },
          { id: 'a2', text: 'Theirs', due: null, doneOn: null, assignee: null },
        ],
      },
    },
  ],
  reviews: [],
  reminders: [],
  files: [],
};
const dto = (file = FILE, savedAt = 5) =>
  new MemoryPerson(keptPerson({ id: 'p1', ownerId: WHO.id }, file, savedAt)).personFor(
    WHO,
    'owner',
  );

type Call = { method: string; path: string; headers: Headers; body: unknown };
const calls: Call[] = [];
let answer: (call: Call) => [number, unknown];
let held: ReturnType<typeof keepInMemory>;
beforeEach(() => {
  registerTokenProvider(async () => 'token');
  held = keepInMemory();
  calls.length = 0;
  vi.stubGlobal(
    'fetch',
    async (input: string, init: { method?: string; headers?: Headers; body?: string } = {}) => {
      const request = new Request(new URL(input, 'http://localhost'), init);
      const call = {
        method: request.method,
        path: new URL(request.url).pathname + new URL(request.url).search,
        headers: request.headers,
        body: init.body ? (JSON.parse(init.body) as unknown) : undefined,
      };
      calls.push(call);
      const [status, body] = answer(call);
      return new Response(status === 204 ? null : JSON.stringify(body), { status });
    },
  );
});
afterEach(() => vi.unstubAllGlobals());

describe('someone kept in this browser', () => {
  it('is asked and changed with no request at all', async () => {
    const id = await createKept(WHO, { file: FILE }, 'k1');
    const made = await askPerson<{ id: string }>(id, { who: WHO }, 'POST', 'records', {
      record: { kind: 'comment', date: '2026-10-02', text: 'Kept here' },
    });
    expect(made.ok).toBe(true);
    const read = await askPerson<ReturnType<typeof dto>>(id, { who: WHO }, 'GET');
    expect(read.ok && read.body.records.map((r) => r.record.kind)).toEqual(['comment', 'catchup']);
    expect(calls).toEqual([]);
  });

  it('keeps nothing when what was asked is refused', async () => {
    await keepFile(FILE, { id: 'k1', ownerId: WHO.id });
    const before = structuredClone(held.get('k1'));
    expect((await askKept('k1', { method: 'POST', path: ['records'], body: {} }, WHO)).status).toBe(
      400,
    );
    expect(held.get('k1')).toEqual(before);
    expect((await askKept('none', { method: 'GET', path: [] }, WHO)).status).toBe(404);
  });

  it('puts only the reader’s own open actions in the Inbox', async () => {
    await keepFile(FILE, { id: 'k1', ownerId: WHO.id });
    const { actions } = await inboxRows(WHO.id);
    expect(actions.map((a) => a.name)).toEqual(['Mine']);
    expect((await inboxRows('user_other')).actions).toEqual([]);
    const stays = { ...FILE, details: { ...FILE.details, actionsTo: 'file' as const } };
    await keepFile(stays, { id: 'k1', ownerId: WHO.id });
    expect((await inboxRows(WHO.id)).actions).toEqual([]);
  });
});

describe('Sync', () => {
  it('writes the account’s copy before this one goes, under the same id', async () => {
    await keepFile(FILE, { id: 'k1', ownerId: WHO.id, folderId: 'f1' });
    let there = false;
    answer = () => {
      there = held.has('k1');
      return [201, { ...dto(), id: 'k1' }];
    };
    expect(await syncToAccount('k1', WHO)).toBe('k1');
    expect(there).toBe(true);
    expect(held.has('k1')).toBe(false);
    const sent = calls[0]?.body as { file: string; id: string; folderId: string };
    expect(sent).toMatchObject({ id: 'k1', folderId: 'f1' });
    expect(readFile(sent.file)?.records).toHaveLength(1);
  });

  it('takes a new id where another copy already has this one', async () => {
    await keepFile(FILE, { id: 'k1', ownerId: WHO.id });
    answer = ({ method, body }) =>
      method === 'GET'
        ? [200, dto({ ...FILE, name: 'Someone Else' })]
        : (body as { id?: string }).id
          ? [409, { error: 'exists' }]
          : [201, { ...dto(), id: 'new' }];
    expect(await syncToAccount('k1', WHO)).toBe('new');
    expect(held.has('k1')).toBe(false);
  });

  it('knows its own upload where only the answer was lost', async () => {
    await keepFile(FILE, { id: 'k1', ownerId: WHO.id });
    answer = ({ method }) => (method === 'GET' ? [200, dto()] : [409, { error: 'exists' }]);
    expect(await syncToAccount('k1', WHO)).toBe('k1');
    expect(calls.map((c) => c.method)).toEqual(['POST', 'GET']);
    // Nor is it another person because the account put an action's assignee right as it came in.
    await keepFile(FILE, { id: 'k1', ownerId: WHO.id });
    const theirs = JSON.parse(
      JSON.stringify(FILE).replaceAll(`"assignee":"${WHO.id}"`, '"assignee":null'),
    ) as typeof FILE;
    answer = ({ method }) => (method === 'GET' ? [200, dto(theirs)] : [409, { error: 'exists' }]);
    expect(await syncToAccount('k1', WHO)).toBe('k1');
  });

  it('keeps this copy when the upload fails, or when it changed meanwhile', async () => {
    await keepFile(FILE, { id: 'k1', ownerId: WHO.id });
    answer = () => [413, { error: 'file_full' }];
    const failed = await syncToAccount('k1', WHO).catch((err: unknown) => err);
    expect(moveFailure(failed)).toMatch(/too large to sync/);
    expect(held.has('k1')).toBe(true);
    answer = ({ method }) => {
      if (method === 'DELETE') return [204, null];
      held.set('k1', { ...held.get('k1')!, savedAt: 9e15 });
      return [201, { ...dto(), id: 'k1' }];
    };
    const changed = await syncToAccount('k1', WHO).catch((err: unknown) => err);
    expect(moveFailure(changed)).toMatch(/Still saving/);
    expect(held.has('k1')).toBe(true);
    expect(calls.at(-1)?.path).toMatch(/permanent=1$/);
  });
});

describe('Take Offline', () => {
  it('has the copy here before the account’s goes', async () => {
    let here = false;
    answer = ({ method }) => {
      if (method === 'GET') return [200, dto()];
      here = held.has('p1');
      return [204, null];
    };
    await takeOffline('p1', WHO);
    expect(here).toBe(true);
    const kept = await readKept('p1');
    expect(writeFile(new MemoryPerson(kept!.person).file())).toBe(writeFile(FILE));
  });

  it('puts things back when the account’s copy can’t go', async () => {
    answer = ({ method }) => (method === 'GET' ? [200, dto()] : [403, { error: 'forbidden' }]);
    await expect(takeOffline('p1', WHO)).rejects.toBeInstanceOf(ApiError);
    expect(held.has('p1')).toBe(false);
  });

  it('keeps the copy here where the account’s went, or may have, and only the answer was lost', async () => {
    let gone: [number, unknown] = [404, { error: 'not_found' }];
    let deleted = false;
    answer = ({ method }) => {
      if (method === 'DELETE') {
        deleted = true;
        return [502, null];
      }
      return deleted ? gone : [200, dto()];
    };
    await takeOffline('p1', WHO);
    expect(held.has('p1')).toBe(true);
    held.delete('p1');
    deleted = false;
    gone = [503, null];
    const unsure = await takeOffline('p1', WHO).catch((err: unknown) => err);
    expect(offlineFailure(unsure, 'Priya')).toMatch(/This browser has a copy/);
    expect(held.has('p1')).toBe(true);
  });
});

describe('asking the server', () => {
  it('sends a share code and its password with each request, never in the address', async () => {
    answer = () => [200, dto()];
    await askPerson('p1', { who: WHO, shareCode: 'code', password: 'secret' }, 'GET');
    await openLink({ who: WHO, shareCode: 'code', password: 'secret' });
    expect(calls[0]?.headers.get('X-Share-Code')).toBe('code');
    for (const call of calls) {
      expect(call.headers.get('X-Share-Password')).toBe('secret');
      expect(call.path).not.toContain('secret');
    }
  });

  it('answers a refusal as one, and throws when a list can’t load', async () => {
    answer = () => [404, { error: 'not_found' }];
    expect(await askPerson('p1', { who: WHO }, 'GET')).toEqual({
      ok: false,
      status: 404,
      body: { error: 'not_found' },
    });
    await expect(listActions(WHO, '2026-10-05')).rejects.toBeInstanceOf(ApiError);
  });
});
