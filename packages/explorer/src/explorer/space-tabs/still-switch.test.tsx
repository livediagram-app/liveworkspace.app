// @vitest-environment jsdom
// What a space's page keeps still across a tab switch (liveworkspace/docs/specs/004-index/one-explorer.md "A space's
// tabs", Work Tracker 1719), each a cause measured in a browser before the fix: a team's header and tabs never give way
// to the loading skeleton when the page is drawn anew; the Files count keeps its badge's room while unknown; the
// Dashboard's Most Used Images draws its last read at once on a return; the incoming tab fades in.
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TeamDetails, TeamsHost } from '../../data/teams';
import { teamChanges } from '../../data/teamChanges';
import type { GalleryHost, SpaceLibraryHosts } from '../../library/types';
import { createFakeIndex, makeItem } from '../../test/fakeClient';
import type { ExplorerView } from '../../views';
import { Explorer } from '../Explorer';

const TEAM = { id: 't1', name: 'Design' };
const details: TeamDetails = {
  team: { id: 't1', name: 'Design', organisation: null, myRole: 'member', myMemberId: 'm1' },
  members: [
    {
      id: 'm1',
      userId: 'user_me',
      email: 'me@x.test',
      name: 'Sam Doe',
      role: 'member',
      status: 'joined',
    },
  ],
  inviteLink: null,
};

function teamsHost(): TeamsHost {
  return {
    myTeams: vi.fn(async () => ({ teams: [{ ...TEAM, memberCount: 1 }], invitations: [] })),
    team: vi.fn(async () => details),
  } as unknown as TeamsHost;
}

const gallery = (): GalleryHost => ({
  list: vi.fn(async () => []),
  usage: vi.fn(async () => ({ uses: {}, unchecked: new Set<string>() })),
  imageBlob: vi.fn(async () => new Blob()),
  remove: vi.fn(async () => {}),
});

function page(
  view: ExplorerView,
  {
    index = createFakeIndex({ items: [makeItem(1, { teamId: 't1' }), makeItem(2)] }),
    ...extra
  }: {
    teamsHost?: TeamsHost;
    spaces?: (team: string | null) => SpaceLibraryHosts;
    index?: ReturnType<typeof createFakeIndex>;
  } = {},
) {
  const client = index.client;
  const props = {
    app: 'livedocuments' as const,
    client,
    onNavigate: vi.fn(),
    itemHref: (i: { id: string }) => `/p/${i.id}`,
    onCreate: vi.fn(),
    viewerId: 'user_me',
    heroHidden: true,
    teams: [TEAM],
    ...extra,
  };
  const out = render(<Explorer {...props} view={view} />);
  return {
    ...out,
    redraw: (next: ExplorerView) => out.rerender(<Explorer {...props} view={next} />),
  };
}

beforeEach(() => localStorage.clear());
afterEach(() => {
  cleanup();
  teamChanges.reset();
});

describe('a switch between a space’s tabs', () => {
  it('draws a team’s header and tabs at once when its page is drawn anew, never the skeleton', async () => {
    const host = teamsHost();
    const { redraw } = page({ kind: 'team', id: 't1' }, { teamsHost: host });
    expect(await screen.findByRole('heading', { level: 1, name: 'Design' })).toBeTruthy();
    // Files is drawn by another pane than the Dashboard: the team's page is drawn anew.
    redraw({ kind: 'team', id: 't1', tab: 'files' });
    expect(document.querySelector('[data-team-members-loading]')).toBeNull();
    expect(screen.getByRole('heading', { level: 1, name: 'Design' })).toBeTruthy();
    expect(screen.getByRole('tab', { name: /Files/ }).getAttribute('aria-selected')).toBe('true');
    // Read again behind it, so a change made elsewhere still lands.
    await waitFor(() => expect(host.team).toHaveBeenCalledTimes(2));
  });

  it('keeps the Files count’s room, unseen, while the count is unknown', async () => {
    const index = createFakeIndex({ items: [makeItem(1, { teamId: 't1' }), makeItem(2)] });
    // The Files count's read of the root, after the Dashboard's answer, still out.
    index.hold.add('listItems');
    page({ kind: 'dashboard' }, { index });
    const files = await screen.findByRole('tab', { name: /Files/ });
    const room = files.querySelector('[data-count-room]');
    expect(room?.getAttribute('aria-hidden')).toBe('true');
    expect(room?.className).toContain('invisible');
    // The room and a real badge take the same width for up to two digits.
    expect(room?.className).toContain('min-w-[1.625rem]');
  });

  it('shows the count in that room once Files has read it', async () => {
    const { redraw } = page({ kind: 'all' });
    await screen.findByText('Item 2');
    redraw({ kind: 'dashboard' });
    const files = await screen.findByRole('tab', { name: /Files/ });
    await waitFor(() => expect(files.querySelector('[data-count-room]')).toBeNull());
    expect(files.textContent).toMatch(/Files\s*1/);
  });

  it('draws the Dashboard’s Most Used Images from its last read on a return', async () => {
    const host = gallery();
    const spaces = () => ({ gallery: host });
    const { redraw } = page({ kind: 'dashboard' }, { spaces });
    const images = () => document.querySelector('[data-space-dash-card="images"]');
    await waitFor(() => expect(images()?.getAttribute('aria-busy')).toBeNull());
    redraw({ kind: 'all' });
    await screen.findByText('Item 2');
    expect(images()).toBeNull();
    redraw({ kind: 'dashboard' });
    expect(images()).not.toBeNull();
    // Drawn at once from the last read: no skeleton taller than the card it becomes.
    expect(images()?.getAttribute('aria-busy')).toBeNull();
  });

  it('fades the incoming tab in, only where motion is welcome', async () => {
    page({ kind: 'dashboard' });
    const panel = await screen.findByRole('tabpanel');
    expect(panel.className).toContain('motion-safe:animate-fade-in');
  });
});
