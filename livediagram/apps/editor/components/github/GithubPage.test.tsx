// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GithubAccountResponse } from '@livediagram/api-schema';

// The GitHub page in Tools (docs/specs/027-repositories/github-diagrams.md "Connecting").

const api = vi.hoisted(() => ({ account: vi.fn(), start: vi.fn(), disconnect: vi.fn() }));
vi.mock('@/lib/api-client', () => ({
  apiGithubAccount: api.account,
  apiGithubStart: api.start,
  apiGithubDisconnect: api.disconnect,
}));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock('@liveworkspace/ui/toast', () => ({ useToast: () => toast }));
const confirm = vi.hoisted(() => vi.fn(async () => true));
vi.mock('@liveworkspace/workbench/hooks/ui/useConfirm', () => ({ useConfirm: () => confirm }));

import { ownerOf, proService, withPro, type Who } from '@/test/pro';
import { setProForTests } from '@liveworkspace/subscription-ui/testing';
import { GITHUB_TIER_MS, GithubPage } from './GithubPage';

const account = (over: object = {}): GithubAccountResponse =>
  ({
    login: 'ana-gh',
    connections: [
      {
        installationId: 7,
        account: 'acme',
        connectedAt: Date.now(),
        manageUrl: 'https://github.com/organizations/acme/settings/installations/7',
        repositories: [
          {
            id: 1,
            name: 'acme/shop',
            branch: 'main',
            link: 'in_charge',
            diagrams: [{ id: 'd1', name: 'Shop', state: 'locked' }, { reason: 'no_access' }],
            ...over,
          },
        ],
      },
    ],
  }) as never;
const page = () => render(<GithubPage ownerId="ana" documentId="d1" onLeave={() => {}} />);

beforeEach(() => vi.spyOn(console, 'warn').mockImplementation(() => {}));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.restoreAllMocks();
});

describe('the GitHub page', () => {
  it('says what connecting does, and starts it from this diagram', async () => {
    api.account.mockResolvedValue({ login: null, connections: [] });
    api.start.mockRejectedValue(new Error('no'));
    page();
    fireEvent.click(await screen.findByRole('button', { name: 'Connect GitHub' }));
    expect(api.start).toHaveBeenCalledWith('ana', 'connect', '/document/d1');
    await waitFor(() => expect(toast.error).toHaveBeenCalled());
  });
  it('lists the diagrams it locks, and why one did not without naming it', async () => {
    api.account.mockResolvedValue(account());
    page();
    expect((await screen.findByRole('link', { name: 'Shop' })).getAttribute('href')).toBe(
      '/document/d1',
    );
    expect(screen.getByText("A diagram you can't manage")).toBeTruthy();
    expect(screen.getByText("1 diagram didn't lock.")).toBeTruthy();
    expect(
      screen.getByRole('link', { name: 'Open livediagram.toml in acme/shop' }).getAttribute('href'),
    ).toBe('https://github.com/acme/shop/blob/main/livediagram.toml');
  });
  it('says what needs Pro before anybody connects, with Pro on alone', async () => {
    api.account.mockResolvedValue({ login: null, connections: [] });
    page();
    await screen.findByRole('button', { name: 'Connect GitHub' });
    expect(screen.queryByText('For diagrams in a space with Pro.')).toBeNull();
    cleanup();
    setProForTests(true);
    try {
      page();
      expect(await screen.findByText('For diagrams in a space with Pro.')).toBeTruthy();
    } finally {
      setProForTests(null);
    }
  });
  const needsPro = (who: Who) => {
    setProForTests(true);
    api.account.mockResolvedValue(
      account({ diagrams: [{ id: 'd1', reason: 'needs_pro', space: ownerOf(who) }] }),
    );
    const { fetcher } = proService(who);
    render(withPro(<GithubPage ownerId="ana" documentId="d1" onLeave={() => {}} />, fetcher, who));
  };
  it('offers Pro for the team the diagram is in, not for My Work', async () => {
    try {
      needsPro('admin');
      fireEvent.click(await screen.findByRole('button', { name: 'Upgrade to Pro' }));
      expect((await screen.findByRole('dialog')).textContent).toContain('Garden');
      expect(screen.getByText('Needs Pro')).toBeTruthy();
      // Theirs, so never called one they can't manage.
      expect(screen.getByRole('link', { name: 'One of your diagrams' })).toBeTruthy();
    } finally {
      setProForTests(null);
    }
  });
  it('has a team’s member ask an admin', async () => {
    try {
      needsPro('member');
      expect(await screen.findByRole('button', { name: 'Ask an Admin' })).toBeTruthy();
      expect(screen.queryByRole('button', { name: 'Upgrade to Pro' })).toBeNull();
    } finally {
      setProForTests(null);
    }
  });
  it('looks once more at a diagram that needs Pro, and only once', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      api.account.mockResolvedValue(
        account({ diagrams: [{ id: 'd1', name: 'Shop', reason: 'needs_pro' }] }),
      );
      page();
      await screen.findByText('Needs Pro');
      await vi.advanceTimersByTimeAsync(GITHUB_TIER_MS * 3);
      expect(api.account).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  });
  it('says a repository without the setting locks nothing', async () => {
    api.account.mockResolvedValue(account({ link: 'not_in_charge', diagrams: [] }));
    page();
    expect(await screen.findByText('Saves copies only, so nothing locks')).toBeTruthy();
  });
  it('disconnects only once asked', async () => {
    api.account.mockResolvedValue(account());
    api.disconnect.mockResolvedValue(undefined);
    page();
    confirm.mockResolvedValueOnce(false);
    fireEvent.click(await screen.findByRole('button', { name: 'Disconnect' }));
    await waitFor(() => expect(confirm).toHaveBeenCalled());
    expect(api.disconnect).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Disconnect' }));
    await waitFor(() => expect(api.disconnect).toHaveBeenCalledWith('ana', 7));
    await waitFor(() => expect(toast.success).toHaveBeenCalled());
  });
  it('offers to try again when it cannot be read', async () => {
    api.account.mockRejectedValueOnce(new Error('no')).mockResolvedValue(account());
    page();
    fireEvent.click(await screen.findByRole('button', { name: 'Try Again' }));
    expect(await screen.findByRole('link', { name: 'Shop' })).toBeTruthy();
  });
});
