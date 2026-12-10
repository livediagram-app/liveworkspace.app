import { describe, expect, it, vi } from 'vitest';
import {
  createClient,
  failureText,
  NO_ANSWER,
  RELOAD_EXTENSION,
  RELOAD_PAGE,
  RESEND_MS,
  RpcError,
  serve,
  UPDATING,
  type RpcAnswer,
} from './rpc';

const sender = {} as chrome.runtime.MessageSender;

async function call(
  handlers: Parameters<typeof serve>[0],
  message: unknown,
  options?: Parameters<typeof serve>[1],
) {
  let answer: RpcAnswer | undefined;
  let settle: () => void = () => undefined;
  const replied = new Promise<void>((r) => (settle = r));
  const kept = serve(handlers, options)(message, sender, (a) => {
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

  it('answers an unknown call in plain words, naming no call, and never reaches the prototype', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { kept, answer } = await call({}, { rpc: 'toString', arg: null });
    expect(kept).toBe(true);
    expect(answer).toEqual({ ok: false, error: { code: 'failed', message: RELOAD_EXTENSION } });
    expect(JSON.stringify(answer)).not.toMatch(/Unknown call|toString/);
    // The name is kept for the console.
    expect(warn.mock.calls[0]?.[0]).toContain('toString');
    warn.mockRestore();
  });

  it('answers updating when the background restarts itself for an unknown call', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const onUnknown = vi.fn(async () => 'restarting' as const);
    const { answer } = await call({}, { rpc: 'trash', arg: { id: 'a' } }, { onUnknown });
    expect(onUnknown).toHaveBeenCalledWith('trash');
    expect(answer).toEqual({ ok: false, error: { code: 'updating', message: UPDATING } });
  });

  it('answers the Extensions-page advice when the restart is held, or its check fails', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const held = await call({}, { rpc: 'trash' }, { onUnknown: async () => 'held' });
    expect(held.answer).toMatchObject({ error: { code: 'failed', message: RELOAD_EXTENSION } });
    const broken = await call(
      {},
      { rpc: 'trash' },
      { onUnknown: () => Promise.reject(new Error('storage')) },
    );
    expect(broken.answer).toMatchObject({ error: { code: 'failed', message: RELOAD_EXTENSION } });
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
    await expect(silent.go()).rejects.toMatchObject({ code: 'failed', message: NO_ANSWER });
  });

  it('sends once more after a short wait when nothing was listening', async () => {
    const send = vi
      .fn<() => Promise<RpcAnswer>>()
      .mockRejectedValueOnce(
        new Error('Could not establish connection. Receiving end does not exist.'),
      )
      .mockResolvedValueOnce({ ok: true, value: 'woke' });
    const wait = vi.fn(async () => undefined);
    const client = createClient<{ go: () => Promise<string> }>(send, { wait });
    await expect(client.go()).resolves.toBe('woke');
    expect(send).toHaveBeenCalledTimes(2);
    expect(wait).toHaveBeenCalledWith(RESEND_MS);
  });

  it('fails in plain words after a second miss, or any other send failure, without resending', async () => {
    const asleep = new Error('Could not establish connection. Receiving end does not exist.');
    const twice = vi.fn(() => Promise.reject(asleep));
    const wait = vi.fn(async () => undefined);
    await expect(
      createClient<{ go: () => Promise<void> }>(twice, { wait }).go(),
    ).rejects.toMatchObject({ code: 'failed', message: NO_ANSWER });
    expect(twice).toHaveBeenCalledTimes(2);

    const closed = vi.fn(() =>
      Promise.reject(new Error('The message port closed before a response was received.')),
    );
    await expect(
      createClient<{ go: () => Promise<void> }>(closed, { wait }).go(),
    ).rejects.toMatchObject({ code: 'failed', message: NO_ANSWER });
    expect(closed).toHaveBeenCalledTimes(1);
  });

  it('asks a content script’s page to reload once the extension under it changed', async () => {
    const client = createClient<{ go: () => Promise<void> }>(() =>
      Promise.reject(new Error('Extension context invalidated.')),
    );
    await expect(client.go()).rejects.toMatchObject({ code: 'updating', message: RELOAD_PAGE });
  });

  it('waits on a real timer by default before resending', async () => {
    vi.useFakeTimers();
    try {
      const send = vi
        .fn<() => Promise<RpcAnswer>>()
        .mockRejectedValueOnce(new Error('Receiving end does not exist.'))
        .mockResolvedValueOnce({ ok: true, value: 1 });
      const going = createClient<{ go: () => Promise<number> }>(send).go();
      await vi.advanceTimersByTimeAsync(RESEND_MS);
      await expect(going).resolves.toBe(1);
    } finally {
      vi.useRealTimers();
    }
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

describe('failureText', () => {
  it('words sign-in and connection failures, and keeps any other message', () => {
    expect(failureText(new RpcError('signed_out', 'x', 401), 'f')).toBe(
      'Sign in to liveworkspace first.',
    );
    expect(failureText(new RpcError('offline', 'Failed to fetch'), 'f')).toBe(
      'You look to be offline. Try again in a moment.',
    );
    expect(failureText(new RpcError('updating', UPDATING), 'f')).toBe(UPDATING);
    expect(failureText(new Error(''), 'fallback')).toBe('fallback');
    expect(failureText('plain', 'fallback')).toBe('fallback');
  });
});
