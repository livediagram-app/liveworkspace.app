import { afterEach, describe, expect, it, vi } from 'vitest';
import { IndexError, type IndexClient } from '@liveworkspace/index-client';
import { attemptFirstTabId, importItemAs, isAttemptId, type ImportSteps } from './import-item';

afterEach(() => vi.restoreAllMocks());

const INPUT = { owner: 'user_ada', folderId: 'F1', name: 'Logo', file: 'FILE' };

function index() {
  const createItem = vi.fn(async () => ({}) as Awaited<ReturnType<IndexClient['createItem']>>);
  const deleteItem = vi.fn(async () => {});
  return { client: { createItem, deleteItem } as unknown as IndexClient, createItem, deleteItem };
}

const steps = (over: Partial<ImportSteps<string>> = {}): ImportSteps<string> => ({
  read: (file) => ({ ok: true, content: `content of ${file}` }),
  title: (name) => name.toUpperCase(),
  write: vi.fn(async () => {}),
  tabIds: async () => [],
  ...over,
});

describe('importItemAs', () => {
  it('makes the index item as the owner’s, then writes the content under its id', async () => {
    const { client, createItem } = index();
    const s = steps();
    const result = await importItemAs(client, 'livedesign', INPUT, s, () => 'NEW');
    expect(result).toEqual({ status: 'ok', id: 'NEW' });
    expect(createItem).toHaveBeenCalledWith({
      id: 'NEW',
      app: 'livedesign',
      title: 'LOGO',
      folderId: 'F1',
      source: 'import',
    });
    expect(s.write).toHaveBeenCalledWith('NEW', 'content of FILE', 'LOGO');
  });

  it('records the source it is given, a kit’s template', async () => {
    const { client, createItem } = index();
    await importItemAs(client, 'livedesign', INPUT, steps(), () => 'NEW', 'template');
    expect(createItem).toHaveBeenCalledWith(expect.objectContaining({ source: 'template' }));
  });

  it('answers a file it refuses without touching the index', async () => {
    const { client, createItem } = index();
    for (const failure of ['invalid_file', 'too_large'] as const) {
      const s = steps({ read: () => ({ ok: false, failure }) });
      expect(await importItemAs(client, 'livedesign', INPUT, s)).toEqual({ status: failure });
      expect(s.write).not.toHaveBeenCalled();
    }
    expect(createItem).not.toHaveBeenCalled();
  });

  it('takes the item away again when the write fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { client, deleteItem } = index();
    const s = steps({
      write: async () => {
        throw new Error('room down');
      },
    });
    await expect(importItemAs(client, 'livedesign', INPUT, s, () => 'NEW')).rejects.toThrow(
      'room down',
    );
    expect(deleteItem).toHaveBeenCalledWith('NEW', { permanent: true, reason: 'empty' });
  });

  it('throws without an index, and writes nothing when the index refuses', async () => {
    await expect(importItemAs(null, 'livedesign', INPUT, steps())).rejects.toThrow();
    const { client, createItem } = index();
    createItem.mockRejectedValueOnce(new Error('folder_not_found'));
    const s = steps();
    await expect(importItemAs(client, 'livedesign', INPUT, s)).rejects.toThrow();
    expect(s.write).not.toHaveBeenCalled();
  });
});

describe('importItemAs under an attempt’s id (send-to.md "Trying again")', () => {
  const NEW_ID = '0d5f1f0e-7c1b-8a55-9b1e-1a2b3c4d5e6f';
  const ask = { ...INPUT, newId: NEW_ID };
  const notEmpty = async () => {
    throw new Error('Error: document_not_empty');
  };
  const there = (over: Record<string, unknown> = {}) => {
    const made = index();
    made.createItem.mockRejectedValue(new IndexError(409, 'item_exists'));
    const getItem = vi.fn(async () => ({
      item: { ownerId: 'user_ada', app: 'livedesign', trashedAt: null, archivedAt: null, ...over },
    }));
    return { ...made, client: { ...made.client, getItem } as unknown as IndexClient };
  };

  it('makes it with tab ids that follow from it', async () => {
    const { client, createItem } = index();
    const minted: string[] = [];
    const s = steps({
      read: (_file, newTabId) => {
        minted.push(newTabId(), newTabId());
        return { ok: true, content: 'c' };
      },
    });
    expect(await importItemAs(client, 'livedesign', ask, s)).toEqual({ status: 'ok', id: NEW_ID });
    expect(createItem).toHaveBeenCalledWith(expect.objectContaining({ id: NEW_ID }));
    expect(minted[0]).toBe(attemptFirstTabId(NEW_ID));
    expect(new Set([...minted, NEW_ID]).size).toBe(3);
    expect(minted.every(isAttemptId)).toBe(true);
  });

  it('fills one an earlier try left empty', async () => {
    const { client } = there();
    const s = steps();
    expect(await importItemAs(client, 'livedesign', ask, s)).toEqual({ status: 'ok', id: NEW_ID });
    expect(s.write).toHaveBeenCalledOnce();
  });

  it('answers one that landed whole as it is, and one begun anew as moved on', async () => {
    const { client, deleteItem } = there();
    const holding = (tabs: string[]) => steps({ write: notEmpty, tabIds: async () => tabs });
    expect(
      await importItemAs(client, 'livedesign', ask, holding(['mine', attemptFirstTabId(NEW_ID)])),
    ).toEqual({ status: 'ok', id: NEW_ID, resumed: true });
    expect(await importItemAs(client, 'livedesign', ask, holding(['mine']))).toEqual({
      status: 'moved_on',
    });
    expect(deleteItem).not.toHaveBeenCalled();
  });

  it.each([
    ['someone else’s', { ownerId: 'user_ben' }],
    ['another app’s', { app: 'liveplanner' }],
    ['one in the Trash', { trashedAt: 5 }],
    ['an archived one', { archivedAt: 5 }],
  ])('never writes to %s', async (_what, over) => {
    const { client } = there(over);
    const s = steps();
    await expect(importItemAs(client, 'livedesign', ask, s)).rejects.toThrow();
    expect(s.write).not.toHaveBeenCalled();
  });

  it('leaves it in place when the write fails, for the next try to fill', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { client, deleteItem } = index();
    const s = steps({ write: () => Promise.reject(new Error('room down')) });
    await expect(importItemAs(client, 'livedesign', ask, s)).rejects.toThrow('room down');
    expect(deleteItem).not.toHaveBeenCalled();
  });
});
