import { describe, expect, it, vi } from 'vitest';
import { createLatestSaves } from './latest-saves';

// docs/specs/026-plan/public-roadmap.md "The dialog" and calendar-feed.md "Options": settings that save as they change,
// one save at a time, the newest last.
// A promise answered by hand.
function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}

const held = () => deferred<string>();

describe('settings saved as they change', () => {
  it('sends one at a time, skipping to the newest, and answers the run once', async () => {
    const saves = createLatestSaves<string>();
    const first = held();
    const send = (answer: string) => vi.fn(() => Promise.resolve(answer));
    const [b, c] = [send('b'), send('c')];
    const run = saves.save('k', 'was', () => first.promise);
    expect(await saves.save('k', 'was', b)).toBeNull();
    expect(await saves.save('k', 'was', c)).toBeNull();
    expect(c).not.toHaveBeenCalled();
    first.resolve('a');
    expect(await run).toEqual({ failed: false, kept: 'c' });
    expect(b).not.toHaveBeenCalled();
    // Over, so the next change starts a run of its own.
    expect(await saves.save('k', 'c', send('d'))).toEqual({ failed: false, kept: 'd' });
  });

  it('forgives a failure the next save makes good, and keeps the last answer when the last fails', async () => {
    const saves = createLatestSaves<string>();
    const no = () => Promise.reject(new Error('no'));
    const good = saves.save('k', 'was', no);
    void saves.save('k', 'was', async () => 'b');
    expect(await good).toEqual({ failed: false, kept: 'b' });
    const bad = saves.save('k', 'was', async () => 'a');
    void saves.save('k', 'was', no);
    expect(await bad).toEqual({ failed: true, kept: 'a' });
    expect(await saves.save('k', 'was', no)).toEqual({ failed: true, kept: 'was' });
  });

  it('waits a run out, each key its own', async () => {
    const saves = createLatestSaves<string>();
    const first = held();
    let settled = false;
    void saves.save('k', 'was', () => first.promise);
    void saves.settled('k').then(() => (settled = true));
    await saves.settled('other');
    expect(await saves.save('other', 'was', async () => 'o')).toEqual({ failed: false, kept: 'o' });
    expect(settled).toBe(false);
    first.resolve('a');
    await vi.waitFor(() => expect(settled).toBe(true));
  });
});
