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
import { ApiError } from '@/lib/api/core';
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
    expect(api.account).toHaveBeenCalledWith('ana', 'd1');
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
  describe('where the space it is opened from is on Free', () => {
    const free = (who: Who, over: Partial<GithubAccountResponse> = {}) => {
      setProForTests(true);
      api.account.mockResolvedValue({
        login: null,
        connections: [],
        needsPro: ownerOf(who),
        ...over,
      });
      const service = proService(who);
      render(
        withPro(
          <GithubPage ownerId="ana" documentId="d1" onLeave={() => {}} />,
          service.fetcher,
          who,
        ),
      );
    };
    const noConnect = () => expect(screen.queryByRole('button', { name: /^Connect/ })).toBeNull();
    afterEach(() => setProForTests(null));

    it('Upgrade to Pro takes the place of Connect, says what it adds and what stays free, and opens the upgrade for that space', async () => {
      free('admin');
      const upgrade = await screen.findByRole('button', { name: 'Upgrade to Pro' });
      noConnect();
      expect(screen.getByText('This diagram’s space is on Free')).toBeTruthy();
      expect(screen.getByText(/With Pro, a repository can take charge/)).toBeTruthy();
      expect(screen.getByText(/syncing copies to it stays free/)).toBeTruthy();
      fireEvent.click(upgrade);
      expect((await screen.findByRole('dialog')).textContent).toContain('Garden');
      expect(api.start).not.toHaveBeenCalled();
    });

    it('a member who can’t buy for it is told who can', async () => {
      free('member');
      expect(await screen.findByRole('button', { name: 'Ask an Admin' })).toBeTruthy();
      expect(screen.getByText('An admin can move this space to Pro.')).toBeTruthy();
      expect(screen.queryByRole('button', { name: 'Upgrade to Pro' })).toBeNull();
      noConnect();
    });

    it('with no diagram of theirs open it is their own space, and points at the others', async () => {
      free('owner');
      expect(await screen.findByText('Your own space is on Free')).toBeTruthy();
      expect(screen.getByText(/Open a diagram in it and connect from there/)).toBeTruthy();
      expect(await screen.findByRole('button', { name: 'Upgrade to Pro' })).toBeTruthy();
    });

    it('Connect comes back without a reload once the space has Pro', async () => {
      free('admin');
      await screen.findByRole('button', { name: 'Upgrade to Pro' });
      api.account.mockResolvedValue({ login: null, connections: [] });
      // Back from paying in another tab.
      fireEvent.focus(window);
      expect(await screen.findByRole('button', { name: 'Connect GitHub' })).toBeTruthy();
      expect(screen.queryByRole('button', { name: 'Upgrade to Pro' })).toBeNull();
    });

    it('one that already has Pro here connects while the api catches up', async () => {
      free('owner-pro');
      expect(await screen.findByRole('button', { name: 'Connect GitHub' })).toBeTruthy();
    });

    it('a plan that can’t be read offers nothing to buy, only to look again', async () => {
      setProForTests(true);
      api.account.mockResolvedValue({ login: null, connections: [], needsPro: 't:nowhere' });
      const { fetcher } = proService('admin');
      render(
        withPro(<GithubPage ownerId="ana" documentId="d1" onLeave={() => {}} />, fetcher, 'admin'),
      );
      const again = await screen.findByRole('button', { name: 'Check Again' });
      expect(screen.queryByRole('button', { name: 'Upgrade to Pro' })).toBeNull();
      api.account.mockResolvedValue({ login: null, connections: [] });
      fireEvent.click(again);
      expect(await screen.findByRole('button', { name: 'Connect GitHub' })).toBeTruthy();
    });

    it('with a repository connected already, the offer is made once and Disconnect stays', async () => {
      free('admin', {
        connections: account({
          diagrams: [{ id: 'd1', name: 'Shop', reason: 'needs_pro', space: ownerOf('admin') }],
        }).connections,
      });
      expect(await screen.findAllByRole('button', { name: 'Upgrade to Pro' })).toHaveLength(1);
      expect(screen.queryByRole('button', { name: 'Connect Another Account' })).toBeNull();
      expect(screen.getByRole('button', { name: 'Disconnect' })).toBeTruthy();
      expect(screen.getByText('Needs Pro')).toBeTruthy();
    });

    it('a press the api refuses reads the page again, with no error said', async () => {
      free('admin', { needsPro: undefined });
      api.start.mockRejectedValue(new ApiError('start github', 403, 'github_needs_pro'));
      const press = await screen.findByRole('button', { name: 'Connect GitHub' });
      api.account.mockResolvedValue({
        login: null,
        connections: [],
        needsPro: ownerOf('admin'),
      });
      fireEvent.click(press);
      expect(await screen.findByRole('button', { name: 'Upgrade to Pro' })).toBeTruthy();
      expect(toast.error).not.toHaveBeenCalled();
    });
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
