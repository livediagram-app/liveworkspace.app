// What a Forum post is written about may go while the check reads it (up to its timeout), in another tab or by its
// author (liveworkspace/docs/specs/007-community/community.md "Forum routes"): the write answers as if it had never
// been there, stores nothing, and is never a failure of the service's.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import worker from '../index';
import type { Env, ForumAi } from '../env';
import { likedPostIds, recordCopy, recordReport, setLike } from '../engagement';
import { testDb, type TestDb } from '../test-sqlite-d1';
import { recordForumReport, setAnswer, setReaction } from './store';

vi.mock('./account', () => ({
  forumAccountOf: async (request: Request) => request.headers.get('X-Test-Person'),
}));

const ctx = {
  waitUntil: () => {},
  passThroughOnException: () => {},
} as unknown as ExecutionContext;
const AUTHOR = { name: 'Ada', color: '#f97316' };
const TOPIC = {
  category: 'question',
  app: 'livediagram.app',
  title: 'How do I export?',
  body: 'Is there a way?',
};

let db: TestDb;
// Run once, while the next check reads.
let during: () => void = () => {};

beforeEach(() => {
  during = () => {};
  const AI: ForumAi = {
    run: async () => {
      during();
      return { response: { safe: true } };
    },
  };
  db = testDb({ ENVIRONMENT: 'production', AI });
  vi.spyOn(console, 'info').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

const call = (method: string, path: string, body: Record<string, unknown>, on: Env = db.env) =>
  worker.fetch(
    new Request(`https://liveworkspace.app/api/community/forum${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        Origin: 'https://liveworkspace.app',
        'X-Test-Person': 'user_ada',
      },
      body: JSON.stringify({ author: AUTHOR, ...body }),
    }),
    on,
    ctx,
  );
const topic = async () => {
  const res = await call('POST', '/topics', TOPIC);
  expect(res.status).toBe(201);
  return (await res.json<{ topic: { id: string } }>()).topic.id;
};
const count = () => db.sql.prepare('SELECT COUNT(*) AS n FROM forum_posts').get()!.n;

describe('a write checked while what it is about goes', () => {
  it('answers 404 to a reply whose topic was deleted, and stores nothing', async () => {
    const id = await topic();
    during = () => void db.sql.prepare('DELETE FROM forum_posts WHERE id = ?').run(id);
    const res = await call('POST', `/topics/${id}/replies`, { body: 'Use Export.' });
    expect(res.status).toBe(404);
    expect(count()).toBe(0);
  });

  it('answers 404 to a reply whose topic was hidden, as before the check', async () => {
    const id = await topic();
    during = () =>
      void db.sql.prepare("UPDATE forum_posts SET state = 'hidden' WHERE id = ?").run(id);
    expect((await call('POST', `/topics/${id}/replies`, { body: 'Use Export.' })).status).toBe(404);
    expect(count()).toBe(1);
  });

  it('answers 404 to an edit of a post deleted meanwhile, and 409 to one hidden meanwhile', async () => {
    const gone = await topic();
    during = () => void db.sql.prepare('DELETE FROM forum_posts WHERE id = ?').run(gone);
    const edit = { title: 'How do I now?', body: 'Asked again, better.' };
    expect((await call('PATCH', `/posts/${gone}`, edit)).status).toBe(404);
    during = () => {};
    const hidden = await topic();
    during = () =>
      void db.sql.prepare("UPDATE forum_posts SET state = 'hidden' WHERE id = ?").run(hidden);
    const res = await call('PATCH', `/posts/${hidden}`, edit);
    expect([res.status, await res.json()]).toEqual([409, { error: 'post_hidden' }]);
  });
});

it('takes a like, copy, report, reaction or answer for a post just removed as nothing, never an error', async () => {
  const id = await topic();
  expect(await setLike(db.env, 'gone', 'key', true, 'net')).toBe(0);
  expect(await likedPostIds(db.env, 'key', ['gone'])).toEqual(new Set());
  await recordCopy(db.env, 'gone', 'copier', 'net');
  expect(await recordReport(db.env, 'gone', 'key', 'net', 'spam', null)).toBe(false);
  expect(await recordForumReport(db.env, 'gone', 'key', 'net', 'spam', null, 1)).toBe(false);
  await setReaction(db.env, 'gone', 'user_ada', 'thanks', true, 1);
  await setAnswer(db.env, id, 'gone');
  expect(db.sql.prepare('SELECT answer_id FROM forum_posts').get()!.answer_id).toBeNull();
});
