// @vitest-environment jsdom
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { ToastProvider, useToast, type ToastApi } from './Toasts';

afterEach(() => {
  cleanup();
  localStorage.clear();
});

const kept = (person: string) => localStorage.getItem(`liveworkspace:toasts:explorer:${person}`);

describe('the Explorer’s notification list', () => {
  it('is each person’s own: the next to sign in on this browser reads none of the last one’s', () => {
    let api: ToastApi | null = null;
    function Grab() {
      api = useToast();
      return null;
    }
    const page = (viewerId: string) => (
      <ToastProvider viewerId={viewerId}>
        <Grab />
      </ToastProvider>
    );
    const { rerender } = render(page('user_ada'));
    act(() => api!.show('“Salaries” moved to the Trash'));
    rerender(page('user_ben'));
    act(() => api!.show('Folder made'));
    expect(kept('user_ada')).toContain('Salaries');
    expect(kept('user_ada')).not.toContain('Folder made');
    expect(kept('user_ben')).toContain('Folder made');
    expect(kept('user_ben')).not.toContain('Salaries');
  });
});
