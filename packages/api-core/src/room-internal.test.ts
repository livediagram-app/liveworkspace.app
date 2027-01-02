import { describe, expect, it } from 'vitest';
import { createRoomInternal, type InternalRoomBase } from './room-internal';

// What each internal call does to a room, and what it is refused for. Each product's room tests drive its own binding
// through a real room.

function setup() {
  const calls: unknown[][] = [];
  const note =
    (name: string, answer?: unknown) =>
    (...args: unknown[]) => {
      calls.push([name, ...args]);
      return answer as never;
    };
  const room: InternalRoomBase = {
    broadcastSystemOp: note('broadcast'),
    closeSessionsOfChangedLink: note('close-link'),
    clearAgentsFor: note('clear-agents', Promise.resolve()),
    closeSessionsForAccessChange: note('close-access'),
    purge: note('purge', Promise.resolve()),
    handleAgentPresence: async (...args) => {
      note('presence')(...args);
      return new Response('agents');
    },
    sequenceMutation: note('mutation', 1),
    readSelections: note('selections', Promise.resolve(['held'])),
    readLedger: note('ledger', Promise.resolve({ elements: { a: 1 } })),
    epoch: () => 'e1',
  };
  const answer = createRoomInternal<InternalRoomBase>({
    mutationKinds: new Set(['el-delta']),
    opForTheWire: (op) => ({ wire: op }),
    broadcast: (r, op, ordered) =>
      ordered ? void calls.push(['ordered', op]) : r.broadcastSystemOp(op),
    heard: (_room, op) => void calls.push(['heard', op]),
    more: async (_room, request, url, readBody) =>
      url.pathname === '/own' ? Response.json(await readBody(request)) : null,
  });
  const ask = (method: string, path: string, body?: unknown) => {
    const url = new URL(`https://room.test${path}`);
    const sent = typeof body === 'string' ? body : JSON.stringify(body);
    return answer(
      room,
      new Request(url, { method, ...(body === undefined ? {} : { body: sent }) }),
      url,
    );
  };
  return { ask, calls };
}

describe('a system op', () => {
  it('reaches every socket, then ends what it ends', async () => {
    const { ask, calls } = setup();
    const op = { kind: 'share-revoked' };
    expect((await ask('POST', '/broadcast', { op }))!.status).toBe(204);
    expect(calls).toEqual([
      ['broadcast', op],
      ['close-link', op],
      ['heard', op],
      ['clear-agents', op],
    ]);
    await ask('POST', '/broadcast', { op, ordered: true });
    expect(calls[4]).toEqual(['ordered', op]);
  });

  it('is refused when there is none', async () => {
    const { ask, calls } = setup();
    for (const body of [{}, 'not json', 'null', '4']) {
      expect((await ask('POST', '/broadcast', body))!.status).toBe(400);
    }
    expect(calls).toEqual([]);
  });
});

describe('the other calls', () => {
  it('close the sessions an access change ends, and no others', async () => {
    const { ask, calls } = setup();
    expect((await ask('POST', '/close-sessions', { match: 'everybody' }))!.status).toBe(400);
    expect(calls).toEqual([]);
    expect((await ask('POST', '/close-sessions', { match: 'share-code' }))!.status).toBe(204);
    expect(calls).toEqual([['close-access', { match: 'share-code' }]]);
  });

  it('purge the room, and hand agent presence on', async () => {
    const { ask, calls } = setup();
    expect((await ask('POST', '/purge'))!.status).toBe(204);
    for (const method of ['PUT', 'DELETE']) {
      expect(await (await ask(method, '/presence'))!.text()).toBe('agents');
    }
    expect(await ask('GET', '/presence')).toBeNull();
    expect(calls.map(([name]) => name)).toEqual(['purge', 'presence', 'presence']);
  });

  it('sequence the worker’s own writes as its sockets are sent them, and no other kind', async () => {
    const { ask, calls } = setup();
    const op = { kind: 'el-delta' };
    expect((await ask('POST', '/mutation', { op }))!.status).toBe(204);
    expect(calls).toEqual([['mutation', 'system', { wire: op }]]);
    for (const body of [{ op: { kind: 'avatar' } }, { op: {} }, {}, 'x']) {
      expect((await ask('POST', '/mutation', body))!.status).toBe(400);
    }
    expect(calls).toHaveLength(1);
    // Every product's tab save sends this one.
    const saved = { kind: 'tab-saved', tabId: 't1' };
    expect((await ask('POST', '/mutation', { op: saved }))!.status).toBe(204);
    expect(calls).toHaveLength(2);
  });

  it('read a tab’s selections and its ledger, in this room’s epoch', async () => {
    const { ask, calls } = setup();
    expect((await ask('GET', '/selections'))!.status).toBe(400);
    expect(await (await ask('GET', '/selections?tab=t1'))!.json()).toEqual({
      selections: ['held'],
    });
    await ask('GET', '/selections?tab=t1&person=tag');
    expect((await ask('GET', '/ledger'))!.status).toBe(400);
    const other = await ask('GET', '/ledger?tab=t1&epoch=e0');
    expect(await other!.json()).toEqual({ elements: {} });
    for (const since of ['', '&since=7', '&since=-1', '&since=x']) {
      const res = await ask('GET', `/ledger?tab=t1&epoch=e1${since}`);
      expect(await res!.json()).toEqual({ elements: { a: 1 } });
    }
    expect(calls).toEqual([
      ['selections', 't1', ''],
      ['selections', 't1', 'tag'],
      ['ledger', 't1', undefined],
      ['ledger', 't1', 7],
      ['ledger', 't1', undefined],
      ['ledger', 't1', undefined],
    ]);
  });

  it('are the product’s own for any other path, or none', async () => {
    const { ask } = setup();
    expect(await (await ask('POST', '/own', { a: 1 }))!.json()).toEqual({ a: 1 });
    expect(await ask('GET', '/ws')).toBeNull();
  });
});
