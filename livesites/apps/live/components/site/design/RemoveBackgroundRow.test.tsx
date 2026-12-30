// @vitest-environment jsdom
// Remove Background on a picture card (docs/specs/004-interface-design/site-editor.md "Right panel", Remove
// Background): the button, the run in its place with Cancel, the reason a run ended with Dismiss, then Restore.
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  removeBackgroundRun,
  setRemoveBackgroundRun,
} from '@liveworkspace/workbench/lib/remove-background/remove-background-store';
import { RemoveBackgroundRow } from './RemoveBackgroundRow';

afterEach(() => {
  cleanup();
  setRemoveBackgroundRun(null);
});

const KEY = 'site:img:picture:desktop';

describe('RemoveBackgroundRow', () => {
  it('offers Remove Background, then Restore Background once cut out', () => {
    const onRemove = vi.fn();
    const onRestore = vi.fn();
    const { rerender } = render(
      <RemoveBackgroundRow runKey={KEY} cutOut={false} onRemove={onRemove} onRestore={onRestore} />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Remove Background' }));
    expect(onRemove).toHaveBeenCalled();
    rerender(<RemoveBackgroundRow runKey={KEY} cutOut onRemove={onRemove} onRestore={onRestore} />);
    fireEvent.click(screen.getByRole('button', { name: 'Restore Background' }));
    expect(onRestore).toHaveBeenCalled();
  });

  it('shows its own run in place of the button, with progress and Cancel', () => {
    const cancel = vi.fn();
    render(
      <RemoveBackgroundRow runKey={KEY} cutOut={false} onRemove={vi.fn()} onRestore={vi.fn()} />,
    );
    act(() =>
      setRemoveBackgroundRun({
        kind: 'running',
        elementId: KEY,
        inline: true,
        stage: 'preparing',
        estimateMs: 6000,
        cancel,
      }),
    );
    expect(screen.getByRole('status').textContent).toBe('Preparing the picture…');
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('2');
    expect(screen.queryByRole('button', { name: 'Remove Background' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(cancel).toHaveBeenCalled();
    expect(removeBackgroundRun()).toBeNull();
  });

  it("ignores another picture's run, and says why its own ended, with Dismiss", () => {
    render(
      <RemoveBackgroundRow runKey={KEY} cutOut={false} onRemove={vi.fn()} onRestore={vi.fn()} />,
    );
    act(() =>
      setRemoveBackgroundRun({
        kind: 'ended',
        elementId: 'site:other:picture:desktop',
        message: 'No.',
      }),
    );
    expect(screen.getByRole('button', { name: 'Remove Background' })).toBeTruthy();
    act(() =>
      setRemoveBackgroundRun({
        kind: 'ended',
        elementId: KEY,
        inline: true,
        message: "Couldn't find a subject to keep in this picture.",
      }),
    );
    expect(screen.getByRole('alert').textContent).toBe(
      "Couldn't find a subject to keep in this picture.",
    );
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    expect(screen.getByRole('button', { name: 'Remove Background' })).toBeTruthy();
  });

  it('forgets why a run ended once another picture is on the card, never on the same one', () => {
    const row = (src: string) => (
      <RemoveBackgroundRow
        runKey={KEY}
        src={src}
        cutOut={false}
        onRemove={vi.fn()}
        onRestore={vi.fn()}
      />
    );
    const { rerender } = render(row('site-picture:a'));
    act(() =>
      setRemoveBackgroundRun({ kind: 'ended', elementId: KEY, inline: true, message: 'No.' }),
    );
    rerender(row('site-picture:a'));
    expect(screen.getByRole('alert').textContent).toBe('No.');
    rerender(row('site-picture:b'));
    expect(removeBackgroundRun()).toBeNull();
    expect(screen.getByRole('button', { name: 'Remove Background' })).toBeTruthy();
  });
});
