// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RemoveBackgroundBar } from './RemoveBackgroundBar';
import {
  removeBackgroundRun,
  setRemoveBackgroundRun,
} from '../../lib/remove-background/remove-background-store';

// liveworkspace/docs/specs/011-workbench/remove-background.md "In the editor": the bar at the foot of the screen.

afterEach(() => {
  cleanup();
  setRemoveBackgroundRun(null);
});

const running = (over = {}) => ({
  kind: 'running' as const,
  elementId: 'img',
  stage: 'downloading' as const,
  received: 12_000_000,
  total: 46_535_900,
  estimateMs: 6000,
  cancel: vi.fn(),
  ...over,
});

describe('RemoveBackgroundBar', () => {
  it('draws nothing without a run', () => {
    render(<RemoveBackgroundBar />);
    expect(screen.queryByRole('group', { name: 'Remove Background' })).toBeNull();
  });

  it("leaves out a run shown where it was pressed (livesites' picture card)", () => {
    render(<RemoveBackgroundBar />);
    act(() => setRemoveBackgroundRun(running({ inline: true })));
    expect(screen.queryByRole('group', { name: 'Remove Background' })).toBeNull();
    act(() =>
      setRemoveBackgroundRun({ kind: 'ended', elementId: 'img', inline: true, message: 'No.' }),
    );
    expect(screen.queryByRole('group', { name: 'Remove Background' })).toBeNull();
  });

  it('says the stage with a determinate progress bar, and Cancel stops the run', async () => {
    const run = running();
    render(<RemoveBackgroundBar />);
    act(() => setRemoveBackgroundRun(run));
    expect((await screen.findByRole('status')).textContent).toContain(
      'Downloading the background remover, 12 of 47 MB',
    );
    const bar = await screen.findByRole('progressbar', { name: 'Remove Background progress' });
    expect(Number(bar.getAttribute('aria-valuenow'))).toBeGreaterThan(5);
    fireEvent.click(await screen.findByRole('button', { name: 'Cancel' }));
    expect(run.cancel).toHaveBeenCalled();
    expect(removeBackgroundRun()).toBeNull();
  });

  it('fills the finding stage as time passes', async () => {
    vi.useFakeTimers();
    try {
      render(<RemoveBackgroundBar />);
      act(() => setRemoveBackgroundRun(running({ stage: 'finding', findingSince: Date.now() })));
      const bar = screen.getByRole('progressbar');
      const before = Number(bar.getAttribute('aria-valuenow'));
      act(() => {
        vi.advanceTimersByTime(3000);
      });
      expect(Number(bar.getAttribute('aria-valuenow'))).toBeGreaterThan(before);
    } finally {
      vi.useRealTimers();
    }
  });

  it('shows the one-at-a-time notice in place of the stage', async () => {
    render(<RemoveBackgroundBar />);
    act(() => setRemoveBackgroundRun(running({ busyNotice: true })));
    expect((await screen.findByRole('status')).textContent).toContain('One background at a time.');
  });

  it('says why a run ended, with Close; Escape closes it too', async () => {
    render(<RemoveBackgroundBar />);
    act(() => setRemoveBackgroundRun({ kind: 'ended', elementId: 'img', message: 'It failed.' }));
    expect((await screen.findByRole('status')).textContent).toContain('It failed.');
    expect(screen.queryByRole('progressbar')).toBeNull();
    fireEvent.keyDown(await screen.findByRole('button', { name: 'Close' }), { key: 'Escape' });
    expect(removeBackgroundRun()).toBeNull();
  });
});
