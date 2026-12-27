import { DatabaseSync } from 'node:sqlite';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ItemSql } from '@liveworkspace/index-app';
import { nodeItemSql } from '@liveworkspace/index-app/testing';
import type { DocumentEnv } from '../types';
import { WORK_FAILED_RETRY_MS, runKnowledgeWork } from './knowledge-turn';
import { dueWork, knowledgeWorkDueAt, oweWork } from './knowledge-work';
import { SOURCE_SYNC_KEY, oweSourceWork, setKnowledgeSourcesClientForTests } from './source-work';

// What a turn does with the work it runs (blueprint knowledge-package.md "Wiring"): work asked for again while it
// runs is owed still, so the index is told of a course passed while the last push was in flight.
const push = vi.hoisted(() => ({ run: async (): Promise<number | null> => null }));
vi.mock('./course-push', () => ({ pushCourses: () => push.run() }));
vi.mock('./source-settings', () => ({
  readSourceSettings: async () => ({ connected: true, folderId: null, folderName: null }),
}));

const NOW = 1_000_000;
let sql: ItemSql;
const owe = (dueAt: number) => oweWork(sql, { kind: 'courses', key: 'inbox', dueAt, payload: '' });
const turn = (now = NOW) => runKnowledgeWork({} as DocumentEnv, sql, 'kb', now);

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  sql = nodeItemSql(new DatabaseSync(':memory:'));
  sql.exec(`CREATE TABLE knowledge_work (
    kind TEXT NOT NULL, key TEXT NOT NULL, due_at INTEGER NOT NULL, payload TEXT NOT NULL DEFAULT '',
    PRIMARY KEY (kind, key))`);
  push.run = async () => null;
  owe(NOW);
});

describe('runKnowledgeWork', () => {
  it('forgets work that is done, and tries standing work that failed again in an hour', async () => {
    expect(await turn()).toBeNull();
    owe(NOW);
    push.run = async () => {
      throw new Error('down');
    };
    expect(await turn()).toBe(NOW + WORK_FAILED_RETRY_MS);
  });

  it("keeps the daily look at the sources through an outage, and drops one source's failed read", async () => {
    await turn();
    setKnowledgeSourcesClientForTests({
      sources: async () => {
        throw new Error('index away');
      },
      text: async () => null,
    });
    oweSourceWork(sql, SOURCE_SYNC_KEY, NOW);
    oweSourceWork(sql, 'd1', NOW);
    expect(await turn()).toBe(NOW + WORK_FAILED_RETRY_MS);
    expect(dueWork(sql, NOW + WORK_FAILED_RETRY_MS, 9).map((w) => w.key)).toEqual([
      SOURCE_SYNC_KEY,
    ]);
    setKnowledgeSourcesClientForTests(null);
  });

  it('puts work off to when it asks to be tried again', async () => {
    push.run = async () => NOW + 5_000;
    expect(await turn()).toBe(NOW + 5_000);
  });

  it('keeps work asked for again while it ran', async () => {
    push.run = async () => {
      owe(NOW + 60_000);
      return null;
    };
    expect(await turn()).toBe(NOW + 60_000);
    // Asked for again and to be tried again: whichever is sooner.
    push.run = async () => {
      owe(NOW + 70_000);
      return NOW + 300_000;
    };
    expect(await turn(NOW + 60_000)).toBe(NOW + 70_000);
  });

  it('picks work cut short up again, and not while it still runs', async () => {
    push.run = async () => {
      expect(dueWork(sql, NOW + 1_000, 3)).toEqual([]);
      expect(knowledgeWorkDueAt(sql)).toBeGreaterThan(NOW);
      return null;
    };
    await turn();
  });
});
