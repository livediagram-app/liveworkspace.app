// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ShareOfflineGate } from './ShareOfflineGate';

// docs/specs/006-document/offline-mode.md "Sharing a knowledgebase kept Offline": Share shows the shared Sync screen
// (liveworkspace/docs/specs/011-workbench/sync-and-sign-in-screens.md) offering Sync Knowledgebase; nothing syncs until it is
// pressed, nor before the reader is known; a failure says why and leaves the button to try again.
afterEach(cleanup);

const syncButton = () =>
  screen.getByRole<HTMLButtonElement>('button', { name: /Sync Knowledgebase|Syncing/ });

describe('ShareOfflineGate', () => {
  it('shows the Sync screen, naming Share, and syncs nothing by itself', async () => {
    const sync = vi.fn(async () => {});
    render(<ShareOfflineGate onSyncToCloud={sync} onClose={vi.fn()} />);
    await act(async () => {});
    expect(screen.getByRole('dialog', { name: 'Sync This Knowledgebase' })).toBeTruthy();
    expect(screen.getByText('Share This Knowledgebase')).toBeTruthy();
    expect(sync).not.toHaveBeenCalled();
  });

  it('syncs on Sync Knowledgebase, staying busy until Share swaps the screen out', async () => {
    let finish!: () => void;
    const sync = vi.fn(() => new Promise<void>((r) => (finish = r)));
    render(<ShareOfflineGate onSyncToCloud={sync} onClose={vi.fn()} />);
    fireEvent.click(syncButton());
    expect(sync).toHaveBeenCalledOnce();
    expect(syncButton().getAttribute('aria-busy')).toBe('true');
    // Not Now waits on the sync too.
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Not Now' }).disabled).toBe(true);
    await act(async () => finish());
    expect(syncButton().textContent).toContain('Syncing');
  });

  it('keeps the button shut until the reader is known', () => {
    const sync = vi.fn();
    render(<ShareOfflineGate onSyncToCloud={sync} ready={false} onClose={vi.fn()} />);
    expect(syncButton().disabled).toBe(true);
    fireEvent.click(syncButton());
    expect(sync).not.toHaveBeenCalled();
  });

  it('says why and offers the button again when the sync fails', async () => {
    const sync = vi.fn(async () => {
      throw new Error('offline');
    });
    render(<ShareOfflineGate onSyncToCloud={sync} onClose={vi.fn()} />);
    await act(async () => {
      fireEvent.click(syncButton());
    });
    expect(screen.getByRole('alert').textContent).toBeTruthy();
    expect(syncButton().getAttribute('aria-busy')).toBeNull();
    expect(syncButton().disabled).toBe(false);
  });
});
