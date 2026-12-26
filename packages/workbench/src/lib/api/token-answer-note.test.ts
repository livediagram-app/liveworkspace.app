// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  noteTokenAnswer,
  noteTokenMissing,
  onSessionMayBeBack,
  resetTokenAnswerForTests,
  subscribeTokenTrouble,
  tokenTrouble,
} from './token-answer-note';

// liveworkspace/docs/specs/003-accounts/accounts.md "A session that ended under an open page".

afterEach(resetTokenAnswerForTests);

describe('onSessionMayBeBack', () => {
  it('fires when a session that was gone or unreachable answers again, never on the first answer or a renewal', () => {
    const back = vi.fn();
    const off = onSessionMayBeBack(back);
    noteTokenAnswer('signed-in');
    noteTokenAnswer('signed-in');
    expect(back).not.toHaveBeenCalled();
    noteTokenAnswer('unknown');
    noteTokenAnswer('signed-in');
    expect(back).toHaveBeenCalledTimes(1);
    noteTokenAnswer('signed-out');
    noteTokenAnswer('signed-in');
    expect(back).toHaveBeenCalledTimes(2);
    off();
    noteTokenAnswer('signed-out');
    noteTokenAnswer('signed-in');
    expect(back).toHaveBeenCalledTimes(2);
  });

  it('fires once as the page comes back while a signed-out answer holds it, and not on focus otherwise', () => {
    const back = vi.fn();
    const off = onSessionMayBeBack(back);
    noteTokenAnswer('signed-out');
    window.dispatchEvent(new Event('focus'));
    window.dispatchEvent(new Event('focus'));
    expect(back).toHaveBeenCalledTimes(1);
    off();
  });
});

describe('tokenTrouble', () => {
  it('says why a request had no token, until one has', () => {
    const heard = vi.fn();
    const off = subscribeTokenTrouble(heard);
    noteTokenAnswer('signed-out');
    expect(tokenTrouble()).toBeNull();
    noteTokenMissing(true);
    expect(tokenTrouble()).toBe('signed-out');
    noteTokenAnswer('unknown');
    expect(tokenTrouble()).toBe('unreachable');
    heard.mockClear();
    noteTokenAnswer('signed-in');
    expect(tokenTrouble()).toBeNull();
    expect(heard).toHaveBeenCalled();
    off();
  });
});
