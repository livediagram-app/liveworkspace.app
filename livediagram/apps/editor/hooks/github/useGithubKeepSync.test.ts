// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GithubKeepView } from '@livediagram/api-schema';

const read = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api-client', () => ({ apiGithubKeep: read }));

import {
  githubKeepOf,
  githubShut,
  noteGithubRefusal,
  noteGithubSummary,
  resetGithubKeep,
  setGithubSending,
  setGithubView,
} from '@/lib/github-keep-store';
import { GITHUB_READ_RETRY_MS, useGithubKeepSync } from './useGithubKeepSync';

// Reading where a diagram kept in GitHub stands, and what that makes read-only (github-diagrams.md "In the editor").

const view = (over: Partial<GithubKeepView> = {}) =>
  ({ state: 'locked', locking: false, holder: null, ...over }) as GithubKeepView;
const editing = view({ state: 'editing', holder: { name: 'Ana', since: 1, you: true } });

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  cleanup();
  resetGithubKeep();
  vi.useRealTimers();
  vi.restoreAllMocks();
  read.mockReset();
});

describe('a write refused as kept', () => {
  it('reads where the diagram stands, for the diagram it was about alone', async () => {
    read.mockResolvedValue(view());
    renderHook(() => useGithubKeepSync('ana', 'd1'));
    await act(async () => noteGithubRefusal('d2'));
    expect(read).not.toHaveBeenCalled();
    await act(async () => noteGithubRefusal('d1'));
    expect(githubShut(githubKeepOf('d1'))).toBe(true);
  });
});

describe('reading', () => {
  it('asks nothing for a diagram no repository keeps, nor for a guest here', async () => {
    renderHook(() => useGithubKeepSync('ana', 'd1'));
    const self = renderHook(() => useGithubKeepSync('self', 'd1'));
    await act(() => self.result.current());
    expect(read).not.toHaveBeenCalled();
  });
  it('asks once its load says it is kept, and again after a failure', async () => {
    read.mockRejectedValueOnce(new Error('no')).mockResolvedValue(editing);
    renderHook(() => useGithubKeepSync('ana', 'd1'));
    await act(async () => noteGithubSummary('d1', { state: 'editing' }));
    expect(githubShut(githubKeepOf('d1'))).toBe(true);
    await act(() => vi.advanceTimersByTimeAsync(GITHUB_READ_RETRY_MS));
    expect(githubShut(githubKeepOf('d1'))).toBe(false);
  });
  it('takes the newest answer, whichever comes last', async () => {
    const answers: ((v: GithubKeepView) => void)[] = [];
    read.mockImplementation(() => new Promise((r) => answers.push(r)));
    const { result } = renderHook(() => useGithubKeepSync('ana', 'd1'));
    act(() => {
      void result.current();
      void result.current();
    });
    await act(async () => {
      answers[1]!(editing);
      answers[0]!(view());
    });
    expect(githubKeepOf('d1')?.state).toBe('editing');
  });
});

describe('shut', () => {
  it('to everyone but its holder, and to them while it is sent', () => {
    expect(githubShut(null)).toBe(false);
    setGithubView('d1', editing);
    expect(githubShut(githubKeepOf('d1'))).toBe(false);
    setGithubSending('d1', true);
    expect(githubShut(githubKeepOf('d1'))).toBe(true);
    setGithubSending('d1', false);
    setGithubView('d1', { ...editing, locking: true });
    expect(githubShut(githubKeepOf('d1'))).toBe(true);
    setGithubView('d1', view({ state: 'editing', holder: { name: 'B', since: 1, you: false } }));
    expect(githubShut(githubKeepOf('d1'))).toBe(true);
    noteGithubSummary('d1', undefined);
    expect(githubShut(githubKeepOf('d1'))).toBe(false);
  });
});
