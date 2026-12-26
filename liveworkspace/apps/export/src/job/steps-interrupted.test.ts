import { describe, expect, it, vi } from 'vitest';
import { EXPORT_FAILURES_MAX, type StartExportCall } from '@liveworkspace/data-export';
import { testContext, type FakeItem } from '../test-support';
import { NOTIFY_RETRY_MS, removeJob, runChunk, startJob } from './steps';

// An export removed, replaced or killed while a chunk of it runs (steps.ts): nothing written back, nothing left stuck.

const PERSONAL: StartExportCall = {
  key: 'personal:user_ada',
  requestedBy: 'user_ada',
  scope: { kind: 'personal', personId: 'user_ada' },
  profile: { id: 'user_ada', name: 'Ada' },
};
const thread = (authorId: string | null, text: string, id = 'T1') => ({
  id,
  tabId: 'tab1',
  tabName: 'Main',
  on: 'e1',
  resolved: false,
  comments: [{ id: `${id}-c`, authorId, authorName: authorId ? 'Name' : null, text, createdAt: 5 }],
});

function item(id: string, extra: Partial<FakeItem> = {}): FakeItem {
  return { id, app: 'livediagram', name: `Item ${id}`, updatedAt: Date.UTC(2026, 9, 1), ...extra };
}

async function begin(t: ReturnType<typeof testContext>, call = PERSONAL, id = 'ex_1') {
  const started = await startJob(t.ctx, call, id, t.clock.now);
  expect(started.ok).toBe(true);
}

describe('an export changed while a chunk waits', () => {
  it('removed as its zip is finished, keeps no file and no rows', async () => {
    const t = testContext();
    t.sources.items = [item('A', { threads: [thread('user_ada', 'mine')] })];
    await begin(t);
    const resume = t.bucket.resumeMultipartUpload.bind(t.bucket);
    t.bucket.resumeMultipartUpload = (key, uploadId) => {
      const upload = resume(key, uploadId);
      const complete = upload.complete.bind(upload);
      return {
        ...upload,
        complete: async (parts) => {
          await removeJob(t.ctx);
          return complete(parts);
        },
      };
    };
    expect((await runChunk(t.ctx)).alarmAt).toBeNull();
    expect(t.store.job()).toBeNull();
    expect(t.bucket.objects.size).toBe(0);
    expect(t.store.comments()).toEqual([]);
    expect(t.sources.readyCalls).toEqual([]);
  });

  it('removed at any wait, writes nothing back', async () => {
    for (const at of ['list', 'item', 'failing item', 'upload'] as const) {
      const t = testContext();
      t.sources.items = [item('A', { threads: [thread('user_ada', 'mine')] })];
      await begin(t);
      if (at === 'list') {
        const list = t.sources.listItems;
        t.sources.listItems = async (...args) => {
          await removeJob(t.ctx);
          return list(...args);
        };
      } else if (at === 'failing item') {
        t.store.next = () => {
          t.store.forget();
          throw new Error('storage');
        };
      } else if (at === 'item') {
        const read = t.sources.doors.exportFile;
        t.sources.doors.exportFile = async (...args) => {
          await removeJob(t.ctx);
          return read(...args);
        };
      } else {
        const create = t.bucket.createMultipartUpload.bind(t.bucket);
        t.bucket.createMultipartUpload = async (key) => {
          await removeJob(t.ctx);
          return create(key);
        };
        const resume = t.bucket.resumeMultipartUpload.bind(t.bucket);
        t.bucket.resumeMultipartUpload = (key, uploadId) => {
          const upload = resume(key, uploadId);
          // R2 answering the abort with an error stops nothing.
          const abort = async () => {
            await upload.abort();
            throw new Error('r2 down');
          };
          return { ...upload, abort };
        };
      }
      expect((await runChunk(t.ctx)).alarmAt, at).toBeNull();
      expect(t.store.job(), at).toBeNull();
      expect(t.store.comments(), at).toEqual([]);
      expect(t.store.entryStats().count, at).toBe(0);
      expect(t.bucket.objects.size, at).toBe(0);
      if (at !== 'failing item')
        expect(
          [...t.bucket.uploads.values()].every((u) => u.aborted),
          at,
        ).toBe(true);
    }
  });

  it('a new one begun while accounts is told of the last is left as it is', async () => {
    const t = testContext();
    await begin(t);
    t.sources.ready = async () => {
      await begin(t, PERSONAL, 'ex_2');
    };
    await runChunk(t.ctx);
    expect(t.store.job()).toMatchObject({ id: 'ex_2', status: 'running', finishedAt: null });
  });
});

describe('a chunk the runtime stops part way', () => {
  it('counts, so an export no chunk can get through fails and says so', async () => {
    const t = testContext();
    t.sources.items = [item('A')];
    await begin(t);
    const stopped = vi.fn(() => new Promise<never>(() => {}));
    t.sources.doors.exportFile = stopped;
    for (let i = 1; i <= EXPORT_FAILURES_MAX; i++) {
      void runChunk(t.ctx);
      await vi.waitFor(() => expect(stopped).toHaveBeenCalledTimes(i));
      expect(t.store.job()!.failures).toBe(i);
    }
    await runChunk(t.ctx);
    expect(t.store.job()!.status).toBe('failed');
    expect(t.sources.readyCalls[0]).toMatchObject({ status: 'failed' });
  });

  it('tries the email of a failed export again', async () => {
    const t = testContext();
    await begin(t);
    const job = t.store.job()!;
    job.failures = EXPORT_FAILURES_MAX;
    t.store.save(job);
    t.sources.readyFails = 1;
    expect((await runChunk(t.ctx)).alarmAt).toBe(t.clock.now + NOTIFY_RETRY_MS);
    await runChunk(t.ctx);
    expect(t.sources.readyCalls[0]).toMatchObject({ status: 'failed' });
  });
});
