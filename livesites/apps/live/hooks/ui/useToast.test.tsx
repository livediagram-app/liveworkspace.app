// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { useEffect } from 'react';
import { useToast as useWorkbenchToast } from '@liveworkspace/workbench/hooks/ui/useToast';
import { bindWorkbench } from '@/lib/workbench-bindings';
import { readUserPreferences, writeUserPreferences } from '@/lib/user-preferences';
import { ToastProvider, useToast } from './useToast';

// What this editor binds of the shared toasts (docs/specs/004-interface-design/toasts.md); the toasts themselves are
// tested in @liveworkspace/workbench.

beforeEach(() => bindWorkbench());
afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

// The workbench's own code raises toasts through the workbench's useToast (a failed Library place, an item action).
// This editor's ToastProvider is that same provider, so they land on its stack rather than in a silent default.
describe('toasts raised by workbench code', () => {
  function FromWorkbench() {
    const toast = useWorkbenchToast();
    useEffect(() => toast.error('Couldn’t reach your library. Try again.'), [toast]);
    return null;
  }

  it('show on this editor’s stack', () => {
    render(
      <ToastProvider>
        <FromWorkbench />
      </ToastProvider>,
    );
    expect(screen.getByRole('alert').textContent).toContain(
      'Couldn’t reach your library. Try again.',
    );
  });
});

describe('this editor’s notification preference', () => {
  function Note() {
    const toast = useToast();
    useEffect(() => toast.info('Webber changed 3 elements'), [toast]);
    return null;
  }
  const show = () =>
    render(
      <ToastProvider>
        <Note />
      </ToastProvider>,
    );

  it('respects the "Show notifications" preference', () => {
    show();
    expect(screen.getByRole('status').textContent).toContain('Webber changed 3 elements');
    cleanup();
    writeUserPreferences({ ...readUserPreferences(), notificationsEnabled: false });
    show();
    expect(screen.queryByRole('status')).toBeNull();
  });
});
