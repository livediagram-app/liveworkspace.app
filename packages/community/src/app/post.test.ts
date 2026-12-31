import { describe, expect, it } from 'vitest';
import {
  checkCommunityPost,
  communityCheckDueAt,
  openCommunityCode,
  type CommunityCheck,
  type CommunityPost,
} from './post';

// A room asks where its Community post stands on its alarm, then re-arms for communityCheckDueAt(post). Without the
// service (no COMMUNITY_KEY) there is nothing to ask, and the answer must still move the next check on: a stale
// `checkedAt` put the alarm in the past, so it rang back to back.

const ROW = {
  share_code: 'CODE2345',
  author_id: 'user_a',
  post_id: 'p1',
  title: 'A post',
  anonymous: 0,
  hidden_at: null,
  sent_state: 'listed',
  checked_at: 1_000,
};

const db = {
  prepare: () => ({ first: async () => ROW }),
} as unknown as CommunityCheck['db'];

describe('checkCommunityPost without the service', () => {
  it('counts the check as made, so the next one is due in the future', async () => {
    const now = 5_000_000;
    const post = await checkCommunityPost({
      env: {},
      db,
      service: {} as CommunityCheck['service'],
      documentId: 'd1',
      meta: null,
      states: null,
      indexAs: () => null,
      now,
    } as CommunityCheck);
    expect(post?.checkedAt).toBe(now);
    expect(communityCheckDueAt(post)).toBeGreaterThan(now);
  });
});

// A post opens its document from its own row alone, so a post closed since before the spaces' rule must not open one
// just because the rule changed (community.md "Posts closed before this rule").
describe('openCommunityCode', () => {
  const post = (sentState: CommunityPost['sentState'], over: Partial<CommunityPost> = {}) =>
    ({
      authorId: 'user_a',
      shareCode: 'CODE2345',
      hiddenAt: null,
      sentState,
      ...over,
    }) as CommunityPost;
  const TEAM = { ownerId: 'user_a', teamId: 'team_1' };
  const OWN = { ownerId: 'user_a', teamId: null };
  const THEIRS = { ownerId: 'user_b', teamId: null };

  it('opens a post in a shared space only once it was heard listed by the spaces’ rule', () => {
    for (const where of [TEAM, THEIRS]) {
      expect(openCommunityCode({}, post('listed'), where)).toBe('CODE2345');
      for (const state of ['closed', 'public', 'away', null] as const)
        expect(openCommunityCode({}, post(state), where)).toBeNull();
    }
  });

  it('opens one on its publisher’s own work as before', () => {
    // By either name of their own space: a file that takes its id keeps its post open.
    const named = { ownerId: 'user_a', teamId: 'my_user_a' };
    for (const where of [OWN, named])
      for (const state of ['listed', 'public', null] as const)
        expect(openCommunityCode({}, post(state), where)).toBe('CODE2345');
    // Somebody else's file there, or theirs in another's space, opens by the spaces' rule.
    for (const where of [
      { ownerId: 'user_b', teamId: 'my_user_a' },
      { ownerId: 'user_a', teamId: 'my_user_b' },
    ])
      expect(openCommunityCode({}, post('public'), where)).toBeNull();
  });

  it('never opens a hidden or withdrawn post, a document that is gone, or with the Community off', () => {
    expect(openCommunityCode({}, post('listed', { hiddenAt: 1 }), TEAM)).toBeNull();
    expect(openCommunityCode({}, post('withdrawn'), OWN)).toBeNull();
    expect(openCommunityCode({}, post('listed'), null)).toBeNull();
    expect(openCommunityCode({ COMMUNITY_ENABLED: 'off' }, post('listed'), OWN)).toBeNull();
  });
});
