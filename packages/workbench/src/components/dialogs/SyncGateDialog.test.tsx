// @vitest-environment jsdom
// The gate a tool opens on an item kept Offline, or for a guest (each app's offline-mode.md; the platform's
// automations.md "Who may do what"): the shared Sync or Sign In screen (sync-and-sign-in-screens.md) as a modal, the
// dialog slot held across the sync and given back when it fails, and every way out held while it runs.
import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

const undo = vi.fn();
const hold = vi.fn(() => undo);
vi.mock('@liveworkspace/ui', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@liveworkspace/ui')>()),
  holdDialogSlot: () => hold(),
}));

const { SyncGateDialog } = await import('./SyncGateDialog');

const draw = (over: Partial<Parameters<typeof SyncGateDialog>[0]> = {}) =>
  render(
    <SyncGateDialog
      app="livediagram"
      tool="Automations"
      onSyncToCloud={async () => {}}
      onClose={() => {}}
      {...over}
    />,
  );

const syncButton = () =>
  screen.getByRole<HTMLButtonElement>('button', { name: /Sync Canvas|Syncing/ });

describe('SyncGateDialog', () => {
  it('shows the Sync screen: what asked, the title, what syncing gives, Help and the close', () => {
    draw();
    expect(screen.getByRole('dialog', { name: 'Sync This Canvas' })).toBeTruthy();
    expect(screen.getByText('Automations')).toBeTruthy();
    expect(screen.getByText('Share a Link')).toBeTruthy();
    // The close sits on the brand panel on a phone and on the white side from `sm`: CSS shows one.
    expect(screen.getAllByRole('button', { name: 'Close' })).toHaveLength(2);
    expect(syncButton().disabled).toBe(false);
  });

  it('shows the Sign In screen for a guest, its button going to sign in', () => {
    draw({ signInHref: '/sign-in/?back=1' });
    expect(screen.getByRole('dialog', { name: 'Sign In to Continue' })).toBeTruthy();
    expect(
      screen.getByRole('link', { name: 'Sign In or Create Account' }).getAttribute('href'),
    ).toBe('/sign-in/?back=1');
  });

  it('waits for the reader before it may sync', () => {
    draw({ ready: false });
    expect(syncButton().disabled).toBe(true);
  });

  it('holds the dialog slot through a sync, and keeps it once the sync lands', async () => {
    const sync = vi.fn(async () => {});
    draw({ onSyncToCloud: sync });
    hold.mockClear();
    undo.mockClear();
    await act(async () => {
      fireEvent.click(syncButton());
    });
    expect(hold).toHaveBeenCalledOnce();
    expect(sync).toHaveBeenCalledOnce();
    expect(undo).not.toHaveBeenCalled();
  });

  it('gives the slot back and says so in the app’s words when the sync fails', async () => {
    draw({
      onSyncToCloud: async () => {
        throw new Error('offline');
      },
      describeFailure: () => 'Could not reach livediagram.',
    });
    undo.mockClear();
    await act(async () => {
      fireEvent.click(syncButton());
    });
    expect(undo).toHaveBeenCalledOnce();
    expect(screen.getByRole('alert').textContent).toBe('Could not reach livediagram.');
  });

  it('closes on Not Now, and by nothing while the sync runs', async () => {
    const onClose = vi.fn();
    let finish: () => void = () => {};
    draw({ onClose, onSyncToCloud: () => new Promise<void>((done) => (finish = done)) });
    await act(async () => {
      fireEvent.click(syncButton());
    });
    for (const close of screen.getAllByRole('button', { name: 'Close' })) fireEvent.click(close);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Not Now' }).disabled).toBe(true);
    expect(onClose).not.toHaveBeenCalled();
    await act(async () => finish());
  });

  it('closes on Not Now while idle', () => {
    const onClose = vi.fn();
    draw({ onClose });
    fireEvent.click(screen.getByRole('button', { name: 'Not Now' }));
    expect(onClose).toHaveBeenCalledOnce();
  });
});
