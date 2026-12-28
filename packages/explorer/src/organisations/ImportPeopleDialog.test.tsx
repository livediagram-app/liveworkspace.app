// Import From CSV on an organisation's People tab (liveworkspace/docs/specs/003-accounts/organisations.md "Importing
// people from a CSV", Work Tracker 1788): its admins choose a file and the two options (both off), check it, read the
// report in the future tense, then import or cancel. Nothing is sent to be saved before Import.
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  ImportDone,
  ImportPeopleInput,
  ImportReport,
  ImportRowOutcome,
  OrganisationPage,
  TeamsHost,
} from '../data/teams';
import { Explorer } from '../explorer/Explorer';
import { createFakeIndex, makeItem } from '../test/fakeClient';
import type { ExplorerView } from '../views';

vi.mock('@liveworkspace/ui/download-blob', () => ({ downloadBlob: vi.fn() }));
const { downloadBlob } = await import('@liveworkspace/ui/download-blob');

const ORG = 'org_harbour';

function orgPage(role: 'admin' | 'member'): OrganisationPage {
  return {
    organisation: { id: ORG, name: 'Harbour Studio', myRole: role, people: 1 },
    teams: [
      {
        id: 't1',
        name: 'Design',
        memberCount: 1,
        admins: ['Priya'],
        myRole: 'admin',
        requested: false,
      },
    ],
    people:
      role === 'admin'
        ? [
            {
              userId: 'user_me',
              name: 'Priya Shah',
              email: 'priya@harbour.test',
              picture: null,
              role: 'admin',
              teams: [{ id: 't1', name: 'Design', role: 'admin' }],
            },
          ]
        : [],
    requests: [],
  };
}

const added = (row: number, first: string, team = 'Design', newTeam = false): ImportRowOutcome => ({
  row,
  firstName: first,
  lastName: 'Lee',
  email: `${first.toLowerCase()}@harbour.test`,
  team,
  role: 'Member',
  outcome: 'add',
  teamName: team,
  newTeam,
  roleValue: 'member',
});

const skipped: ImportRowOutcome = {
  ...added(4, 'Hannah', 'Partnerships'),
  outcome: 'skip',
  reason: 'team_not_found',
};

const REPORT: ImportReport = {
  rows: [added(2, 'Olivia'), added(3, 'Kwame'), skipped],
  counts: { add: 2, teamsCreated: 0, skipped: 1 },
  newTeams: [],
};

const WITH_TEAM: ImportReport = {
  rows: [added(2, 'Olivia'), added(3, 'Kwame'), { ...added(4, 'Hannah', 'Partnerships', true) }],
  counts: { add: 3, teamsCreated: 1, skipped: 0 },
  newTeams: ['Partnerships'],
};

const DONE: ImportDone = {
  ...REPORT,
  rows: REPORT.rows.map((r) => ({ ...r })),
  teams: [{ name: 'Design', added: 2, created: false, admins: [] }],
  failedTeams: [],
  emailsSent: false,
  emailsFailed: 0,
};

function fakeHost(role: 'admin' | 'member', over: Partial<TeamsHost> = {}): TeamsHost {
  return {
    myTeams: vi.fn(async () => ({
      teams: [
        {
          id: 't1',
          name: 'Design',
          memberCount: 1,
          organisationId: ORG,
          organisation: 'Harbour Studio',
        },
      ],
      invitations: [],
      organisations: [{ id: ORG, name: 'Harbour Studio', role }],
    })),
    team: vi.fn(async () => null),
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
    invite: vi.fn(),
    resendInvite: vi.fn(),
    setRole: vi.fn(),
    removeMember: vi.fn(),
    resetInviteLink: vi.fn(),
    clearInviteLink: vi.fn(),
    answer: vi.fn(),
    organisation: vi.fn(async () => orgPage(role)),
    checkPeopleImport: vi.fn(async (_id: string, input: ImportPeopleInput) => ({
      ok: true as const,
      value: input.createTeams.length > 0 ? WITH_TEAM : REPORT,
    })),
    importPeople: vi.fn(async () => ({ ok: true as const, value: DONE })),
    ...over,
  };
}

function page(view: ExplorerView, host: TeamsHost) {
  const onNavigate = vi.fn();
  render(
    <Explorer
      app="liveplanner"
      client={createFakeIndex({ items: [makeItem(1, { teamId: 't1' })] }).client}
      view={view}
      onNavigate={onNavigate}
      itemHref={(i) => `/p/${i.id}`}
      onCreate={vi.fn()}
      viewerId="user_me"
      heroHidden
      teams={[{ id: 't1', name: 'Design' }]}
      teamsHost={host}
    />,
  );
  return onNavigate;
}

const people: ExplorerView = { kind: 'organisation', id: ORG, tab: 'people' };

const csvFile = (text: string, name = 'new-starters.csv') =>
  new File([text], name, { type: 'text/csv' });

async function openImport() {
  fireEvent.click(await screen.findByRole('button', { name: 'Import From CSV' }));
  return screen.findByRole('dialog', { name: 'Import People From CSV' });
}

function choose(dialog: HTMLElement, file: File) {
  const input = dialog.querySelector('[data-import-file]') as HTMLInputElement;
  fireEvent.change(input, { target: { files: [file] } });
}

const GOOD =
  'First Name,Last Name,Email Address,Team,Role\nOlivia,Lee,olivia@harbour.test,Design,Member\nKwame,Lee,kwame@harbour.test,Design,\nHannah,Lee,hannah@harbour.test,Partnerships,Member\n';

beforeEach(() => {
  localStorage.clear();
  vi.mocked(downloadBlob).mockClear();
});

describe('Import From CSV', () => {
  it('is on the People tab for its admins only, and only where the host can import', async () => {
    page(people, fakeHost('admin'));
    expect(await screen.findByRole('button', { name: 'Import From CSV' })).toBeTruthy();
  });

  it('is not offered by a host without it', async () => {
    page(people, fakeHost('admin', { importPeople: undefined }));
    expect(await screen.findByText('priya@harbour.test')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Import From CSV' })).toBeNull();
  });

  it('starts with both options off and Check File waiting for a file; the template downloads', async () => {
    page(people, fakeHost('admin'));
    const dialog = await openImport();
    expect(
      within(dialog)
        .getByRole('switch', { name: 'Create Missing Teams' })
        .getAttribute('aria-checked'),
    ).toBe('false');
    expect(
      within(dialog)
        .getByRole('switch', { name: 'Send Email Invitations' })
        .getAttribute('aria-checked'),
    ).toBe('false');
    expect(
      within(dialog).getByText(/no email\. Each person sees their invitation when they sign in/),
    ).toBeTruthy();
    expect(
      within(dialog).getByRole<HTMLButtonElement>('button', { name: 'Check File' }).disabled,
    ).toBe(true);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Download Template' }));
    expect(downloadBlob).toHaveBeenCalledWith(expect.any(Blob), 'people-template.csv');
  });

  it('says a file that can’t be read, and keeps the one there was', async () => {
    const host = fakeHost('admin');
    page(people, host);
    const dialog = await openImport();
    const gone = csvFile(GOOD, 'moved.csv');
    gone.arrayBuffer = async () => {
      throw new DOMException('gone', 'NotFoundError');
    };
    choose(dialog, gone);
    expect((await within(dialog).findByRole('alert')).textContent).toBe(
      'Couldn’t read moved.csv. Check it’s still there, then choose it again.',
    );
    choose(dialog, csvFile(GOOD));
    expect(await within(dialog).findByText(/^3 rows/)).toBeTruthy();
    expect(within(dialog).queryByRole('alert')).toBeNull();
    choose(dialog, gone);
    expect(await within(dialog).findByRole('alert')).toBeTruthy();
    expect(within(dialog).getByText('new-starters.csv')).toBeTruthy();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Check File' }));
    await waitFor(() =>
      expect(host.checkPeopleImport).toHaveBeenCalledWith(
        ORG,
        expect.objectContaining({ fileName: 'new-starters.csv' }),
      ),
    );
  });

  it('checks the file, reports in the future tense, creates a missing team from its row, and imports', async () => {
    const host = fakeHost('admin');
    const onNavigate = page(people, host);
    const dialog = await openImport();
    choose(dialog, csvFile(GOOD));
    expect(await within(dialog).findByText('new-starters.csv')).toBeTruthy();
    expect(within(dialog).getByText(/3 rows · 1 KB/)).toBeTruthy();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Check File' }));
    const report = await screen.findByRole('dialog', { name: 'Import People From CSV' });
    expect(await within(report).findByRole('heading', { name: 'Check the Import' })).toBeTruthy();
    expect(host.checkPeopleImport).toHaveBeenCalledWith(ORG, {
      rows: [
        {
          row: 2,
          firstName: 'Olivia',
          lastName: 'Lee',
          email: 'olivia@harbour.test',
          team: 'Design',
          role: 'Member',
        },
        {
          row: 3,
          firstName: 'Kwame',
          lastName: 'Lee',
          email: 'kwame@harbour.test',
          team: 'Design',
          role: '',
        },
        {
          row: 4,
          firstName: 'Hannah',
          lastName: 'Lee',
          email: 'hannah@harbour.test',
          team: 'Partnerships',
          role: 'Member',
        },
      ],
      createMissingTeams: false,
      createTeams: [],
      sendEmails: false,
      fileName: 'new-starters.csv',
    });
    expect(host.importPeople).not.toHaveBeenCalled();
    // Future tense before Import.
    // The count's label, and each row's pill.
    expect(within(report).getAllByText('Will Be Added')).toHaveLength(3);
    expect(within(report).getByText('Row Will Be Skipped')).toBeTruthy();
    expect(within(report).getAllByText('Will Be Skipped')).toHaveLength(1);
    expect(within(report).queryByText('Added')).toBeNull();
    expect(within(report).getByText('Partnerships isn’t a team in Harbour Studio')).toBeTruthy();
    expect(within(report).getByText('Create Missing Teams off · Emails off')).toBeTruthy();
    // The Skipped filter, then back to All.
    fireEvent.click(within(report).getByRole('button', { name: /^Skipped/ }));
    await waitFor(() => expect(report.querySelectorAll('[data-import-row]')).toHaveLength(1));
    fireEvent.click(within(report).getByRole('button', { name: /^All/ }));
    // Create Partnerships: the one team joins the import, checked again.
    fireEvent.click(within(report).getByRole('button', { name: 'Create Partnerships' }));
    await waitFor(() =>
      expect(host.checkPeopleImport).toHaveBeenLastCalledWith(
        ORG,
        expect.objectContaining({ createTeams: ['Partnerships'] }),
      ),
    );
    expect(await within(report).findByText('Team Will Be Created')).toBeTruthy();
    fireEvent.click(within(report).getByRole('button', { name: /^New Teams/ }));
    expect(await within(report).findByText('Will Be Created')).toBeTruthy();
    fireEvent.click(within(report).getByRole('button', { name: 'Import 3 People' }));
    expect(await within(report).findByText('2 people added to 1 team')).toBeTruthy();
    expect(host.importPeople).toHaveBeenCalledWith(
      ORG,
      expect.objectContaining({ createTeams: ['Partnerships'] }),
    );
    expect(within(report).getByText(/No emails were sent/)).toBeTruthy();
    fireEvent.click(within(report).getByRole('button', { name: 'Download Skipped Rows' }));
    expect(downloadBlob).toHaveBeenCalledWith(expect.any(Blob), 'new-starters-skipped.csv');
    fireEvent.click(within(report).getByRole('button', { name: /^View/ }));
    expect(onNavigate).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'organisation', id: ORG, tab: 'audit' }),
      expect.anything(),
    );
  });

  it('imports only what the report shows: a Create Team whose check failed is not made', async () => {
    let checks = 0;
    const host = fakeHost('admin', {
      checkPeopleImport: vi.fn(async () =>
        ++checks === 1
          ? { ok: true as const, value: REPORT }
          : { ok: false as const, error: 'offline' as never },
      ),
    });
    page(people, host);
    const dialog = await openImport();
    choose(dialog, csvFile(GOOD));
    await within(dialog).findByText('new-starters.csv');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Check File' }));
    fireEvent.click(await within(dialog).findByRole('button', { name: 'Create Partnerships' }));
    await within(dialog).findByRole('alert');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Import 2 People' }));
    await waitFor(() => expect(host.importPeople).toHaveBeenCalled());
    expect(vi.mocked(host.importPeople!).mock.calls[0]![1].createTeams).toEqual([]);
  });

  it('passes over a check whose file was replaced while it was on its way', async () => {
    let answer: (v: { ok: true; value: ImportReport }) => void = () => {};
    const host = fakeHost('admin', {
      checkPeopleImport: vi.fn(
        () => new Promise<{ ok: true; value: ImportReport }>((resolve) => (answer = resolve)),
      ),
    });
    page(people, host);
    const dialog = await openImport();
    choose(dialog, csvFile(GOOD));
    await within(dialog).findByText('new-starters.csv');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Check File' }));
    fireEvent.drop(within(dialog).getByText('new-starters.csv'), {
      dataTransfer: { files: [csvFile(GOOD, 'other.csv')] },
    });
    await within(dialog).findByText('other.csv');
    await act(async () => answer({ ok: true, value: REPORT }));
    // Still on the file step, the new file waiting for its own check.
    expect(within(dialog).queryByRole('button', { name: /^Import \d/ })).toBeNull();
    expect(
      within(dialog).getByRole<HTMLButtonElement>('button', { name: 'Check File' }).disabled,
    ).toBe(false);
  });

  it('sends the options as set, and Back keeps the file; Cancel imports nothing', async () => {
    const host = fakeHost('admin');
    page(people, host);
    const dialog = await openImport();
    choose(dialog, csvFile(GOOD));
    await within(dialog).findByText('new-starters.csv');
    fireEvent.click(within(dialog).getByRole('switch', { name: 'Create Missing Teams' }));
    fireEvent.click(within(dialog).getByRole('switch', { name: 'Send Email Invitations' }));
    expect(
      within(dialog).getByText(/each person is sent the team invitation by email/),
    ).toBeTruthy();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Check File' }));
    await screen.findByRole('heading', { name: 'Check the Import' });
    expect(host.checkPeopleImport).toHaveBeenCalledWith(
      ORG,
      expect.objectContaining({ createMissingTeams: true, sendEmails: true }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(await screen.findByText('new-starters.csv')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(host.importPeople).not.toHaveBeenCalled();
  });

  it("refuses a file whose columns don't match, one with no one in it, and one with too many rows", async () => {
    const host = fakeHost('admin');
    page(people, host);
    const dialog = await openImport();
    choose(dialog, csvFile('First Name,E-mail,Department\nAda,a@x.co,Ops\n', 'staff.csv'));
    expect(await within(dialog).findByText('The columns don’t match.')).toBeTruthy();
    expect(within(dialog).getByText('E-mail')).toBeTruthy();
    expect(
      within(dialog).getByRole<HTMLButtonElement>('button', { name: 'Check File' }).disabled,
    ).toBe(true);
    choose(dialog, csvFile('Email Address,Team\n', 'empty.csv'));
    expect(await within(dialog).findByText('There’s no one in this file.')).toBeTruthy();
    expect(within(dialog).getByText(/Headers only/)).toBeTruthy();
    choose(dialog, csvFile(`Email Address,Team\n${'a@b.co,D\n'.repeat(1240)}`, 'all.csv'));
    expect(await within(dialog).findByText('Too many rows.')).toBeTruthy();
    expect(within(dialog).getByText(/split it into two files/)).toBeTruthy();
    choose(dialog, csvFile('a\u0000b', 'photo.csv'));
    expect(await within(dialog).findByText('That isn’t a CSV file.')).toBeTruthy();
    expect(host.checkPeopleImport).not.toHaveBeenCalled();
  });

  it('says when no row can be imported, and offers nothing to import', async () => {
    const none: ImportReport = {
      rows: [skipped],
      counts: { add: 0, teamsCreated: 0, skipped: 1 },
      newTeams: [],
    };
    page(
      people,
      fakeHost('admin', {
        checkPeopleImport: vi.fn(async () => ({ ok: true as const, value: none })),
      }),
    );
    const dialog = await openImport();
    choose(dialog, csvFile(GOOD));
    await within(dialog).findByText('new-starters.csv');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Check File' }));
    expect(await screen.findByText('No row can be imported.')).toBeTruthy();
    expect(
      screen.getByRole<HTMLButtonElement>('button', { name: 'Nothing to Import' }).disabled,
    ).toBe(true);
  });

  it('shows a refusal from accounts and stays on the step', async () => {
    page(
      people,
      fakeHost('admin', {
        checkPeopleImport: vi.fn(async () => ({ ok: false as const, error: 'admin_only' })),
      }),
    );
    const dialog = await openImport();
    choose(dialog, csvFile(GOOD));
    await within(dialog).findByText('new-starters.csv');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Check File' }));
    expect(await within(dialog).findByRole('alert')).toBeTruthy();
    expect(within(dialog).getByRole('button', { name: 'Check File' })).toBeTruthy();
  });

  it('opens from Invite People: "Inviting a lot of people?"', async () => {
    page({ kind: 'organisation', id: ORG }, fakeHost('admin'));
    fireEvent.click(await screen.findByRole('button', { name: 'Invite People' }));
    const invite = await screen.findByRole('dialog', { name: 'Invite People' });
    expect(within(invite).getByText(/Inviting a lot of people\?/)).toBeTruthy();
    fireEvent.click(within(invite).getByRole('button', { name: 'Import From CSV' }));
    expect(await screen.findByRole('dialog', { name: 'Import People From CSV' })).toBeTruthy();
  });

  it('reads the done step for created teams, failures and emails', async () => {
    const done: ImportDone = {
      ...WITH_TEAM,
      rows: [
        ...WITH_TEAM.rows,
        { ...added(5, 'Lucas', 'Field'), outcome: 'skip', reason: 'team_failed' },
      ],
      counts: { add: 1, teamsCreated: 1, skipped: 1 },
      teams: [{ name: 'Partnerships', added: 1, created: true, admins: ['Hannah Lee'] }],
      failedTeams: ['Field'],
      emailsSent: true,
      emailsFailed: 2,
    };
    page(
      people,
      fakeHost('admin', { importPeople: vi.fn(async () => ({ ok: true as const, value: done })) }),
    );
    const dialog = await openImport();
    choose(dialog, csvFile(GOOD));
    await within(dialog).findByText('new-starters.csv');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Check File' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Import 2 People' }));
    expect(await screen.findByText('1 person added to 1 team')).toBeTruthy();
    expect(screen.getByText(/Each was sent the team invitation by email/)).toBeTruthy();
    expect(screen.getByText(/2 emails couldn’t be sent/)).toBeTruthy();
    expect(screen.getByText(/with Hannah Lee as its admin/)).toBeTruthy();
    expect(screen.getByText(/couldn’t be saved, so none of its rows were imported/)).toBeTruthy();
  });
});
