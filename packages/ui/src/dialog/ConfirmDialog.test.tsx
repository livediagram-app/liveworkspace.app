// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ConfirmDialog } from './ConfirmDialog';

afterEach(cleanup);

describe('ConfirmDialog confirm button', () => {
  // docs/specs/004-interface-design/destructive-actions.md: a delete is never painted red (or yellow).
  it('is the brand primary action, a Delete included', () => {
    render(
      <ConfirmDialog
        open
        title="t"
        message="m"
        confirmLabel="Delete"
        onConfirm={() => {}}
        onCancel={() => {}}
      />,
    );
    const cls = screen.getByRole('button', { name: 'Delete' }).className;
    expect(cls).toContain('bg-brand-700');
    expect(cls).not.toMatch(/rose|red-|amber/);
  });
});

describe('ConfirmDialog while its question loads', () => {
  it('ignores a press on confirm and keeps its focus, and still cancels', () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    const ask = (busy: boolean) => (
      <ConfirmDialog
        open
        title="t"
        message="m"
        confirmLabel="Sync"
        busy={busy}
        onConfirm={onConfirm}
        onCancel={onCancel}
      />
    );
    const { rerender } = render(ask(true));
    const confirm = screen.getByRole('button', { name: 'Sync' });
    expect(document.activeElement).toBe(confirm);
    fireEvent.click(confirm);
    expect(onConfirm).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onCancel).toHaveBeenCalledTimes(1);
    rerender(ask(false));
    expect(document.activeElement).toBe(confirm);
    fireEvent.click(confirm);
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('offers a third way on where there is one', () => {
    const onSelect = vi.fn();
    render(
      <ConfirmDialog
        open
        title="t"
        message="m"
        other={{ label: 'Choose Folder', onSelect }}
        onConfirm={() => {}}
        onCancel={() => {}}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Choose Folder' }));
    expect(onSelect).toHaveBeenCalledTimes(1);
  });
});
