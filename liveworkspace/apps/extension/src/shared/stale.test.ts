import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createClient,
  RELOAD_EXTENSION,
  serve,
  UPDATING,
  type HandlerMap,
  type RpcAnswer,
  type RpcMessage,
} from './rpc';
import { resetChrome } from '../test/setup';
import type { Api } from '../background/api';
import { createItems } from '../background/items';
import { createReloadForUnknown, RELOAD_DELAY_MS, RELOAD_GUARD_MS, RELOADED_KEY } from './stale';

let chromeStub: ReturnType<typeof resetChrome>;
beforeEach(() => {
  chromeStub = resetChrome();
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

const sender = {} as chrome.runtime.MessageSender;

type Later = (run: () => void, ms: number) => void;
const laterFn = () => vi.fn<Later>();
/** Runs what `later` was handed, as its timer would. */
const fire = (later: ReturnType<typeof laterFn>) => later.mock.calls[0]?.[0]();

/** A page's client wired straight to a background's `serve`, as `runtime.sendMessage` joins them. */
function wire(handlers: () => HandlerMap, onUnknown: ReturnType<typeof createReloadForUnknown>) {
  return (message: RpcMessage) =>
    new Promise<RpcAnswer | undefined>((done) => {
      const kept = serve(handlers(), { onUnknown })(message, sender, done);
      if (!kept) done(undefined);
    });
}

function trashApi() {
  const index = {
    deleteItem: vi.fn(async () => undefined),
    restoreItem: vi.fn(async () => undefined),
  };
  const items = createItems({ index } as unknown as Api, async () => null);
  return { index, items };
}

describe('createReloadForUnknown', () => {
  it('restarts the extension once, after the answer has had time to go, and records when', async () => {
    const later = laterFn();
    const onUnknown = createReloadForUnknown(() => 5_000_000, later);
    expect(await onUnknown('trash')).toBe('restarting');
    // A second unknown call from the same page while the restart is pending restarts nothing more.
    expect(await onUnknown('restore')).toBe('restarting');
    expect(later).toHaveBeenCalledTimes(1);
    expect(later.mock.calls[0]?.[1]).toBe(RELOAD_DELAY_MS);
    expect(chromeStub.runtime.reload).not.toHaveBeenCalled();
    fire(later);
    expect(chromeStub.runtime.reload).toHaveBeenCalledTimes(1);
    expect((await chrome.storage.local.get(RELOADED_KEY))[RELOADED_KEY]).toBe(5_000_000);
  });

  it('holds within the hour after a restart, so a call it can never answer never loops', async () => {
    await chrome.storage.local.set({ [RELOADED_KEY]: 1_000 });
    const later = laterFn();
    expect(await createReloadForUnknown(() => 1_000 + RELOAD_GUARD_MS - 1, later)('trash')).toBe(
      'held',
    );
    expect(later).not.toHaveBeenCalled();
    expect(await createReloadForUnknown(() => 1_000 + RELOAD_GUARD_MS, later)('trash')).toBe(
      'restarting',
    );
    expect(later).toHaveBeenCalledTimes(1);
  });

  it('isn’t held forever by a restart time ahead of the clock', async () => {
    await chrome.storage.local.set({ [RELOADED_KEY]: 9_000 });
    expect(await createReloadForUnknown(() => 1_000, vi.fn())('trash')).toBe('restarting');
  });

  it('restarts through a real timer by default', async () => {
    vi.useFakeTimers();
    try {
      expect(await createReloadForUnknown()('trash')).toBe('restarting');
      vi.advanceTimersByTime(RELOAD_DELAY_MS);
      expect(chromeStub.runtime.reload).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it('holds in a content script, which can’t restart the extension', async () => {
    (chromeStub.runtime as { reload?: unknown }).reload = undefined;
    const later = laterFn();
    expect(await createReloadForUnknown(Date.now, later)('trash')).toBe('held');
    expect(later).not.toHaveBeenCalled();
  });
});

describe('a trash call through the RPC layer', () => {
  it('moves the item to the Trash and Undo restores it', async () => {
    const { index, items } = trashApi();
    const handlers = { trash: items.trash, restore: items.restore };
    const rpc = createClient<typeof handlers>(wire(() => handlers, createReloadForUnknown()));
    await expect(rpc.trash({ id: 'doc1' })).resolves.toBeUndefined();
    expect(index.deleteItem).toHaveBeenCalledWith('doc1');
    await expect(rpc.restore({ id: 'doc1' })).resolves.toBeUndefined();
    expect(index.restoreItem).toHaveBeenCalledWith('doc1');
    expect(chromeStub.runtime.reload).not.toHaveBeenCalled();
  });

  it('recovers from a background older than the page: it restarts, and the newest copy answers', async () => {
    const { index, items } = trashApi();
    const later = laterFn();
    const onUnknown = createReloadForUnknown(() => 10_000_000, later);
    // The old worker knows nothing of trash; after the restart the new one does.
    let running: HandlerMap = { session: async () => null };
    const rpc = createClient<{ trash: typeof items.trash }>(wire(() => running, onUnknown));

    const first = rpc.trash({ id: 'doc1' });
    await expect(first).rejects.toMatchObject({ code: 'updating', message: UPDATING });
    await expect(first).rejects.not.toThrow(/Unknown call|trash/);
    expect(index.deleteItem).not.toHaveBeenCalled();
    fire(later);
    expect(chromeStub.runtime.reload).toHaveBeenCalledTimes(1);

    running = { trash: items.trash };
    await expect(rpc.trash({ id: 'doc1' })).resolves.toBeUndefined();
    expect(index.deleteItem).toHaveBeenCalledWith('doc1');
  });

  it('restarts from the page when a background from before this fix answers with the call’s name', async () => {
    const { index, items } = trashApi();
    const later = laterFn();
    // How the old background answered: its own words, naming the call, and no restart.
    let running: HandlerMap = {};
    const legacy = (message: RpcMessage) =>
      Object.hasOwn(running, message.rpc)
        ? wire(() => running, createReloadForUnknown())(message)
        : Promise.resolve<RpcAnswer>({
            ok: false,
            error: { code: 'failed', message: `Unknown call ${message.rpc}` },
          });
    const rpc = createClient<{ trash: typeof items.trash }>(legacy, {
      onStale: createReloadForUnknown(() => 20_000_000, later),
    });
    await expect(rpc.trash({ id: 'doc1' })).rejects.toMatchObject({
      code: 'updating',
      message: UPDATING,
    });
    fire(later);
    expect(chromeStub.runtime.reload).toHaveBeenCalledTimes(1);
    running = { trash: items.trash };
    await expect(rpc.trash({ id: 'doc1' })).resolves.toBeUndefined();
    expect(index.deleteItem).toHaveBeenCalledWith('doc1');
  });

  it('never shows the old words, even when the page’s restart is held or fails', async () => {
    const legacy = async (): Promise<RpcAnswer> => ({
      ok: false,
      error: { code: 'failed', message: 'Unknown call trash' },
    });
    const plain = createClient<{ trash: () => Promise<void> }>(legacy);
    await expect(plain.trash()).rejects.toMatchObject({
      code: 'failed',
      message: RELOAD_EXTENSION,
    });
    const broken = createClient<{ trash: () => Promise<void> }>(legacy, {
      onStale: () => Promise.reject(new Error('storage')),
    });
    await expect(broken.trash()).rejects.toMatchObject({ message: RELOAD_EXTENSION });
  });

  it('tells the person to reload from the Extensions page when it already restarted this hour', async () => {
    await chrome.storage.local.set({ [RELOADED_KEY]: 10_000_000 });
    const rpc = createClient<{ trash: (arg: { id: string }) => Promise<void> }>(
      wire(
        () => ({}),
        createReloadForUnknown(() => 10_000_001, vi.fn()),
      ),
    );
    await expect(rpc.trash({ id: 'doc1' })).rejects.toMatchObject({
      code: 'failed',
      message: RELOAD_EXTENSION,
    });
    expect(chromeStub.runtime.reload).not.toHaveBeenCalled();
  });
});
