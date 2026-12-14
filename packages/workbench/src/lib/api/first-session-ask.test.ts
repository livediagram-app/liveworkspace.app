import { afterEach, describe, expect, it, vi } from 'vitest';
import type { TokenAnswer, Wake } from '@liveworkspace/auth-client/token-answer';

// liveworkspace/docs/specs/003-accounts/accounts.md "An answer that never came", "Counted" (Work Tracker 1750).

const track = vi.hoisted(() => vi.fn());
vi.mock('../../bindings', () => ({ workbench: { track } }));

const { ACCOUNT_WAIT_TYPES, askFirstSession, asksBucket } = await import('./first-session-ask');
const { ACCOUNT_STALL_MS } = await import('../account-stall');

type Answer = TokenAnswer<string>;
const UNKNOWN = (reason: string): Answer => ({ kind: 'unknown', reason });
const SIGNED_IN: Answer = { kind: 'signed-in', session: 's' };
const SIGNED_OUT: Answer = { kind: 'signed-out' };

const quiet: Wake = () => () => {};

// The answers, one per ask, on a clock that moves only when told.
function setup(answers: Answer[], opts: { elapsedPerAsk?: number } = {}) {
  let clock = 1_000;
  const doc: EventTarget & { visibilityState: DocumentVisibilityState } = Object.assign(
    new EventTarget(),
    { visibilityState: 'visible' as const },
  );
  const ask = vi.fn(async () => {
    clock += opts.elapsedPerAsk ?? 0;
    return answers.shift()!;
  });
  const onUnreachable = vi.fn();
  return {
    ask,
    onUnreachable,
    doc,
    advance: (ms: number) => void (clock += ms),
    hide: () => {
      doc.visibilityState = 'hidden';
      doc.dispatchEvent(new Event('visibilitychange'));
    },
    run: (wait: (ms: number) => Promise<void> = async () => {}) =>
      askFirstSession(ask, {
        onUnreachable,
        now: () => clock,
        doc,
        wait,
        wake: quiet,
        random: () => 1,
      }),
  };
}

const warning = (type: string) => ['Error', 'Warning', type];

afterEach(() => {
  track.mockReset();
  vi.restoreAllMocks();
});

describe('askFirstSession', () => {
  it('counts nothing for a plain, prompt answer', async () => {
    const s = setup([SIGNED_IN]);
    expect(await s.run()).toEqual(SIGNED_IN);
    expect(track).not.toHaveBeenCalled();
    expect(s.onUnreachable).not.toHaveBeenCalled();
  });

  it('fails then succeeds: says it is unreachable meanwhile, and counts the last reason and the asks', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const s = setup([UNKNOWN('TypeError'), UNKNOWN('timeout'), SIGNED_IN]);
    expect(await s.run()).toEqual(SIGNED_IN);
    expect(s.onUnreachable).toHaveBeenCalledTimes(2);
    expect(warn).toHaveBeenCalledWith('[auth] token answer unknown (TypeError), asking again');
    expect(track).toHaveBeenCalledOnce();
    expect(track).toHaveBeenCalledWith(...warning('AccountWait.Timeout.Few'));
  });

  it('counts a 5xx run of many asks as Server.Many', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const s = setup([...Array.from({ length: 6 }, () => UNKNOWN('status 503')), SIGNED_IN]);
    await s.run();
    expect(track).toHaveBeenCalledWith(...warning('AccountWait.Server.Many'));
  });

  // The expired session path: the api's 401 is signed out at once, and counted.
  it('counts an expired session (401) as SignedOut, after a failure or on its own', async () => {
    const s = setup([SIGNED_OUT]);
    expect(await s.run()).toEqual(SIGNED_OUT);
    expect(track).toHaveBeenCalledWith(...warning('AccountWait.SignedOut.One'));
    track.mockReset();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const after = setup([UNKNOWN('status 503'), SIGNED_OUT]);
    await after.run();
    expect(track).toHaveBeenCalledOnce();
    expect(track).toHaveBeenCalledWith(...warning('AccountWait.SignedOut.Few'));
  });

  it('counts a first answer that came but took longer than the notice waits as Slow', async () => {
    const s = setup([SIGNED_IN], { elapsedPerAsk: ACCOUNT_STALL_MS + 1 });
    await s.run();
    expect(track).toHaveBeenCalledWith(...warning('AccountWait.Slow.One'));
    track.mockReset();
    const prompt = setup([SIGNED_IN], { elapsedPerAsk: ACCOUNT_STALL_MS });
    await prompt.run();
    expect(track).not.toHaveBeenCalled();
  });

  it('counts a wait the page was hidden or left during, once, with what it knew', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    let endWait: () => void = () => {};
    const s = setup([UNKNOWN('timeout'), SIGNED_IN]);
    const answer = s.run(() => new Promise<void>((r) => (endWait = r)));
    await vi.waitFor(() => expect(s.ask).toHaveBeenCalledTimes(1));
    s.hide();
    expect(track).toHaveBeenCalledWith(...warning('AccountWait.Timeout.One'));
    // The answer that comes after is not counted a second time.
    endWait();
    await answer;
    expect(track).toHaveBeenCalledOnce();
  });

  it('counts a hidden page as Slow only once the notice would have shown', async () => {
    let release: (a: Answer) => void = () => {};
    const s = setup([]);
    s.ask.mockImplementation(() => new Promise<Answer>((r) => (release = r)));
    const answer = s.run();
    await vi.waitFor(() => expect(s.ask).toHaveBeenCalledTimes(1));
    s.hide();
    expect(track).not.toHaveBeenCalled();
    s.doc.visibilityState = 'visible';
    s.advance(ACCOUNT_STALL_MS + 1);
    s.hide();
    expect(track).toHaveBeenCalledWith(...warning('AccountWait.Slow.One'));
    release(SIGNED_IN);
    await answer;
    expect(track).toHaveBeenCalledOnce();
  });

  it('stops listening for the page hiding once the answer is in', async () => {
    const s = setup([SIGNED_IN]);
    await s.run();
    s.advance(ACCOUNT_STALL_MS * 2);
    s.hide();
    expect(track).not.toHaveBeenCalled();
  });

  it("listens to the page's own document by default", async () => {
    const doc: EventTarget & { visibilityState: DocumentVisibilityState } = Object.assign(
      new EventTarget(),
      { visibilityState: 'visible' as const },
    );
    vi.stubGlobal('document', doc);
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    let endWait: () => void = () => {};
    const answers = [UNKNOWN('status 502'), SIGNED_IN];
    try {
      const answer = askFirstSession(async () => answers.shift()!, {
        onUnreachable: () => {},
        wait: () => new Promise<void>((r) => (endWait = r)),
        wake: quiet,
      });
      await vi.waitFor(() => expect(answers).toHaveLength(1));
      // Shown again is no reason to count.
      doc.dispatchEvent(new Event('visibilitychange'));
      expect(track).not.toHaveBeenCalled();
      doc.visibilityState = 'hidden';
      doc.dispatchEvent(new Event('visibilitychange'));
      doc.dispatchEvent(new Event('visibilitychange'));
      endWait();
      await answer;
      expect(track).toHaveBeenCalledOnce();
      expect(track).toHaveBeenCalledWith(...warning('AccountWait.Server.One'));
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('runs without a document', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const answers = [UNKNOWN('TypeError'), SIGNED_IN];
    // This file runs in node: no document of the page's own either.
    const answer = await askFirstSession(async () => answers.shift()!, {
      onUnreachable: () => {},
      wait: async () => {},
      wake: quiet,
    });
    expect(answer).toEqual(SIGNED_IN);
    expect(track).toHaveBeenCalledWith(...warning('AccountWait.Network.Few'));
  });
});

describe('the counted types', () => {
  it('buckets the asks', () => {
    expect([1, 2, 4, 5, 40].map(asksBucket)).toEqual(['One', 'Few', 'Few', 'Many', 'Many']);
  });

  it('writes every type out in full, under one prefix', () => {
    for (const [key, type] of Object.entries(ACCOUNT_WAIT_TYPES)) {
      expect(type).toBe(`AccountWait.${key}`);
    }
    expect(Object.keys(ACCOUNT_WAIT_TYPES)).toHaveLength(15);
  });
});
