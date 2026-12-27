// The work a knowledgebase's alarm does on a turn (knowledge-work.ts): the conflict checks that are due, and the
// emails. A few a turn, each outside any transaction; what is left is due again at once.
import type { ItemSql } from '@liveworkspace/index-app';
import type { DocumentEnv } from '../types';
import { pushCourses } from './course-push';
import { runConflictCheck } from './conflict-check';
import { dueWork, endWork, knowledgeWorkDueAt, startWork, type Work } from './knowledge-work';
import { runKnowledgeEmail } from './knowledge-emails';
import { runWatchWork } from './watch-work';
import { SOURCE_SYNC_KEY, runSourceWork } from './source-work';

/** Pieces of work one turn does: each may be a model call of some seconds. */
const WORK_PER_TURN = 3;

/** How long standing work that threw waits before it is tried again. Safe range 15 minutes to a day: under it an
 *  outage is asked over and over, over it a chosen folder waits a day to be read. */
export const WORK_FAILED_RETRY_MS = 60 * 60_000;

// Work that owes itself again (the daily looks, the pushes) must not end on an error: nothing else would start it.
// A conflict check and one source's read are owed again by the next save, change or daily look.
const standing = (work: Work): boolean =>
  work.kind !== 'conflict' && (work.kind !== 'source' || work.key === SOURCE_SYNC_KEY);

/** Do what is due; answer when the next piece is. */
export async function runKnowledgeWork(
  env: DocumentEnv,
  sql: ItemSql,
  documentId: string,
  now: number,
): Promise<number | null> {
  for (const work of dueWork(sql, now, WORK_PER_TURN)) {
    let again: number | null = null;
    const lease = startWork(sql, work, now);
    try {
      again =
        work.kind === 'conflict'
          ? await runConflictCheck(env, documentId, work, now)
          : work.kind === 'watch'
            ? await runWatchWork(env, documentId, work, now)
            : work.kind === 'source'
              ? await runSourceWork(env, sql, documentId, work, now)
              : work.kind === 'courses'
                ? await pushCourses(env, documentId, now)
                : await runKnowledgeEmail(env, documentId, work, now);
    } catch (error) {
      if (standing(work)) again = now + WORK_FAILED_RETRY_MS;
      console.warn('[knowledge] work failed', {
        documentId,
        kind: work.kind,
        error: String(error),
      });
    }
    endWork(sql, work, lease, again);
  }
  return knowledgeWorkDueAt(sql);
}
