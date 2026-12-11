import { beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('../person/profiles', () => import('../test-profiles'));
import { cpuBudgetMs, cpuMsOfAsync } from '@liveworkspace/vitest-config/cpu-time';
import type { KnowledgeOverviewResponse } from '@liveknowledge/api-schema';
import { clearTestProfiles, setTestProfile } from '../test-profiles';
import { commentLine } from '../knowledge/insights-lists';
import {
  mostFollowedRead,
  mostLikedRead,
  openThreadsRead,
  waitingApprovalsRead,
} from '../knowledge/insights-lists';
import { knowledgeKit, page, type Kit, type Who } from './knowledge-test-kit';

// Insights' lists from what the room keeps (docs/specs/030-knowledgebase/insights.md "The cards"; Work Tracker 1701,
// 1702, 1705): open comments, pages waiting for approval, Most Liked, Most Followed and Pages With the Best Health,
// all in the overview's one read, for every role that sees Insights, with no account id on the wire.

const DAY = 86_400_000;
let kit: Kit;
beforeEach(async () => {
  clearTestProfiles();
  kit = await knowledgeKit();
  // The room's tables are made by the first route that touches it.
  await overview();
});

async function overview(who: Who = 'editor') {
  return (
    await kit.call(who, 'GET', '/api/documents/kb/knowledge')
  ).json<KnowledgeOverviewResponse>();
}

const thread = (tab: string, id: string, at: number, comments: unknown, resolved = 0) =>
  kit.db.sql
    .prepare(
      `INSERT INTO page_threads (tab, id, created_at, created_by, updated_at, resolved, comments)
       VALUES (?, ?, ?, 'user_o', ?, ?, ?)`,
    )
    .run(
      tab,
      id,
      at,
      at,
      resolved,
      typeof comments === 'string' ? comments : JSON.stringify(comments),
    );
const comment = (text: string, extra: object = {}) => ({
  id: 'c',
  text,
  createdAt: 1,
  authorName: 'Priya',
  authorColor: '#000',
  by: 'k',
  authorId: 'user_p',
  ...extra,
});

describe('open comments', () => {
  it('lists open threads oldest first with the first comment’s first line, its writer and replies', async () => {
    thread('holidays', 't2', 200, [comment('Second\nmore'), comment('a reply')]);
    thread('deploys', 't1', 100, [
      comment('  \nFriday deploys are back?', { ai: true, agent: 'Claude', authorName: 'Thomas' }),
    ]);
    thread('deploys', 't3', 50, [comment('resolved one')], 1);
    thread('deploys', 't4', 60, 'not json');
    thread('gone', 't5', 10, [comment('on a page that is gone')]);
    const { openComments } = await overview('viewer');
    expect(openComments!.total).toBe(2);
    expect(openComments!.threads).toEqual([
      {
        tab: 'deploys',
        title: 'Deploys',
        id: 't1',
        line: 'Friday deploys are back?',
        author: 'Thomas',
        ai: true,
        agent: 'Claude',
        createdAt: 100,
        replies: 0,
      },
      {
        tab: 'holidays',
        title: 'Holidays',
        id: 't2',
        line: 'Second',
        author: 'Priya',
        createdAt: 200,
        replies: 1,
      },
    ]);
    expect(JSON.stringify(openComments)).not.toContain('user_p');
  });

  it('cuts a long first line, and answers none with nothing open', async () => {
    expect((await overview()).openComments).toEqual({ total: 0, threads: [] });
    expect(commentLine('x'.repeat(400))).toHaveLength(160);
    expect(commentLine('x'.repeat(400)).endsWith('…')).toBe(true);
    expect(commentLine(null)).toBe('');
  });
});

describe('waiting for approval', () => {
  it('lists pending pages longest waiting first, naming who asked, an agent’s with its name', async () => {
    setTestProfile('user_o', 'Thomas Owner');
    kit.db.sql.exec(`
      INSERT INTO page_approvals (tab, state, requested_by, requested_at, requested_agent)
        VALUES ('holidays', 'pending', 'user_o', 300, 'Claude'),
               ('deploys', 'pending', 'user_nobody', 100, NULL),
               ('rollbacks', 'approved', 'user_o', 50, NULL);
    `);
    for (const who of ['editor', 'participant', 'viewer'] as const) {
      const { approvals } = await overview(who);
      expect(approvals).toEqual({
        total: 2,
        pages: [
          { tab: 'deploys', title: 'Deploys', requestedAt: 100 },
          {
            tab: 'holidays',
            title: 'Holidays',
            requestedAt: 300,
            by: { name: 'Thomas Owner', color: '#0ea5e9' },
            agent: 'Claude',
          },
        ],
      });
      expect(JSON.stringify(approvals)).not.toContain('user_');
    }
  });
});

describe('Most Liked and Most Followed', () => {
  const react = (tab: string, emoji: string, person: string, at: number) =>
    kit.db.sql
      .prepare(
        `INSERT INTO page_reactions (tab, emoji, person, by_key, name, at) VALUES (?, ?, ?, ?, ?, ?)`,
      )
      .run(tab, emoji, person, `k-${person}`, person, at);
  const follow = (tab: string, person: string, scope: 'page' | 'section', at: number) =>
    kit.db.sql
      .prepare(`INSERT INTO page_watchers (tab, person, scope, at) VALUES (?, ?, ?, ?)`)
      .run(tab, person, scope, at);

  it('ranks pages by reactions in 30 days with their top emoji, and by followers of either scope', async () => {
    const now = Date.now();
    react('holidays', '👍', 'a', now - DAY);
    react('holidays', '👍', 'b', now - DAY);
    react('holidays', '🎉', 'c', now);
    react('deploys', '❤️', 'a', now);
    // Older than 30 days, and on a page that is gone.
    react('deploys', '👍', 'b', now - 31 * DAY);
    react('gone', '👍', 'a', now);
    follow('rollbacks', 'a', 'page', 1);
    follow('rollbacks', 'b', 'section', 2);
    follow('deploys', 'a', 'section', 3);
    follow('gone', 'a', 'page', 4);
    const read = await overview('link');
    expect(read.mostLiked).toEqual([
      { tab: 'holidays', title: 'Holidays', reactions: 3, emoji: '👍', emojiCount: 2 },
      { tab: 'deploys', title: 'Deploys', reactions: 1, emoji: '❤️', emojiCount: 1 },
    ]);
    expect(read.mostFollowed).toEqual([
      { tab: 'rollbacks', title: 'Rollbacks', followers: 2 },
      { tab: 'deploys', title: 'Deploys', followers: 1 },
    ]);
  });

  it('answers empty lists with no reactions or followers', async () => {
    const read = await overview();
    expect(read.mostLiked).toEqual([]);
    expect(read.mostFollowed).toEqual([]);
  });
});

describe('Pages With the Best Health', () => {
  it('lists the highest scores with their owner’s name, never a page the low list names', async () => {
    setTestProfile('user_o', 'Thomas Owner');
    await kit.call('editor', 'PUT', '/api/documents/kb/pages/deploys/knowledge', {
      owner: 'user_o',
    });
    const read = await overview('viewer');
    const low = new Set(read.lowHealth!.map((p) => p.tab));
    expect(read.bestHealth!.length + low.size).toBe(3);
    for (const p of read.bestHealth!) expect(low.has(p.tab)).toBe(false);
    const scores = read.bestHealth!.map((p) => p.score);
    expect(scores).toEqual([...scores].sort((a, b) => b - a));
    const deploys = read.bestHealth!.find((p) => p.tab === 'deploys');
    if (deploys) expect(deploys.owner).toEqual({ name: 'Thomas Owner', color: '#0ea5e9' });
    expect(JSON.stringify(read.bestHealth)).not.toContain('user_o');
  });
});

// The lists' cost at 500 pages, each with an open thread, a waiting approval, three reactions and two followers.
describe('at 500 pages', () => {
  it('reads each list in one statement, within its budget', async () => {
    const many = Array.from({ length: 500 }, (_, at) => page(`p${at}`, `Page ${at}`, []));
    const big = await knowledgeKit({}, many);
    await big.call('editor', 'GET', '/api/documents/kb/knowledge');
    const now = Date.now();
    const long = JSON.stringify([
      comment('A comment. '.repeat(200)),
      comment('reply'),
      comment('reply'),
    ]);
    big.db.sql.exec('BEGIN');
    for (let at = 0; at < 500; at++) {
      const tab = `p${at}`;
      big.db.sql
        .prepare(
          `INSERT INTO page_threads (tab, id, created_at, created_by, updated_at, resolved, comments)
           VALUES (?, 'th', ?, 'u', ?, 0, ?)`,
        )
        .run(tab, at, at, long);
      big.db.sql
        .prepare(
          `INSERT INTO page_approvals (tab, state, requested_by, requested_at) VALUES (?, 'pending', 'u', ?)`,
        )
        .run(tab, at);
      for (const person of ['a', 'b', 'c'])
        big.db.sql
          .prepare(
            `INSERT INTO page_reactions (tab, emoji, person, by_key, name, at) VALUES (?, '👍', ?, ?, ?, ?)`,
          )
          .run(tab, person, person, person, now - at);
      for (const person of ['a', 'b'])
        big.db.sql
          .prepare(`INSERT INTO page_watchers (tab, person, scope, at) VALUES (?, ?, 'page', ?)`)
          .run(tab, person, at);
    }
    big.db.sql.exec('COMMIT');
    const prepare = vi.spyOn(big.db.env.DOCUMENT_DB, 'prepare');
    let threads: Awaited<ReturnType<typeof openThreadsRead>> = [];
    const spent = await cpuMsOfAsync(async () => {
      threads = await openThreadsRead(big.db.env, 'kb');
      await waitingApprovalsRead(big.db.env, 'kb');
      await mostLikedRead(big.db.env, now);
      await mostFollowedRead(big.db.env);
    });
    console.info('[insights] four lists at 500 pages in', spent.toFixed(1), 'ms CPU');
    expect(prepare).toHaveBeenCalledTimes(4);
    expect(threads).toHaveLength(50);
    expect(threads[0]!.total).toBe(500);
    expect(threads[0]!.text!.length).toBeLessThanOrEqual(400);
    expect(spent).toBeLessThan(cpuBudgetMs(150));
  });
});
