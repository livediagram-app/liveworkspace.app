// An offline plan's comment threads (docs/specs/026-plan/items.md "Comments", "Offline projects"): stored in its
// own record as `threads`, beside its items, and written by offline-thread-write.ts, serialised with the record's other
// writes. A thread write on its way as the page goes is kept until it has landed (offline-writes.ts).
import { newThreadId, type CardThread } from '@liveplanner/project';
import { debugLog } from '@liveworkspace/workbench/lib/debug-log';
import type { ThreadAction, ThreadAnswer, ThreadWriter } from '../api/card-threads';
import { offlineGetRecord, offlineUpdateRecord, serializeOfflineWrite } from './offline-store';
import { recordThreads, withThreadWrite } from './offline-thread-write';
import { noteWritesRecord, sendOfflineWrite } from './offline-writes';

export async function offlineFetchThreads(projectId: string): Promise<CardThread[]> {
  const rec = await offlineGetRecord(projectId);
  noteWritesRecord(rec);
  return rec ? recordThreads(rec) : [];
}

/** One thread action on an offline plan, as the api would answer it. */
export async function offlineWriteThread(
  projectId: string,
  action: ThreadAction,
  who: ThreadWriter,
): Promise<ThreadAnswer> {
  const made = { threadId: newThreadId(), commentId: crypto.randomUUID(), at: Date.now() };
  const answer = await sendOfflineWrite(
    projectId,
    { kind: 'thread', action, who, made },
    (rec) => withThreadWrite(rec, action, who, made).rec,
    () =>
      serializeOfflineWrite(async () => {
        let out: ReturnType<typeof withThreadWrite> | undefined;
        await offlineUpdateRecord(projectId, (stored) => {
          out = withThreadWrite(stored, action, who, made);
          return out.rec === stored ? undefined : out.rec;
        });
        // The change ran (or threw): a resolved update always read the record.
        return out!;
      }),
  );
  debugLog('[threads] threads.offline.write', { kind: action.kind });
  return answer;
}
