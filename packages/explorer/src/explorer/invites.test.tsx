// The Invites view (livediagram's TeamInvitesPane): a card per invitation waiting, answered in place.
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AnsweredInvitation, PendingInvitation, TeamsHost } from '../data/teams';
import { teamChanges } from '../data/teamChanges';
import { createFakeIndex } from '../test/fakeClient';
import type { ExplorerView } from '../views';
import { Explorer } from './Explorer';

const invite = (over: Partial<PendingInvitation> = {}): PendingInvitation => ({
  id: 'i1',
  teamId: 't9',
  teamName: 'Ops Crew',
  organisation: 'Acme',
  role: 'admin',
  invitedByName: 'Ann',
  memberCount: 3,
  createdAt: Date.now() - 5 * 60_000,
  ...over,
});

function fakeTeams(waiting: PendingInvitation[]) {
  let invitations = waiting;
  const answer = vi.fn(
    async (id: string, accept: boolean): Promise<{ ok: true; value: AnsweredInvitation }> => {
      invitations = invitations.filter((i) => i.id !== id);
      return {
        ok: true,
        value: { teamId: 't9', teamName: 'Ops Crew', status: accept ? 'joined' : 'declined' },
      };
    },
  );
  const onTeamsChanged = vi.fn();
  const host = {
    myTeams: vi.fn(async () => ({ teams: [], invitations })),
    team: async () => null,
    answer,
    onTeamsChanged,
  } as unknown as TeamsHost;
  return { host, answer, onTeamsChanged };
}

function page(view: ExplorerView, invitations: PendingInvitation[], onNavigate = vi.fn()) {
  const teams = fakeTeams(invitations);
  render(
    <Explorer
      app="livediagram"
      client={createFakeIndex({}).client}
      view={view}
      onNavigate={onNavigate}
      itemHref={(i) => `/d/${i.id}`}
      onCreate={vi.fn()}
      viewerId="user_me"
      heroHidden
      teamsHost={teams.host}
    />,
  );
  return { onNavigate, ...teams };
}

describe('Invites', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => teamChanges.reset());

  it('shows a card per invitation, with Accept and Decline', async () => {
    page({ kind: 'invites' }, [invite()]);
    expect(await screen.findByText('Ops Crew')).toBeTruthy();
    // A line's whole text, though a name or an organisation in it is its own <bdi>.
    const text = (want: RegExp) =>
      screen.getByText((_, el) => el?.tagName === 'SPAN' && want.test(el.textContent ?? ''));
    expect(text(/^Acme · 3 members$/)).toBeTruthy();
    expect(text(/^Ann invited you .*, as an admin\.$/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Accept the invitation to Ops Crew' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Decline the invitation to Ops Crew' })).toBeTruthy();
  });

  it('says the invites couldn’t load, never a blank page, and tries again', async () => {
    const teams = fakeTeams([invite()]);
    const myTeams = teams.host.myTeams as ReturnType<typeof vi.fn>;
    myTeams.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    render(
      <Explorer
        app="livediagram"
        client={createFakeIndex({}).client}
        view={{ kind: 'invites' }}
        onNavigate={vi.fn()}
        itemHref={(i) => `/d/${i.id}`}
        onCreate={vi.fn()}
        viewerId="user_me"
        heroHidden
        teamsHost={teams.host}
      />,
    );
    expect(await screen.findByText('Couldn’t load your invites')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Try Again' }));
    expect(await screen.findByText('Ops Crew')).toBeTruthy();
    expect(screen.queryByText('Couldn’t load your invites')).toBeNull();
  });

  it('isolates the organisation and the inviter’s name, so right-to-left text turns nothing around', async () => {
    page({ kind: 'invites' }, [
      invite({ organisation: '\u202Eevil org', invitedByName: '\u202Enna' }),
    ]);
    expect(await screen.findByText('Ops Crew')).toBeTruthy();
    expect(screen.getByText('\u202Eevil org').tagName).toBe('BDI');
    expect(screen.getByText('\u202Enna').tagName).toBe('BDI');
  });

  it('accepts in place: the team joins the sidebar and opens', async () => {
    const { onNavigate, answer, onTeamsChanged } = page({ kind: 'invites' }, [invite()]);
    fireEvent.click(
      await screen.findByRole('button', { name: 'Accept the invitation to Ops Crew' }),
    );
    await waitFor(() => expect(answer).toHaveBeenCalledWith('i1', true));
    await waitFor(() =>
      expect(onNavigate).toHaveBeenCalledWith(
        { kind: 'team', id: 't9', tab: 'files' },
        '/explorer/team?id=t9&tab=files',
      ),
    );
    expect(onTeamsChanged).toHaveBeenCalled();
    expect(await screen.findByText('You joined Ops Crew.')).toBeTruthy();
    expect(screen.getByRole('treeitem', { name: /Ops Crew/ })).toBeTruthy();
  });

  it('declines in place: the card goes', async () => {
    const { answer } = page({ kind: 'invites' }, [invite()]);
    fireEvent.click(
      await screen.findByRole('button', { name: 'Decline the invitation to Ops Crew' }),
    );
    await waitFor(() => expect(answer).toHaveBeenCalledWith('i1', false));
    expect(await screen.findByText('You declined the invitation to Ops Crew.')).toBeTruthy();
    expect(await screen.findByText('No pending invites')).toBeTruthy();
  });

  it('keeps a declined card gone when a list read asked before the answer lands after it', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['Date'] });
    try {
      const { host } = page({ kind: 'invites' }, [invite()]);
      const decline = await screen.findByRole('button', {
        name: 'Decline the invitation to Ops Crew',
      });
      // Back to the tab a while later: the list is being read again as the card is declined.
      let land = () => {};
      const myTeams = vi.mocked(host.myTeams);
      myTeams.mockImplementationOnce(
        (signal?: AbortSignal) =>
          new Promise((resolve, reject) => {
            signal?.addEventListener('abort', () =>
              reject(new DOMException('Aborted', 'AbortError')),
            );
            land = () => resolve({ teams: [], invitations: [invite()] });
          }),
      );
      const reads = myTeams.mock.calls.length;
      vi.setSystemTime(Date.now() + 60_000);
      act(() => void window.dispatchEvent(new Event('focus')));
      act(() => void document.dispatchEvent(new Event('visibilitychange')));
      await waitFor(() => expect(myTeams.mock.calls.length).toBe(reads + 1));
      fireEvent.click(decline);
      expect(await screen.findByText('No pending invites')).toBeTruthy();
      await act(async () => land());
      expect(screen.getByText('No pending invites')).toBeTruthy();
    } finally {
      vi.useRealTimers();
    }
  });

  it('says so when none wait; with an Inbox there is no Invites row (owner, 2026-12-12)', async () => {
    page({ kind: 'invites' }, []);
    expect(await screen.findByText('No pending invites')).toBeTruthy();
    expect(screen.queryByRole('treeitem', { name: /^Invites/ })).toBeNull();
  });

  // Work Tracker 1006: someone opening the invitation email signed out was told they had none.
  it('signed out, says invitations wait for a sign-in and offers Sign In and Create Account back here', async () => {
    const teams = fakeTeams([invite()]);
    render(
      <Explorer
        app="livediagram"
        client={createFakeIndex({}).client}
        view={{ kind: 'invites' }}
        onNavigate={vi.fn()}
        itemHref={(i) => `/d/${i.id}`}
        onCreate={vi.fn()}
        viewerId="guest_me"
        heroHidden
        teamsHost={teams.host}
        signedIn={false}
        signInHref="/sign-in?return=%2Fexplorer%2Finvites"
        signUpHref="/sign-up?return=%2Fexplorer%2Finvites"
      />,
    );
    expect(await screen.findByText('Your invitations are waiting')).toBeTruthy();
    expect(screen.queryByText('No pending invites')).toBeNull();
    const card = document.querySelector('[data-invites-signed-out]')!;
    const links = [...card.querySelectorAll('a')].map((a) => [
      a.textContent,
      a.getAttribute('href'),
    ]);
    expect(links).toEqual([
      ['Sign In', '/sign-in?return=%2Fexplorer%2Finvites'],
      ['Create Account', '/sign-up?return=%2Fexplorer%2Finvites'],
    ]);
    // Nothing of any invitation shows, and nothing is asked for one.
    expect(screen.queryByText('Ops Crew')).toBeNull();
    expect(teams.host.myTeams).not.toHaveBeenCalled();
  });

  it('signed out with no sign-up to offer, still offers Sign In and never says none', async () => {
    render(
      <Explorer
        app="livediagram"
        client={createFakeIndex({}).client}
        view={{ kind: 'invites' }}
        onNavigate={vi.fn()}
        itemHref={(i) => `/d/${i.id}`}
        onCreate={vi.fn()}
        viewerId="guest_me"
        heroHidden
        signedIn={false}
        signInHref="/sign-in"
      />,
    );
    expect(await screen.findByText('Your invitations are waiting')).toBeTruthy();
    const card = document.querySelector('[data-invites-signed-out]')!;
    expect([...card.querySelectorAll('a')].map((a) => a.textContent)).toEqual(['Sign In']);
  });

  it('waits in the Inbox instead: counted on its row, listed above its rows', async () => {
    page({ kind: 'inbox' }, [invite()]);
    expect(await screen.findByRole('region', { name: 'Space Invitations' })).toBeTruthy();
    expect(screen.queryByRole('treeitem', { name: /^Invites/ })).toBeNull();
    expect(screen.getByRole('treeitem', { name: /^Inbox/ }).textContent).toMatch(/1/);
  });
});
