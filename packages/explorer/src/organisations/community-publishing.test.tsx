// Community Publishing (liveworkspace/docs/specs/003-accounts/organisations.md "Community publishing", Work Tracker
// 2077): an organisation's admins turn it off for all its teams from its menu; everyone else in it sees the same
// switch, locked; the dialog always says what the switch can't stop.
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { OrganisationPage, TeamsHost } from '../data/teams';
import { createFakeIndex } from '../test/fakeClient';
import { Explorer } from '../explorer/Explorer';

const ORG = 'org_north';
const SWITCH = 'Community Publishing in This Organisation’s Teams';

function orgPage(role: 'admin' | 'member', communityOff?: boolean): OrganisationPage {
  return {
    organisation: {
      id: ORG,
      name: 'Northwind',
      myRole: role,
      people: 4,
      ...(communityOff === undefined ? {} : { communityOff }),
    },
    teams: [
      {
        id: 't1',
        name: 'Design',
        memberCount: 2,
        admins: ['Sam Doe'],
        myRole: 'member',
        requested: false,
      },
    ],
    people: [],
    requests: [],
  };
}

function open(role: 'admin' | 'member', communityOff?: boolean, over: Partial<TeamsHost> = {}) {
  const setOff = vi.fn(async (_id: string, off: boolean) => ({
    ok: true as const,
    value: { off },
  }));
  const host = {
    myTeams: vi.fn(async () => ({
      teams: [],
      invitations: [],
      organisations: [{ id: ORG, name: 'Northwind', role }],
    })),
    organisation: vi.fn(async () => orgPage(role, communityOff)),
    setOrganisationCommunityOff: setOff,
    onTeamsChanged: vi.fn(),
    ...over,
  } as unknown as TeamsHost;
  const onWorkspace = vi.fn();
  render(
    <Explorer
      app="liveplanner"
      client={createFakeIndex({ items: [] }).client}
      view={{ kind: 'organisation', id: ORG }}
      onNavigate={vi.fn()}
      itemHref={(i) => `/p/${i.id}`}
      onCreate={vi.fn()}
      viewerId="user_me"
      heroHidden
      teams={[]}
      teamsHost={host}
      onWorkspace={onWorkspace}
    />,
  );
  return { host, setOff, onWorkspace };
}

async function openDialog(row: string) {
  fireEvent.click(await screen.findByRole('button', { name: 'Northwind options' }));
  fireEvent.click(await screen.findByRole('menuitem', { name: row }));
  return within(await screen.findByRole('dialog', { name: 'Community Publishing' }));
}

const CANT_STOP =
  'This covers files in the organisation’s spaces only. Someone can still copy or move a file to a space of their own and publish it from there.';

beforeEach(() => localStorage.clear());

describe('Community Publishing', () => {
  it('lets an admin turn it off, saying what it covers and what it can’t stop', async () => {
    const { setOff, onWorkspace, host } = open('admin', false);
    const dialog = await openDialog('Community Publishing');
    const toggle = dialog.getByRole('switch', { name: SWITCH });
    expect(toggle.getAttribute('aria-checked')).toBe('true');
    expect(dialog.getByText(CANT_STOP)).toBeTruthy();
    expect(dialog.getByRole<HTMLButtonElement>('button', { name: 'Save' }).disabled).toBe(true);

    fireEvent.click(toggle);
    expect(dialog.getByText(CANT_STOP)).toBeTruthy();
    fireEvent.click(dialog.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(setOff).toHaveBeenCalledWith(ORG, true));
    await waitFor(() => expect(onWorkspace).toHaveBeenCalledWith('Organisation.CommunityOff'));
    // The dialog goes and the page is read again, so its menu says so.
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(host.organisation).toHaveBeenCalledTimes(2));
  });

  it('says Off in the menu while it is, and turns it back on', async () => {
    const { setOff, onWorkspace } = open('admin', true);
    const dialog = await openDialog('Community Publishing · Off');
    const toggle = dialog.getByRole('switch', { name: SWITCH });
    expect(toggle.getAttribute('aria-checked')).toBe('false');
    fireEvent.click(toggle);
    fireEvent.click(dialog.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(setOff).toHaveBeenCalledWith(ORG, false));
    await waitFor(() => expect(onWorkspace).toHaveBeenCalledWith('Organisation.CommunityOn'));
  });

  it('keeps the dialog open and says why when the change is refused', async () => {
    const { onWorkspace } = open('admin', false, {
      setOrganisationCommunityOff: vi.fn(async () => ({
        ok: false as const,
        error: 'unavailable',
      })),
    });
    const dialog = await openDialog('Community Publishing');
    fireEvent.click(dialog.getByRole('switch', { name: SWITCH }));
    fireEvent.click(dialog.getByRole('button', { name: 'Save' }));
    expect(await dialog.findByRole('alert')).toBeTruthy();
    expect(onWorkspace).not.toHaveBeenCalled();
  });

  it.each([
    [false, 'Community Publishing', 'true'],
    [true, 'Community Publishing · Off', 'false'],
  ])(
    'shows a member the switch (off: %s) but not a way to change it',
    async (off, row, checked) => {
      const { setOff } = open('member', off);
      const dialog = await openDialog(row);
      const toggle = dialog.getByRole<HTMLButtonElement>('switch', { name: SWITCH });
      expect(toggle.getAttribute('aria-checked')).toBe(checked);
      expect(toggle.disabled).toBe(true);
      expect(dialog.getByText('Only the organisation’s admins can change this.')).toBeTruthy();
      expect(dialog.getByText(CANT_STOP)).toBeTruthy();
      expect(dialog.queryByRole('button', { name: 'Save' })).toBeNull();
      fireEvent.click(toggle);
      expect(setOff).not.toHaveBeenCalled();
      fireEvent.click(dialog.getByText('Close', { selector: 'button *, button' }));
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    },
  );

  it('offers nothing where accounts has no switch yet', async () => {
    open('member');
    await screen.findByRole('heading', { name: 'Northwind' });
    expect(screen.queryByRole('button', { name: 'Northwind options' })).toBeNull();
  });
});
