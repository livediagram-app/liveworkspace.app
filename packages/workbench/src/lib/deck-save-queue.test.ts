// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from './api/api-error';
import { SessionTokenUnavailableError } from './api/core';
import { noteTokenAnswer, resetTokenAnswerForTests } from './api/token-answer-note';
import { deckSaveQueue } from './deck-save-queue';
import {
  forgetDeckRefusal,
  isDeckSaveWaiting,
  isSaveFailing,
  isSignInLapsed,
  noteDeckSave,
} from './save-health';

// livedocuments' speaker-note-cards.md "Saving" and livediagram's presentation-mode.md "Persistence": a deck save that
// failed for the connection or a lapsed sign-in is kept, and goes again on its own.

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  noteDeckSave(null);
  resetTokenAnswerForTests();
  vi.useRealTimers();
});

const settle = () => vi.advanceTimersByTimeAsync(0);

function queueOn(stored: string | null) {
  const base = { current: stored };
  const failed = vi.fn();
  const send = vi.fn<(base: string | null, unload: boolean) => Promise<void>>(async () => {});
  return { base, failed, send, queue: deckSaveQueue(base, failed) };
}

describe('deckSaveQueue', () => {
  it('sends a failed save again until it lands, saying so once and holding the banner meanwhile', async () => {
    const { base, failed, send, queue } = queueOn('B0');
    send.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    send.mockRejectedValueOnce(new ApiError('save', 503, null));
    queue.save('D1', send);
    await settle();
    expect(isSaveFailing()).toBe(true);
    expect(isDeckSaveWaiting()).toBe(true);
    await vi.advanceTimersByTimeAsync(5_000);
    expect(send).toHaveBeenCalledTimes(2);
    expect(isSaveFailing()).toBe(true);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(send).toHaveBeenCalledTimes(3);
    expect(failed).toHaveBeenCalledTimes(1);
    expect(base.current).toBe('D1');
    expect(isDeckSaveWaiting()).toBe(false);
    await vi.advanceTimersByTimeAsync(120_000);
    expect(send).toHaveBeenCalledTimes(3);
  });

  it('goes as soon as the session is back, and a newer deck takes an older one’s place', async () => {
    const { send, queue } = queueOn('B0');
    const newer = vi.fn<(base: string | null, unload: boolean) => Promise<void>>(async () => {});
    noteTokenAnswer('signed-out');
    send.mockRejectedValueOnce(new SessionTokenUnavailableError());
    queue.save('D1', send);
    await settle();
    expect(isSignInLapsed()).toBe(true);
    expect(isSaveFailing()).toBe(false);
    newer.mockRejectedValueOnce(new SessionTokenUnavailableError());
    queue.save('D2', newer);
    await settle();
    noteTokenAnswer('signed-in');
    await settle();
    expect(send).toHaveBeenCalledTimes(1);
    expect(newer).toHaveBeenCalledTimes(2);
    expect(isSignInLapsed()).toBe(false);
  });

  it('keeps a failed save on the deck it was built on, whatever loads since', async () => {
    const { base, send, queue } = queueOn('B0');
    send.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    queue.save('D1', send);
    await settle();
    base.current = 'Peer';
    window.dispatchEvent(new Event('online'));
    await settle();
    expect(send.mock.calls.map((c) => c[0])).toEqual(['B0', 'B0']);
    expect(base.current).toBe('Peer');
  });

  // load-recovery.md "A refused save stays on screen".
  it('does not send a refused deck again, and holds it unsaved until a later one lands', async () => {
    const { failed, send, queue } = queueOn(null);
    send.mockRejectedValueOnce(new ApiError('save', 413, 'payload_too_large'));
    queue.save('D1', send);
    await settle();
    expect(isDeckSaveWaiting()).toBe(true);
    expect(isSaveFailing()).toBe(false);
    // Nor one refused only on its second try, which is said as well.
    send.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    send.mockRejectedValueOnce(new ApiError('save', 403, 'forbidden'));
    queue.save('D2', send);
    await vi.advanceTimersByTimeAsync(120_000);
    expect(send).toHaveBeenCalledTimes(3);
    expect(failed).toHaveBeenCalledTimes(3);
    expect(isDeckSaveWaiting()).toBe(true);
    queue.save('D3', send);
    await settle();
    expect(isDeckSaveWaiting()).toBe(false);
    // Another document opened: the refusal was of the last one's deck.
    noteDeckSave('tooLarge');
    forgetDeckRefusal();
    expect(isDeckSaveWaiting()).toBe(false);
    noteDeckSave('failing');
    forgetDeckRefusal();
    expect(isDeckSaveWaiting()).toBe(true);
  });

  it('sends what is owed as the page goes, and still owes the newest deck should the page live on', async () => {
    const { send, queue } = queueOn('B0');
    send.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    queue.save('D1', send);
    await settle();
    window.dispatchEvent(new Event('pagehide'));
    expect(send).toHaveBeenLastCalledWith('B0', true);
    const last = vi.fn<(base: string | null, unload: boolean) => Promise<void>>(async () => {});
    queue.save('D2', last, { unload: true });
    expect(last).toHaveBeenLastCalledWith('B0', true);
    await vi.advanceTimersByTimeAsync(5_000);
    expect(last).toHaveBeenLastCalledWith('B0', false);
    expect(send).toHaveBeenCalledTimes(2);
  });

  it('says whether the stored deck may lack a save of ours', async () => {
    const { send, queue } = queueOn(null);
    expect(queue.unsettled(10_000)).toBe(false);
    send.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    queue.save('D1', send);
    await vi.advanceTimersByTimeAsync(4_000);
    expect(queue.unsettled(0)).toBe(true);
    await vi.advanceTimersByTimeAsync(1_000);
    expect(queue.unsettled(10_000)).toBe(true);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(queue.unsettled(10_000)).toBe(false);
  });
});

describe('what is not stored', () => {
  it('is the newest deck: waiting, on the wire, owed or refused, and none once it lands', async () => {
    const { send, queue } = queueOn('B0');
    expect(queue.unsaved()).toBeNull();
    let land = () => {};
    send.mockImplementationOnce(() => new Promise<void>((r) => (land = r)));
    queue.save('D1', send);
    expect(queue.unsaved()?.serialised).toBe('D1');
    queue.save('D2', send);
    expect(queue.unsaved()?.serialised).toBe('D2');
    send.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    land();
    await settle();
    expect(queue.unsaved()?.serialised).toBe('D2');
    send.mockRejectedValueOnce(new ApiError('save', 423, null));
    queue.save('D3', send);
    await settle();
    expect(queue.unsaved()?.serialised).toBe('D3');
    queue.save(null, send);
    await settle();
    expect(queue.unsaved()).toBeNull();
  });

  it('is let go of whole: nothing goes again, whatever the one on the wire answers', async () => {
    const { send, queue, base } = queueOn('B0');
    send.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    queue.save('D1', send);
    await settle();
    expect(isDeckSaveWaiting()).toBe(true);
    queue.drop();
    expect(isDeckSaveWaiting()).toBe(false);
    await vi.advanceTimersByTimeAsync(120_000);
    expect(send).toHaveBeenCalledTimes(1);

    let refuse: (err: unknown) => void = () => {};
    send.mockImplementationOnce(() => new Promise<void>((_, r) => (refuse = r)));
    queue.save('D2', send);
    queue.drop();
    refuse(new TypeError('Failed to fetch'));
    await vi.advanceTimersByTimeAsync(120_000);
    expect(send).toHaveBeenCalledTimes(2);
    expect(queue.unsaved()).toBeNull();
    expect(isDeckSaveWaiting()).toBe(false);
    expect(base.current).toBe('B0');
  });
});
