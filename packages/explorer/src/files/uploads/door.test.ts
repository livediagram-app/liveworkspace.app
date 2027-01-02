import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { FilesHost } from '../host';
import { onUploadQueue, resetUploads, startUploads, uploadQueue } from './door';

const add = vi.fn();
const make = vi.fn(() => ({ add, clear: vi.fn() }));
vi.mock('./make-queue', () => ({ makeQueue: () => make() }));

const host: FilesHost = { getToken: () => null, signedIn: true };
const place = { teamId: null, folderId: null, name: 'My Work' };

describe('the page’s one queue', () => {
  beforeEach(() => {
    resetUploads();
    vi.clearAllMocks();
  });

  it('is made with the first file and kept for the rest', async () => {
    const heard = vi.fn();
    const off = onUploadQueue(heard);
    expect(uploadQueue()).toBeNull();
    await Promise.all([
      startUploads(host, [], place),
      startUploads(host, Promise.resolve([]), place),
    ]);
    expect(make).toHaveBeenCalledTimes(1);
    expect(add).toHaveBeenCalledTimes(2);
    expect(heard).toHaveBeenCalledTimes(1);
    expect(uploadQueue()).not.toBeNull();
    off();
  });

  it('asks again after its code could not be had', async () => {
    make.mockImplementationOnce(() => {
      throw new Error('offline');
    });
    await expect(startUploads(host, [], place)).rejects.toThrow();
    // One that failed to start is not kept, so the next file tries afresh.
    await startUploads(host, [], place);
    expect(add).toHaveBeenCalledTimes(1);
  });
});
