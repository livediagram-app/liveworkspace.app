import { describe, expect, it, vi } from 'vitest';
import { createClient, RpcError, serve, type RpcAnswer } from './rpc';

const sender = {} as chrome.runtime.MessageSender;

async function call(handlers: Parameters<typeof serve>[0], message: unknown) {
  let answer: RpcAnswer | undefined;
  let settle: () => void = () => undefined;
  const replied = new Promise<void>((r) => (settle = r));
  const kept = serve(handlers)(message, sender, (a) => {
    answer = a;
    settle();
  });
  if (kept) await replied;
  return answer ? { kept, answer } : { kept };
}

describe('serve', () => {
  it('leaves messages that are not calls alone', async () => {
    expect(await call({}, { overlay: 'command' })).toEqual({ kept: false });
    expect(await call({}, null)).toEqual({ kept: false });
  });

  it('answers an unknown call with a failure, and never reaches the prototype', async () => {
    const { answer } = await call({}, { rpc: 'toString', arg: null });
    expect(answer).toEqual({
      ok: false,
      error: { code: 'failed', message: 'Unknown call toString' },
    });
  });

  it('answers a handler’s value, passing the sender', async () => {
    const handler = vi.fn(async (arg: number) => arg * 2);
    const { kept, answer } = await call({ double: handler }, { rpc: 'double', arg: 21 });
    expect(kept).toBe(true);
    expect(answer).toEqual({ ok: true, value: 42 });
    expect(handler).toHaveBeenCalledWith(21, sender);
  });

  it('carries an RpcError, a network failure as offline, and anything else as failed', async () => {
    const fail = (e: unknown) => ({ go: async () => Promise.reject(e) });
    expect((await call(fail(new RpcError('refused', 'No', 403)), { rpc: 'go' })).answer).toEqual({
      ok: false,
      error: { code: 'refused', message: 'No', status: 403 },
    });
    expect((await call(fail(new TypeError('Failed to fetch')), { rpc: 'go' })).answer).toEqual({
      ok: false,
      error: { code: 'offline', message: 'Failed to fetch' },
    });
    expect((await call(fail(new Error('boom')), { rpc: 'go' })).answer).toMatchObject({
      error: { code: 'failed', message: 'boom' },
    });
    expect((await call(fail('plain'), { rpc: 'go' })).answer).toMatchObject({
      error: { code: 'failed', message: 'plain' },
    });
  });
});

describe('createClient', () => {
  it('sends the call and returns its value', async () => {
    const send = vi.fn(async (): Promise<RpcAnswer> => ({ ok: true, value: 'hi' }));
    const client = createClient<{ hello: (arg: { name: string }) => Promise<string> }>(send);
    await expect(client.hello({ name: 'Sam' })).resolves.toBe('hi');
    expect(send).toHaveBeenCalledWith({ rpc: 'hello', arg: { name: 'Sam' } });
  });

  it('throws the failure as an RpcError, and a missing answer as failed', async () => {
    const client = createClient<{ go: () => Promise<void> }>(async () => ({
      ok: false,
      error: { code: 'signed_out', message: 'Sign in', status: 401 },
    }));
    await expect(client.go()).rejects.toMatchObject({
      name: 'RpcError',
      code: 'signed_out',
      status: 401,
    });
    const silent = createClient<{ go: () => Promise<void> }>(async () => undefined);
    await expect(silent.go()).rejects.toMatchObject({ code: 'failed' });
  });

  it('is not a thenable, so awaiting the client itself is safe', () => {
    const client = createClient(async () => undefined);
    expect((client as unknown as { then?: unknown }).then).toBeUndefined();
    expect((client as unknown as Record<symbol, unknown>)[Symbol.iterator]).toBeUndefined();
  });

  it('defaults to chrome.runtime.sendMessage', async () => {
    vi.mocked(chrome.runtime.sendMessage).mockResolvedValueOnce({ ok: true, value: 1 } as never);
    await expect(createClient<{ one: () => Promise<number> }>().one()).resolves.toBe(1);
  });
});
