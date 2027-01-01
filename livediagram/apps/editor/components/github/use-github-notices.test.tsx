// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GithubKeepView } from '@livediagram/api-schema';

// What an open editor says about a diagram kept in GitHub, once, and how a trip to GitHub ended.

const ctx = vi.hoisted(() => ({ value: {} as Record<string, unknown> }));
vi.mock('@/app/document/[id]/EditorContext', () => ({ useEditorContext: () => ctx.value }));
const toast = vi.hoisted(() => ({
  info: vi.fn(),
  success: vi.fn(),
  warning: vi.fn(),
  error: vi.fn(),
  action: vi.fn<(t: { actions: { onSelect: () => void }[] }) => void>(),
}));
vi.mock('@liveworkspace/ui/toast', () => ({ useToast: () => toast }));
const door = vi.hoisted(() => ({ openToolFromTools: vi.fn(), requestToolsView: vi.fn() }));
vi.mock('@liveworkspace/workbench/components/chrome/tools-door', () => door);
const ask = vi.hoisted(() => vi.fn());
vi.mock('./github-panel-door', () => ({ askGithubPanel: ask }));
vi.mock('./useGithubTool', () => ({ GITHUB_TOOL_ID: 'github' }));

import { resetGithubKeep, setGithubView } from '@/lib/github-keep-store';
import { useGithubNotices } from './use-github-notices';

const say = (kind: string, id = 'n1', at = Date.now()) =>
  act(() =>
    setGithubView('d1', {
      state: 'locked',
      mayUnlock: true,
      notice: { id, kind, at, pull: 7 },
    } as unknown as GithubKeepView),
  );

beforeEach(() => {
  ctx.value = { documentId: 'd1', documentName: 'Shop', hydrated: true };
  window.localStorage.clear();
  window.history.replaceState(null, '', '/document/d1');
});
afterEach(() => {
  cleanup();
  resetGithubKeep();
  vi.clearAllMocks();
});

describe('what happened to it', () => {
  it('is said once, a reload included', () => {
    const first = renderHook(() => useGithubNotices());
    say('merged');
    expect(toast.success).toHaveBeenCalledWith('#7 merged. "Shop" matches main.');
    first.unmount();
    renderHook(() => useGithubNotices());
    expect(toast.success).toHaveBeenCalledTimes(1);
    say('main_changed', 'n2');
    expect(toast.info).toHaveBeenCalledTimes(1);
  });
  it('offers History when edits went there', () => {
    renderHook(() => useGithubNotices());
    say('closed');
    toast.action.mock.calls[0]![0].actions[0]!.onSelect();
    expect(door.openToolFromTools).toHaveBeenCalledWith('item-history');
  });
  it('says nothing of old news', () => {
    renderHook(() => useGithubNotices());
    say('merged', 'n1', Date.now() - 3_600_000);
    expect(toast.success).not.toHaveBeenCalled();
  });
});

describe('back from GitHub', () => {
  it('opens the panel, and keeps the rest of the address', () => {
    window.history.replaceState(null, '', '/document/d1?x=1#t=tab&github=signed-in');
    renderHook(() => useGithubNotices());
    expect(ask).toHaveBeenCalled();
    expect(window.location.hash).toBe('#t=tab');
    expect(window.location.search).toBe('?x=1');
  });
  it.each([
    ['connected', () => door.requestToolsView],
    ['requested', () => toast.info],
    ['no-push', () => toast.warning],
    ['needs-pro', () => toast.info],
    ['failed', () => toast.error],
  ])('%s', (outcome, called) => {
    window.history.replaceState(null, '', `/document/d1#github=${outcome}`);
    renderHook(() => useGithubNotices());
    expect(called()).toHaveBeenCalledTimes(1);
    expect(window.location.hash).toBe('');
  });
  it('ignores a word it does not know', () => {
    window.history.replaceState(null, '', '/document/d1#github=%3Cb%3E');
    renderHook(() => useGithubNotices());
    for (const f of Object.values(toast)) expect(f).not.toHaveBeenCalled();
  });
});
