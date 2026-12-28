import { describe, expect, it } from 'vitest';
import { ApiError } from './api-error';
import { TabStaleError } from './tab-stale';
import { UNANSWERED_SAVES_MAX, createUnansweredSaves } from './tab-unanswered';

// "A save nobody answered" (each product's docs/specs/006-*/delta-saves.md).
const setup = () => {
  const saves = createUnansweredSaves<string, string>();
  const names = () => saves.of('d', 't').map((s) => s.tab);
  const fail = (tab: string, err: unknown, over: number | null = 1) =>
    saves
      .track('d', 't', { over, tab, elements: [tab] }, () => Promise.reject(err))
      .catch(() => {});
  return { saves, names, fail };
};

describe('createUnansweredSaves', () => {
  it('keeps a save while it is out, and after only when nobody answered it', async () => {
    const { saves, names, fail } = setup();
    let land!: (rev: number) => void;
    const sent = saves.track(
      'd',
      't',
      { over: 1, tab: 'a', elements: ['a'] },
      () => new Promise<number>((resolve) => (land = resolve)),
    );
    expect(saves.inFlight('d', 't')).toMatchObject({ over: 1, tab: 'a' });
    land(2);
    expect(await sent).toBe(2);
    expect(names()).toEqual([]);

    await fail('refused', new ApiError('save tab', 403, null));
    await fail('stale', new TabStaleError('t'));
    expect(names()).toEqual([]);
    await fail('dropped', new TypeError('network'));
    await fail('gateway', new ApiError('save tab', 504, null));
    expect(names()).toEqual(['dropped', 'gateway']);
    expect(saves.inFlight('d', 't')).toBeNull();
    expect(saves.of('d', 'other')).toEqual([]);
  });

  it('settles those made over an older copy than the one now held', async () => {
    const { saves, names, fail } = setup();
    await fail('a', new TypeError('network'), 1);
    await fail('b', new TypeError('network'), null);
    saves.moved('d', 't', 1);
    expect(names()).toEqual(['a']);
    saves.moved('d', 't', 2);
    expect(names()).toEqual([]);
  });

  it('keeps the first and the newest of a long outage', async () => {
    const { names, fail } = setup();
    for (let i = 0; i < 10; i++) await fail(`s${i}`, new TypeError('network'));
    expect(names()).toHaveLength(UNANSWERED_SAVES_MAX);
    expect(names()[0]).toBe('s0');
    expect(names().at(-1)).toBe('s9');
  });
});
