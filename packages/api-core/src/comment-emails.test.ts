import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  createCommentEmails,
  ownerMissedMention,
  type CommentEmailBindings,
  type EmailedComment,
  type NewComments,
} from './comment-emails';

type Env = { email: boolean };
type Bindings = CommentEmailBindings<Env, EmailedComment, string>;
type Send = Extract<Bindings['mentions'], { from: 'comment' }>['send'];

const OWNER = 'user_owner';
const ANA = 'user_ana';
const on = { email: true };
const names = (userId: string | null, memberId?: string) => ({
  userId,
  ...(memberId ? { memberId } : {}),
  name: 'X',
  handle: 'x',
});
const posted = (over: Partial<NewComments<EmailedComment, string>> = {}) => ({
  item: { id: 'D', ownerId: OWNER, name: 'Roadmap', teamId: 'team' },
  authorId: ANA,
  authorName: 'Ana',
  authorFallbackName: 'ana@x.test',
  agent: false,
  comments: () => [{ id: 'c1', mentions: [names(OWNER)] }],
  at: 't1',
  ...over,
});
const enabled = (env: Env) => env.email;

afterEach(() => vi.restoreAllMocks());

describe('mentions sent with the comment', () => {
  function kit(send: Send = async () => [{ commentId: 'c1', userId: OWNER }]) {
    const emailOwner = vi.fn<Bindings['emailOwner']>(async () => {});
    const mentions = vi.fn<Send>(send);
    const emailComments = createCommentEmails<Env, EmailedComment, string>({
      enabled,
      emailOwner,
      mentions: { from: 'comment', send: mentions },
    });
    return { emailComments, emailOwner, mentions };
  }

  it('sends the mentions, and no new-comment email to an owner they reached', async () => {
    const { emailComments, emailOwner, mentions } = kit();
    await emailComments(on, posted());
    expect(mentions).toHaveBeenCalledWith(on, {
      item: { id: 'D', ownerId: OWNER, name: 'Roadmap', teamId: 'team' },
      authorId: ANA,
      authorFallbackName: 'ana@x.test',
      comments: [{ id: 'c1', mentions: [names(OWNER)] }],
      at: 't1',
    });
    expect(emailOwner).not.toHaveBeenCalled();
  });

  it('sends the owner’s email when theirs did not go, though another’s did', async () => {
    const { emailComments, emailOwner } = kit(async () => [{ commentId: 'c1', userId: 'user_b' }]);
    await emailComments(on, posted());
    expect(emailOwner).toHaveBeenCalledWith(
      on,
      { id: 'D', ownerId: OWNER, name: 'Roadmap', teamId: 'team' },
      'Ana',
      false,
    );
  });

  it('sends the owner’s email when the mentions threw', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { emailComments, emailOwner } = kit(() => Promise.reject(new Error('down')));
    await emailComments(on, posted());
    expect(emailOwner).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith('[comment-email] mentions_failed', { error: 'Error: down' });
  });

  it('holds it back only when every new comment reached the owner', async () => {
    const two = () => ['c1', 'c2'].map((id) => ({ id, mentions: [names(OWNER)] }));
    const one = kit();
    await one.emailComments(on, posted({ comments: two }));
    expect(one.emailOwner).toHaveBeenCalledTimes(1);
    const both = kit(async () => ['c1', 'c2'].map((commentId) => ({ commentId, userId: OWNER })));
    await both.emailComments(on, posted({ comments: two }));
    expect(both.emailOwner).not.toHaveBeenCalled();
  });

  it('knows an owner mentioned by their team membership alone', async () => {
    const { emailComments, emailOwner } = kit();
    await emailComments(
      on,
      posted({ comments: () => [{ id: 'c1', mentions: [names(null, 'm1')] }] }),
    );
    expect(emailOwner).not.toHaveBeenCalled();
  });

  it('tells an owner nobody mentioned at once, while the mentions are still going', async () => {
    let finish = () => {};
    const { emailComments, emailOwner } = kit(
      () => new Promise((resolve) => (finish = () => resolve([]))),
    );
    const done = emailComments(
      on,
      posted({ comments: () => [{ id: 'c1', mentions: [names('user_b')] }] }),
    );
    expect(emailOwner).toHaveBeenCalledTimes(1);
    finish();
    await done;
  });

  it('sends no mention for a token, on an item with no team, or when nobody is mentioned', async () => {
    const { emailComments, emailOwner, mentions } = kit();
    const { teamId: _none, ...alone } = posted().item;
    await emailComments(on, posted({ agent: true }));
    await emailComments(on, posted({ item: alone }));
    await emailComments(on, posted({ comments: () => [{ id: 'c1' }] }));
    expect(mentions).not.toHaveBeenCalled();
    expect(emailOwner.mock.calls.map(([, item, , ai]) => [item.teamId, ai])).toEqual([
      ['team', true],
      [null, false],
      ['team', false],
    ]);
  });

  it('sends the owner’s own comment to those it mentions, never to the owner', async () => {
    const { emailComments, emailOwner, mentions } = kit();
    const ana = () => [{ id: 'c1', mentions: [names(ANA)] }];
    await emailComments(on, posted({ authorId: OWNER, comments: ana }));
    await emailComments(on, posted({ authorId: OWNER, comments: () => [{ id: 'c2' }] }));
    expect(mentions).toHaveBeenCalledTimes(1);
    expect(emailOwner).not.toHaveBeenCalled();
  });

  it('reads no comment when nobody could be emailed, and sends nothing for none', async () => {
    const { emailComments, emailOwner, mentions } = kit();
    const comments = vi.fn(() => []);
    await emailComments({ email: false }, posted({ comments }));
    await emailComments(on, posted({ authorId: OWNER, agent: true, comments }));
    expect(comments).not.toHaveBeenCalled();
    await emailComments(on, posted({ comments }));
    expect([emailOwner.mock.calls.length, mentions.mock.calls.length]).toEqual([0, 0]);
  });
});

describe('mentions the editor asks for later', () => {
  function kit(takes = true) {
    const emailOwner = vi.fn<Bindings['emailOwner']>(async () => {});
    const ownerTakesMentions = vi.fn(async () => takes);
    const emailComments = createCommentEmails<Env, EmailedComment, string>({
      enabled,
      emailOwner,
      mentions: { from: 'request', ownerTakesMentions },
    });
    return { emailComments, emailOwner, ownerTakesMentions };
  }

  it('holds the owner’s email back when every comment mentions them and they take mentions', async () => {
    const { emailComments, emailOwner } = kit();
    await emailComments(on, posted());
    expect(emailOwner).not.toHaveBeenCalled();
    const off = kit(false);
    await off.emailComments(on, posted());
    expect(off.emailOwner).toHaveBeenCalledTimes(1);
  });

  it('sends it, asking nothing, for a token, no team, or a comment that leaves them out', async () => {
    const { emailComments, emailOwner, ownerTakesMentions } = kit();
    await emailComments(on, posted({ agent: true }));
    await emailComments(on, posted({ item: { ...posted().item, teamId: null } }));
    await emailComments(on, posted({ comments: () => [...posted().comments(), { id: 'c2' }] }));
    expect(emailOwner).toHaveBeenCalledTimes(3);
    expect(ownerTakesMentions).not.toHaveBeenCalled();
  });

  it('reads nothing for the owner’s own comment', async () => {
    const { emailComments, emailOwner } = kit();
    const comments = vi.fn(() => []);
    await emailComments(on, posted({ authorId: OWNER, comments }));
    expect([comments.mock.calls.length, emailOwner.mock.calls.length]).toEqual([0, 0]);
  });
});

describe('ownerMissedMention', () => {
  const owner = { id: 'm1', userId: OWNER };
  const ana = { id: 'm2', userId: ANA };
  const sent = { authorId: 'user_b', recipients: [ana, owner], emailed: ['m2'] };
  it('is an owner who was mentioned by somebody else and not emailed', () => {
    expect(ownerMissedMention(OWNER, sent)).toBe(true);
    expect(ownerMissedMention(OWNER, { ...sent, emailed: ['m1'] })).toBe(false);
    expect(ownerMissedMention(OWNER, { ...sent, recipients: [ana] })).toBe(false);
    expect(ownerMissedMention(OWNER, { ...sent, authorId: OWNER })).toBe(false);
  });
});
