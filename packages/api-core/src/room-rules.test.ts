import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  MAX_TAB_ID_LEN,
  admitFrame,
  claimedName,
  createHelloPresence,
  resolveCatchup,
  type HelloSession,
} from './room-rules';

// What a hello may say of its sender, and the two pure ladders. Each product's room-rules.test.ts runs its own binding.

const PICTURE = 'https://pictures.test/ana';
const hello = createHelloPresence({
  nameOf: claimedName,
  isSafeColour: (c) => !c.includes('url('),
  isPictureUrl: (p): p is string => p === PICTURE,
  logsRefused: (p) => p !== undefined,
});
const session: HelloSession = { presenceId: 'p1', verifiedRole: 'view', account: true };
const info = vi.spyOn(console, 'info').mockImplementation(() => undefined);
afterEach(() => void info.mockClear());

describe('a hello', () => {
  it('never says who its sender is, or what they may do', () => {
    const claimed = {
      id: 'p9',
      role: 'edit',
      key: 'theirs',
      admin: true,
      name: 'Ana',
      color: 'red',
    };
    expect(hello(claimed as never, session)).toEqual({
      id: 'p1',
      name: 'Ana',
      color: 'red',
      role: 'view',
    });
    expect(hello(claimed as never, { ...session, collabKey: 'mine' }).key).toBe('mine');
  });

  it('is cut to what the attachment holds, and read as nothing where it says nothing', () => {
    const long = 'x'.repeat(500);
    const cut = hello({ name: long, color: long, tabId: long }, session);
    expect([cut.name.length, cut.color.length, cut.tabId!.length]).toEqual([
      120,
      64,
      MAX_TAB_ID_LEN,
    ]);
    for (const claimed of [null, undefined, { name: 4, color: 5, tabId: 6 }]) {
      expect(hello(claimed as never, session)).toEqual({
        id: 'p1',
        name: '',
        color: '',
        role: 'view',
      });
    }
    expect(hello({ color: 'url(https://x.test)' }, session).color).toBe('');
  });

  it('keeps an account’s picture, and says why it refused another', () => {
    expect(hello({ picture: PICTURE }, session).picture).toBe(PICTURE);
    expect(info).not.toHaveBeenCalled();
    expect(hello({ picture: 'https://elsewhere.test/' }, session)).not.toHaveProperty('picture');
    expect(info).toHaveBeenLastCalledWith('[profile-picture] rejected', 'invalid_url');
    const guest = { ...session, account: false };
    expect(hello({ picture: PICTURE }, guest)).not.toHaveProperty('picture');
    expect(info).toHaveBeenLastCalledWith('[profile-picture] rejected', 'not_account');
  });

  it('shows the name the server knows where the product has one', () => {
    const named = createHelloPresence<HelloSession, [string]>({
      nameOf: (_claimed, _session, known) => known,
      isSafeColour: () => true,
      isPictureUrl: (p): p is string => p === PICTURE,
      logsRefused: () => false,
    });
    expect(named({ name: 'Boss', picture: 'x' }, session, 'Ana').name).toBe('Ana');
    expect(info).not.toHaveBeenCalled();
  });
});

describe('what a returning client is sent', () => {
  const opLog = [5, 6, 7].map((seq) => ({ seq, from: 'p', op: seq }));
  const room = { epoch: 'e1', seq: 7, opLog };
  it.each([
    ['nothing when it is up to date', { epoch: 'e1', lastSeq: 7 }, [], false],
    ['what it missed', { epoch: 'e1', lastSeq: 5 }, [6, 7], false],
    ['everything kept, right at the log’s floor', { epoch: 'e1', lastSeq: 4 }, [5, 6, 7], false],
    ['a fresh start when the log no longer reaches back', { epoch: 'e1', lastSeq: 3 }, [], true],
    ['the whole log when it is new', { epoch: null, lastSeq: 0 }, [5, 6, 7], false],
    ['a fresh start from another room instance', { epoch: 'e0', lastSeq: 2 }, [], true],
    ['a fresh start when it cannot say which', { epoch: null, lastSeq: 2 }, [], true],
  ])('is %s', (_what, asked, seqs, resync) => {
    const sent = resolveCatchup(asked, room);
    expect([sent.ops.map((o) => o.seq), sent.resync]).toEqual([seqs, resync]);
  });

  it('is a fresh start when the room has moved on with an empty log', () => {
    const empty = { epoch: 'e1', seq: 7, opLog: [] };
    expect(resolveCatchup({ epoch: 'e1', lastSeq: 3 }, empty).resync).toBe(true);
  });
});

describe('the flood cap', () => {
  it('lets a window’s frames through to the cap, and never extends it for a flood', () => {
    const first = admitFrame(undefined, 100, 2);
    expect(first).toEqual({ admit: true, rate: { count: 1, windowStart: 100 } });
    const second = admitFrame(first.rate, 200, 2);
    expect(second).toEqual({ admit: true, rate: { count: 2, windowStart: 100 } });
    expect(admitFrame(second.rate, 300, 2)).toEqual({ admit: false, rate: second.rate });
    expect(admitFrame(second.rate, 1100, 2).rate).toEqual({ count: 1, windowStart: 1100 });
  });
});
