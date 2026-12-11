// A team's Brand tab (liveworkspace/docs/specs/004-index/one-explorer.md "The Brand tab"): after Assets where the host
// can read a team's kit, at its own address; its admins edit the kit and save it; a member reads it.
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BrandKit, BrandKitAnswer } from '@liveworkspace/settings/brand-kit';
import type { TeamDetails, TeamsHost } from '../../data/teams';
import { teamChanges } from '../../data/teamChanges';
import { Explorer } from '../../explorer/Explorer';
import { createFakeIndex, makeItem } from '../../test/fakeClient';
import type { ExplorerView } from '../../views';

const KIT: BrandKit = {
  name: 'Northwind',
  logos: { light: null, dark: null },
  colours: [{ name: 'Navy', hex: '#1e3a5f', role: 'primary' }],
  fonts: { heading: 'space-grotesk', body: 'inter' },
  startBranded: false,
};

const details = (role: 'admin' | 'member'): TeamDetails => ({
  team: { id: 't1', name: 'Design', organisation: null, myRole: role, myMemberId: 'm1' },
  members: [
    { id: 'm1', userId: 'user_me', email: 'me@x.test', name: 'Sam Doe', role, status: 'joined' },
  ],
  inviteLink: null,
});

function host(role: 'admin' | 'member', brand = true) {
  let answer: BrandKitAnswer = { kit: KIT, canEdit: role === 'admin' };
  const ok = <T,>(value: T) => ({ ok: true as const, value });
  const h = {
    myTeams: vi.fn(async () => ({
      teams: [{ id: 't1', name: 'Design', memberCount: 1 }],
      invitations: [],
    })),
    team: vi.fn(async () => details(role)),
    ...(brand
      ? {
          brandKit: vi.fn(async () => ok(answer)),
          saveBrandKit: vi.fn(async (_t: string, kit: BrandKit | null) => {
            answer = { ...answer, kit };
            return ok(answer);
          }),
        }
      : {}),
  } as unknown as TeamsHost;
  return h;
}

function page(view: ExplorerView, teamsHost: TeamsHost) {
  const onNavigate = vi.fn();
  render(
    <Explorer
      app="livedocuments"
      // Something in the team's Trash, so its Trash tab shows (Work Tracker 1716).
      client={
        createFakeIndex({
          items: [
            makeItem(1, { teamId: 't1' }),
            makeItem(9, { teamId: 't1', title: 'Binned', trashedAt: Date.now() - 1000 }),
          ],
        }).client
      }
      view={view}
      onNavigate={onNavigate}
      itemHref={(i) => `/p/${i.id}`}
      onCreate={vi.fn()}
      viewerId="user_me"
      heroHidden
      teams={[{ id: 't1', name: 'Design' }]}
      teamsHost={teamsHost}
    />,
  );
  return onNavigate;
}

describe('a team’s Brand tab', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => teamChanges.reset());

  it('comes after the Dashboard, Files and Assets, before the Trash, and has its own address', async () => {
    const onNavigate = page({ kind: 'team', id: 't1' }, host('member'));
    expect(await screen.findByText('Item 1')).toBeTruthy();
    expect(screen.getAllByRole('tab').map((t) => t.getAttribute('data-space-tab'))).toEqual([
      'dashboard',
      'files',
      'brand',
      'trash',
      'people',
    ]);
    fireEvent.click(screen.getByRole('tab', { name: /Brand/ }));
    expect(onNavigate).toHaveBeenLastCalledWith(
      { kind: 'team', id: 't1', tab: 'brand' },
      '/explorer/team?id=t1&tab=brand',
    );
  });

  it('is not there where the host can’t read a kit, and its link lands on the Dashboard', async () => {
    page({ kind: 'team', id: 't1', tab: 'brand' }, host('admin', false));
    expect(await screen.findByText('Item 1')).toBeTruthy();
    expect(screen.queryByRole('tab', { name: /Brand/ })).toBeNull();
  });

  it('shows a member the kit, read only, with who edits it', async () => {
    const teamsHost = host('member');
    page({ kind: 'team', id: 't1', tab: 'brand' }, teamsHost);
    expect(await screen.findByText('Admins edit · everyone uses')).toBeTruthy();
    expect(screen.getByRole('tab', { name: /Brand/ }).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByText('Navy')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Save Kit' })).toBeNull();
    expect(teamsHost.brandKit).toHaveBeenCalledWith('t1');
  });

  it('lets an admin change the kit and save it', async () => {
    const teamsHost = host('admin');
    page({ kind: 'team', id: 't1', tab: 'brand' }, teamsHost);
    fireEvent.click(
      await screen.findByRole('switch', { name: /Start New Team Documents Branded/ }),
    );
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Save Kit' })));
    expect(teamsHost.saveBrandKit).toHaveBeenCalledWith('t1', { ...KIT, startBranded: true });
    expect(await screen.findByText('Saved')).toBeTruthy();
  });
});
