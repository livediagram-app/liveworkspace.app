// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  forgetWelcome,
  moveDirection,
  recallWelcome,
  rememberWelcome,
  screenOf,
  stepFromSearch,
  stepHref,
  WELCOME_MEMORY_KEY,
  WELCOME_MEMORY_MS,
} from './welcome-memory';

// Back where you were (liveworkspace/docs/specs/003-accounts/onboarding.md "Saved as you go"): 10 minutes, this
// account only, gone once finished; each screen's own address; which way a move goes.

const memory = {
  account: 'u1',
  screen: 'tools' as const,
  startApp: 'livedesign' as const,
  state: { status: 'open' as const, step: 'tools' as const, skipped: [], done: ['you' as const] },
};

beforeEach(() => {
  window.localStorage.clear();
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-12T10:00:00Z'));
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('the 10-minute memory', () => {
  it('opens on the screen left within 10 minutes, not after', () => {
    rememberWelcome(memory);
    vi.advanceTimersByTime(WELCOME_MEMORY_MS - 1);
    expect(recallWelcome('u1')).toMatchObject({ screen: 'tools', startApp: 'livedesign' });
    vi.advanceTimersByTime(1);
    expect(recallWelcome('u1')).toBeNull();
    // An old memory is forgotten when read.
    expect(window.localStorage.getItem(WELCOME_MEMORY_KEY)).toBeNull();
  });

  it('is never another account’s, nor anyone’s once forgotten', () => {
    rememberWelcome(memory);
    expect(recallWelcome('u2')).toBeNull();
    rememberWelcome(memory);
    expect(recallWelcome('')).toBeNull();
    rememberWelcome(memory);
    forgetWelcome();
    expect(recallWelcome('u1')).toBeNull();
  });

  it('ignores anything that is not a memory, and a finish or a time ahead', () => {
    for (const raw of [
      'not json',
      JSON.stringify(null),
      JSON.stringify({ ...memory, screen: 'nowhere', at: Date.now() }),
      JSON.stringify({ ...memory, screen: 'finish', at: Date.now() }),
      JSON.stringify({ ...memory, at: Date.now() + 5000 }),
      JSON.stringify({ ...memory, state: null, at: Date.now() }),
      JSON.stringify({ ...memory, startApp: 3, at: Date.now() }),
    ]) {
      window.localStorage.setItem(WELCOME_MEMORY_KEY, raw);
      expect(recallWelcome('u1')).toBeNull();
    }
  });

  it('carries on without storage', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('full');
    });
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('off');
    });
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new Error('off');
    });
    expect(() => rememberWelcome(memory)).not.toThrow();
    expect(recallWelcome('u1')).toBeNull();
    expect(() => forgetWelcome()).not.toThrow();
  });
});

describe('the address', () => {
  it('sets the step beside the other parameters, and the welcome has none', () => {
    expect(stepHref('https://x.app/welcome?next=%2Fa&again=1', 'connect')).toBe(
      '/welcome?next=%2Fa&again=1&step=connect',
    );
    expect(stepHref('https://x.app/welcome?step=ai&next=%2Fa', 'welcome')).toBe(
      '/welcome?next=%2Fa',
    );
    expect(stepFromSearch('?step=team')).toBe('team');
    expect(stepFromSearch('?step=finish')).toBeNull();
    expect(stepFromSearch('?step=<script>')).toBeNull();
    expect(stepFromSearch('')).toBeNull();
    expect(screenOf(42)).toBeNull();
  });

  it('says which way a move goes', () => {
    expect(moveDirection('welcome', 'you')).toBe(1);
    expect(moveDirection('welcome', 'invited')).toBe(1);
    expect(moveDirection('invited', 'you')).toBe(1);
    expect(moveDirection('connect', 'you')).toBe(-1);
    expect(moveDirection('start', 'finish')).toBe(1);
    expect(moveDirection('finish', 'start')).toBe(-1);
    expect(moveDirection('ai', 'welcome')).toBe(-1);
  });
});
