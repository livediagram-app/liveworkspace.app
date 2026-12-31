// @vitest-environment jsdom
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { DriveClient, DriveResult } from '@liveworkspace/drive/client';
import type { DriveConfigAnswer, DriveConnectionAnswer } from '@liveworkspace/drive';
import { preloadUpgradeDialog, SubscriptionProvider } from '@liveworkspace/subscription-ui';
import {
  meResponse,
  personal,
  serviceFetch,
  setProForTests,
  tokenOf,
} from '@liveworkspace/subscription-ui/testing';
import { accountCategories } from '../account-model';
import { renderWithKit } from '../test/kit';
import { useCloudSync, type CloudSync, type CloudSyncHost } from './cloud-sync-host';
import { GoogleDriveRow } from './GoogleDriveRow';

const ok = <T,>(data: T): DriveResult<T> => ({ ok: true, data });

function fakeClient(
  config: Partial<DriveConfigAnswer>,
  connection: DriveConnectionAnswer = { connected: false, included: true },
) {
  const calls: string[] = [];
  const client = {
    config: vi.fn(async () => {
      calls.push('config');
      return ok({
        enabled: true,
        connected: false,
        clientId: 'c',
        ...config,
      });
    }),
    connection: vi.fn(async () => {
      calls.push('connection');
      return ok(connection);
    }),
    check: vi.fn(async () => {
      calls.push('check');
      return ok(undefined);
    }),
    disconnect: vi.fn(async () => {
      calls.push('disconnect');
      return ok(undefined);
    }),
  } as unknown as DriveClient;
  return { client, calls };
}

const cloudSyncOf = (client: DriveClient, config: Partial<DriveConfigAnswer> = {}): CloudSync => ({
  client,
  workspaceOrigin: 'https://lw.test',
  settingsParam: 'account:account',
  config: {
    enabled: true,
    connected: false,
    clientId: 'c',
    ...config,
  },
});

const CONNECTED: DriveConnectionAnswer = {
  connected: true,
  status: 'ok',
  rootFolderName: 'liveworkspace',
  connectedAt: Date.now() - 86_400_000,
  lastSyncedAt: Date.now() - 3 * 60_000,
  syncing: false,
  progress: null,
  items: 4,
  notices: [],
  pendingSwitchUntil: null,
  included: true,
  reason: null,
};

afterEach(() => {
  vi.restoreAllMocks();
  window.history.replaceState(null, '', '/');
});

// drive.md "Cloud Sync on Free" (Work Tracker 2069): My Work's sync is part of Pro.
describe('GoogleDriveRow on Free and Pro', () => {
  const inPlan = (tier: 'free' | 'pro', client: DriveClient, connected = false) => {
    setProForTests(true);
    const { fetcher } = serviceFetch({ me: meResponse({ personal: personal(tier) }) });
    renderWithKit(
      <SubscriptionProvider getToken={tokenOf('tok')} fetch={fetcher}>
        <GoogleDriveRow cloudSync={cloudSyncOf(client, { connected })} />
      </SubscriptionProvider>,
    );
  };
  // The plan's reader and the upgrade dialog are chunks of their own: in before the tests, since their first import can
  // outlast a find's one second on a busy machine.
  beforeAll(async () => {
    await preloadUpgradeDialog();
  }, 60_000);
  afterEach(() => setProForTests(null));

  it('on Free, not connected: the Pro badge and Upgrade to Pro in place of Connect', async () => {
    inPlan('free', fakeClient({}).client);
    fireEvent.click(await screen.findByRole('button', { name: 'Upgrade to Pro' }));
    expect(screen.getByRole('img', { name: 'Part of Pro' })).toBeTruthy();
    expect(screen.getByText(/Google Drive sync comes with Pro\./)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Connect' })).toBeNull();
    expect(await screen.findByRole('dialog')).toBeTruthy();
  });

  it('on Free, connected: Paused, why, what stays, Upgrade to Pro and Disconnect', async () => {
    const paused: DriveConnectionAnswer = { ...CONNECTED, included: false, reason: 'plan' };
    inPlan('free', fakeClient({ connected: true }, paused).client, true);
    expect(await screen.findByText('Paused')).toBeTruthy();
    expect(screen.getByText(/The folder and files already in Google Drive stay/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Upgrade to Pro' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Disconnect' })).toBeTruthy();
  });

  it('on Pro: Connect, with no badge', async () => {
    inPlan('pro', fakeClient({}).client);
    await act(async () => {});
    expect(await screen.findByRole('button', { name: 'Connect' })).toBeTruthy();
    expect(screen.queryByRole('img', { name: 'Part of Pro' })).toBeNull();
  });
});

describe('GoogleDriveRow', () => {
  it('Connect leaves for liveworkspace’s /drive/connect, coming back with Cloud Sync open', async () => {
    window.history.replaceState(null, '', '/project/p1?tab=2');
    const assign = vi.fn();
    vi.spyOn(window, 'location', 'get').mockReturnValue({ ...window.location, assign });
    const { client, calls } = fakeClient({});
    renderWithKit(<GoogleDriveRow cloudSync={cloudSyncOf(client)} />);
    // Not connected: nothing asked of the service.
    expect(calls).toEqual([]);
    expect(screen.getByText('Not connected')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Connect' }));
    const back =
      'http://localhost:3000/project/p1?tab=2&settings=account%3Aaccount&section=cloud-sync';
    expect(assign).toHaveBeenCalledWith(
      `https://lw.test/drive/connect?return=${encodeURIComponent(back)}`,
    );
    // Back from Google out of the browser's cache: Connect is let go, and a press leaves again (busy-buttons.md).
    const button = screen.getByRole('button', { name: 'Connect' });
    expect(button.getAttribute('aria-busy')).toBe('true');
    const shown = new Event('pageshow');
    Object.defineProperty(shown, 'persisted', { value: true });
    act(() => void window.dispatchEvent(shown));
    expect(button.getAttribute('aria-busy')).not.toBe('true');
    fireEvent.click(button);
    expect(assign).toHaveBeenCalledTimes(2);
    // The page's own entry names Cloud Sync, so Back from Google reopens it.
    vi.restoreAllMocks();
    expect(window.location.search).toBe('?tab=2&settings=account%3Aaccount&section=cloud-sync');
  });

  it('opening it for someone connected asks for a pass and shows the connection', async () => {
    const { client, calls } = fakeClient({ connected: true }, CONNECTED);
    renderWithKit(<GoogleDriveRow cloudSync={cloudSyncOf(client, { connected: true })} />);
    await waitFor(() => expect(screen.getByText('Last synced 3 mins ago')).toBeTruthy());
    expect(calls).toContain('check');
    expect(
      screen.getByText('Your work is synced to “liveworkspace” in Google Drive.'),
    ).toBeTruthy();
  });

  // The owner, 2026-12-13: "double logo bad". The row's one mark is the one every Profile row carries; it draws no
  // cloud of its own before its name.
  it('draws no mark of its own before Google Drive', async () => {
    const { client } = fakeClient({ connected: true }, CONNECTED);
    renderWithKit(<GoogleDriveRow cloudSync={cloudSyncOf(client, { connected: true })} />);
    await waitFor(() => screen.getByText('Last synced 3 mins ago'));
    const name = document.getElementById('googleDrive-label')!;
    expect(name.textContent).toBe('Google Drive');
    expect(name.parentElement!.parentElement!.querySelectorAll('svg')).toHaveLength(0);
  });

  it('Disconnect asks first, neutrally, then shows Not connected', async () => {
    const { client } = fakeClient({ connected: true }, CONNECTED);
    renderWithKit(<GoogleDriveRow cloudSync={cloudSyncOf(client, { connected: true })} />);
    await waitFor(() => screen.getByText('Last synced 3 mins ago'));
    fireEvent.click(screen.getByRole('button', { name: 'Disconnect' }));
    expect(screen.getByText('Disconnect Google Drive?')).toBeTruthy();
    expect(client.disconnect).not.toHaveBeenCalled();
    const buttons = screen.getAllByRole('button', { name: 'Disconnect' });
    await act(async () => {
      fireEvent.click(buttons[buttons.length - 1]!);
    });
    expect(client.disconnect).toHaveBeenCalledOnce();
    await waitFor(() => expect(screen.getByText('Not connected')).toBeTruthy());
  });

  it('a read still on its way when Disconnect lands does not bring the connection back', async () => {
    const { client } = fakeClient({ connected: true }, CONNECTED);
    // The opening read answers; the one after the pass is held until after Disconnect.
    let release: () => void = () => {};
    vi.mocked(client.connection)
      .mockImplementationOnce(async () => ok(CONNECTED))
      .mockImplementationOnce(
        () => new Promise((resolve) => (release = () => resolve(ok(CONNECTED)))),
      );
    renderWithKit(<GoogleDriveRow cloudSync={cloudSyncOf(client, { connected: true })} />);
    await waitFor(() => screen.getByText('Last synced 3 mins ago'));
    await waitFor(() => expect(client.connection).toHaveBeenCalledTimes(2));
    fireEvent.click(screen.getByRole('button', { name: 'Disconnect' }));
    const buttons = screen.getAllByRole('button', { name: 'Disconnect' });
    await act(async () => {
      fireEvent.click(buttons[buttons.length - 1]!);
    });
    await waitFor(() => expect(screen.getByText('Not connected')).toBeTruthy());
    await act(async () => release());
    expect(screen.getByText('Not connected')).toBeTruthy();
    expect(screen.queryByText('Last synced 3 mins ago')).toBeNull();
  });

  it('reads a cancel at Google once, calmly, and takes it out of the address', async () => {
    window.history.replaceState(
      null,
      '',
      '/explorer?settings=profile&section=cloud-sync&drive=cancelled',
    );
    const { client } = fakeClient({});
    renderWithKit(<GoogleDriveRow cloudSync={cloudSyncOf(client)} />);
    expect(screen.getByText('Connection cancelled. Connect whenever you’re ready.')).toBeTruthy();
    await waitFor(() =>
      expect(window.location.search).toBe('?settings=profile&section=cloud-sync'),
    );
  });
});

describe('the Cloud Sync section', () => {
  function Probe({ host }: { host: CloudSyncHost | null }) {
    const cloudSync = useCloudSync(host);
    const profile = accountCategories({
      all: {},
      set: () => {},
      identity: { name: 'Ada', email: 'ada@example.com' },
      cloudSync,
    }).find((c) => c.id === 'account');
    return <p>{profile?.rows.map((r) => r.section ?? '-').join(',')}</p>;
  }

  it('shows only once the service says the deployment offers Drive', async () => {
    const on = fakeClient({ enabled: true });
    const host = {
      client: on.client,
      workspaceOrigin: 'https://lw.test',
      settingsParam: 'profile',
    };
    renderWithKit(<Probe host={host} />);
    await waitFor(() => expect(screen.getByText(/Cloud Sync/)).toBeTruthy());

    const off = fakeClient({ enabled: false });
    const offHost = {
      client: off.client,
      workspaceOrigin: 'https://lw.test',
      settingsParam: 'profile',
    };
    const { container } = renderWithKit(<Probe host={offHost} />);
    await waitFor(() => expect(off.client.config).toHaveBeenCalled());
    expect(container.textContent).not.toContain('Cloud Sync');
  });

  it('asks nothing for a guest (no host)', () => {
    renderWithKit(<Probe host={null} />);
    expect(screen.queryByText(/Cloud Sync/)).toBeNull();
  });
});
