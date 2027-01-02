import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { whileItStays } from './item-moves';
import { createOfflineIds, type OfflineIdChange } from './offline-ids';

// Each product's 006 offline-mode.md "Persistence architecture": every tab of a browser keeps its own cache of offline
// ids, told about the other tabs' changes on a BroadcastChannel. Each editor's own test drives it through its store.

const CHANNEL = 'app-offline';
class StoreUnavailable extends Error {}

let records: { id: string }[];
let readFails: Error | null;
let holdsFails = false;
const allRecords = vi.fn(async () => {
  if (readFails) throw readFails;
  return records;
});
const publish = vi.fn();
const warn = vi.fn();
const ids = createOfflineIds({
  channel: CHANNEL,
  allRecords,
  holds: async (id) => {
    if (holdsFails) throw new Error('store closed');
    return records.some((r) => r.id === id);
  },
  publish,
  isStoreUnavailable: (err) => err instanceof StoreUnavailable,
  warn,
});

// Another tab of the same browser: its own channel on the same name.
let otherTab: BroadcastChannel;
let heard: OfflineIdChange[];

// Node delivers channel messages on a later turn of the event loop.
const settle = () => new Promise((resolve) => setTimeout(resolve, 20));

beforeEach(() => {
  vi.spyOn(console, 'info').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  records = [];
  readFails = null;
  heard = [];
  otherTab = new BroadcastChannel(CHANNEL);
  otherTab.onmessage = (e: MessageEvent) => heard.push(e.data as OfflineIdChange);
});

afterEach(() => {
  otherTab.close();
  ids.resetOfflineIds();
  vi.clearAllMocks();
  vi.restoreAllMocks();
});

describe('offline ids across tabs', () => {
  it('tells the other tabs when an id is registered and removed', async () => {
    await ids.isOfflineId('d1');
    ids.rememberOfflineId('d1');
    ids.forgetOfflineId('d1');
    await settle();
    expect(heard).toEqual([
      { kind: 'add', id: 'd1' },
      { kind: 'remove', id: 'd1' },
    ]);
  });

  it("applies another tab's add and remove to this tab's cache", async () => {
    expect(await ids.isOfflineId('d1')).toBe(false);
    otherTab.postMessage({ kind: 'add', id: 'd1' });
    await settle();
    expect(ids.isOfflineIdSync('d1')).toBe(true);
    otherTab.postMessage({ kind: 'remove', id: 'd1' });
    await settle();
    expect(ids.isOfflineIdSync('d1')).toBe(false);
    expect(await ids.isOfflineId('d1')).toBe(false);
  });

  it('drops an id another tab removed while this tab was still loading its cache', async () => {
    records.push({ id: 'd1' });
    ids.isOfflineIdSync('d1'); // starts listening, as any check does
    otherTab.postMessage({ kind: 'remove', id: 'd1' });
    await settle();
    // The load's snapshot still holds d1.
    expect(await ids.isOfflineId('d1')).toBe(false);
  });

  it("tells this tab's listeners about its own changes and another tab's, until they unsubscribe", async () => {
    const told: string[] = [];
    const stop = ids.subscribeOfflineIds((id) => told.push(id));
    await ids.isOfflineId('d1');
    ids.rememberOfflineId('d1');
    otherTab.postMessage({ kind: 'remove', id: 'd2' });
    await settle();
    expect(told).toEqual(['d1', 'd2']);
    stop();
    ids.forgetOfflineId('d1');
    expect(told).toEqual(['d1', 'd2']);
  });

  it('ignores a malformed message', async () => {
    await ids.isOfflineId('x');
    otherTab.postMessage({ kind: 'add' });
    otherTab.postMessage('d1');
    await settle();
    expect(ids.isOfflineIdSync('d1')).toBe(false);
  });
});

describe('reading the store', () => {
  it('reads every record once, publishing them and counting the ids', async () => {
    records = [{ id: 'd1' }, { id: 'd2' }];
    expect(await ids.isOfflineId('d2')).toBe(true);
    expect(await ids.offlineIdCount()).toBe(2);
    expect(allRecords).toHaveBeenCalledTimes(1);
    expect(publish).toHaveBeenCalledExactlyOnceWith(records);
  });

  it('retries after a passing failure, answering from the ids made meanwhile', async () => {
    readFails = new Error('blocked');
    ids.rememberOfflineId('new');
    expect(await ids.isOfflineId('new')).toBe(true);
    expect(await ids.isOfflineId('d1')).toBe(false);
    expect(warn).not.toHaveBeenCalled();
    readFails = null;
    records = [{ id: 'd1' }];
    expect(await ids.isOfflineId('d1')).toBe(true);
  });

  it('asks a store that would not open in time once per page load, and reports it', async () => {
    readFails = new StoreUnavailable('timed out');
    expect(await ids.isOfflineId('d1')).toBe(false);
    expect(await ids.isOfflineId('d1')).toBe(false);
    expect(allRecords).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledExactlyOnceWith('OfflineStore.Unavailable');
  });
});

// offline-mode.md "Edits made while it moves": asked before each save, never trusting that a message arrived.
describe('an item moved without this tab being told', () => {
  it('is put right by the store before a save, in both directions, telling who listens', async () => {
    const heard: string[] = [];
    records = [{ id: 'a' }];
    expect(await ids.isOfflineId('a')).toBe(true);
    const stop = ids.subscribeOfflineIds((id) => heard.push(id));
    records = [];
    expect(await whileItStays('a', () => ids.isOfflineId('a'))).toBe(false);
    records = [{ id: 'a' }];
    expect(await whileItStays('a', () => ids.isOfflineId('a'))).toBe(true);
    expect(await whileItStays('a', () => ids.isOfflineId('a'))).toBe(true);
    expect(heard).toEqual(['a', 'a']);
    stop();
  });

  it('stays as it was where the store cannot be read', async () => {
    records = [{ id: 'a' }];
    expect(await ids.isOfflineId('a')).toBe(true);
    holdsFails = true;
    records = [];
    expect(await whileItStays('a', () => ids.isOfflineId('a'))).toBe(true);
    holdsFails = false;
    ids.resetOfflineIds();
    readFails = new StoreUnavailable('timeout');
    expect(await whileItStays('a', () => ids.isOfflineId('a'))).toBe(false);
  });
});
