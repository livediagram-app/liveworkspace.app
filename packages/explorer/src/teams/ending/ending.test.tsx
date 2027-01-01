// @vitest-environment jsdom
// Deleting and leaving any space (liveworkspace/docs/specs/003-accounts/ending-a-space.md): what each dialog says and
// sends, the last space, the default space asked for, and somebody with no space of their own.
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { forgetSpaces, sayTokenOwnSpace, spacesHere } from '@liveworkspace/ui/own-space';
import { meResponse, serviceFetch } from '@liveworkspace/subscription-ui/testing';
import { proOnForTests, withPro } from '@liveworkspace/subscription-ui/testing/who';
import type { MyTeams, TeamDetails, TeamMember, TeamsHost } from '../../data/teams';
import { createFakeIndex, makeItem } from '../../test/fakeClient';
import type { ExplorerView } from '../../views';
import { Explorer } from '../../explorer/Explorer';

proOnForTests();
afterEach(() => {
  cleanup();
  forgetSpaces();
});

/** A promise answered when the test says. */
function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}

const OWN = 'my_user_ada';
const NAME = 'Ada’s Space';
const person = (id: string, name: string, role: 'admin' | 'member' = 'admin'): TeamMember => ({
  id: `m_${id}`,
  userId: `user_${id}`,
  email: `${id}@x.test`,
  name,
  role,
  status: 'joined',
});
const ada = person('ada', 'Ada');
const ben = person('ben', 'Ben Hart');
const WORKS = { id: 'works', name: 'Works', memberCount: 3 };
const SPARE = { id: 'spare', name: 'Spare', memberCount: 1 };
const own = {
  id: OWN,
  name: NAME,
  role: 'admin' as const,
  memberCount: 2,
  invitedCount: 0,
  renamed: false,
};

function hostOf(list: Partial<MyTeams> = {}, members: TeamMember[] = [ada, ben]) {
  const mine: MyTeams = { teams: [WORKS, SPARE], invitations: [], own, ...list };
  const calls = {
    myTeams: vi.fn<TeamsHost['myTeams']>(async () => mine),
    team: vi.fn(async (id: string): Promise<TeamDetails | null> => {
      const name = id === OWN ? NAME : mine.teams.find((t) => t.id === id)?.name;
      return name
        ? {
            team: {
              id,
              name,
              organisation: null,
              myRole: members.find((m) => m.id === ada.id)?.role ?? 'admin',
              myMemberId: members.includes(ada) ? ada.id : null,
              madeForPerson: id === OWN,
            },
            members,
            inviteLink: null,
          }
        : null;
    }),
    remove: vi.fn<TeamsHost['remove']>(async () => ({ ok: true, value: null })),
    removeMember: vi.fn<TeamsHost['removeMember']>(async () => ({
      ok: true,
      value: { teamDeleted: false, removed: 'self' },
    })),
    shareMyWork: vi.fn(),
    changeOrganisation: vi.fn(),
    onTeamsChanged: vi.fn(),
  };
  return { host: calls as unknown as TeamsHost, calls };
}

type Count = { mine: number; others: number };
function open(
  host: TeamsHost,
  view: ExplorerView = { kind: 'people' },
  ending: (id: string) => Promise<Count> = async () => ({ mine: 3, others: 2 }),
) {
  const onNavigate = vi.fn();
  const onCreate = vi.fn();
  const spaceEnding = vi.fn((id: string) => ending(id));
  const client = {
    ...createFakeIndex({ items: [makeItem(1, { title: 'Mine', ownerId: 'user_ada' })] }).client,
    spaceEnding,
  };
  render(
    withPro(
      <Explorer
        app="liveplanner"
        client={client}
        view={view}
        onNavigate={onNavigate}
        itemHref={(i) => `/p/${i.id}`}
        onCreate={onCreate}
        viewerId="user_ada"
        heroHidden
        teamsHost={host}
      />,
      serviceFetch({ me: meResponse() }).fetcher,
    ),
  );
  return { onNavigate, onCreate, spaceEnding };
}

const fromMenu = async (name: string, action: string) => {
  fireEvent.click(await screen.findByRole('button', { name: `${name} options` }));
  fireEvent.click(await screen.findByRole('menuitem', { name: action }));
};
const askDelete = async (name = NAME) => {
  await fromMenu(name, name === NAME ? 'Delete Space' : 'Delete Team');
  return screen.findByRole('dialog', { name: `Delete ${name}?` });
};
const button = (dialog: HTMLElement, name: string | RegExp) =>
  within(dialog).getByRole<HTMLButtonElement>('button', { name });

describe('deleting the reader’s own space', () => {
  it('moves the files they made, the choice selected, to a space nobody else sees into', async () => {
    const { host, calls } = hostOf();
    const { onNavigate, spaceEnding } = open(host);
    const dialog = await askDelete();
    const move = await within(dialog).findByRole<HTMLInputElement>('radio', { name: /Move Them/ });
    expect(spaceEnding.mock.calls[0]![0]).toBe(OWN);
    expect(move.checked).toBe(true);
    expect(dialog.textContent).toContain('The 3 Files You Made in It');
    expect(dialog.textContent).toContain(
      '2 files other people made go back to them, in their own spaces.',
    );
    const to = within(dialog).getByLabelText<HTMLSelectElement>('Move Files To');
    expect(to.value).toBe('spare');
    fireEvent.change(to, { target: { value: 'works' } });
    expect(dialog.textContent).toContain('You and 2 other people see everything in it.');
    // It was where their new files go, so another is asked for.
    fireEvent.change(within(dialog).getByLabelText('New Files Go To'), {
      target: { value: 'works' },
    });
    fireEvent.click(button(dialog, 'Delete Space'));
    await waitFor(() =>
      expect(calls.remove).toHaveBeenCalledWith(OWN, {
        files: 'move',
        to: 'works',
        defaultSpaceId: 'works',
      }),
    );
    await waitFor(() => expect(onNavigate).toHaveBeenCalledWith({ kind: 'all' }, '/explorer/all'));
    expect(await screen.findByText(`${NAME} was deleted.`)).toBeTruthy();
  });

  it('deletes them for good only once told how many and agreed, and tells them again if that changed', async () => {
    const { host, calls } = hostOf({ defaultSpace: { id: 'works', ask: false } });
    calls.remove.mockResolvedValueOnce({ ok: false, error: 'files_changed' });
    const counts = [
      { mine: 3, others: 1 },
      { mine: 1, others: 0 },
    ];
    open(host, { kind: 'people' }, async () => counts.shift()!);
    const dialog = await askDelete();
    fireEvent.click(await within(dialog).findByRole('radio', { name: /Delete Them for Good/ }));
    expect(dialog.textContent).toContain('All 3 files');
    expect(dialog.textContent).toContain('this can’t be undone');
    expect(dialog.textContent).toContain('1 file somebody else made goes back to them');
    // Not where their new files go: nothing else to ask.
    expect(within(dialog).queryByLabelText('New Files Go To')).toBeNull();
    const go = button(dialog, 'Delete Space and 3 Files');
    expect(go.disabled).toBe(true);
    fireEvent.click(within(dialog).getByRole('checkbox', { name: /these 3 files/ }));
    fireEvent.click(go);
    await waitFor(() =>
      expect(calls.remove).toHaveBeenLastCalledWith(OWN, { files: 'delete', count: 3 }),
    );
    expect(await within(dialog).findByText(/The number of files changed/)).toBeTruthy();
    const again = await within(dialog).findByRole<HTMLInputElement>('checkbox', {
      name: /this file/,
    });
    expect(again.checked).toBe(false);
    fireEvent.click(again);
    fireEvent.click(button(dialog, 'Delete Space and 1 File'));
    await waitFor(() =>
      expect(calls.remove).toHaveBeenLastCalledWith(OWN, { files: 'delete', count: 1 }),
    );
    // Changing their mind takes the choice back to the safe one.
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('says how many of them other people may have made, and sends that it did', async () => {
    const words: [{ mine: number; unknown: number }, string, RegExp][] = [
      [
        { mine: 3, unknown: 2 },
        'Other people may have made 2 of these files. They’re',
        /may have made 2 of them$/,
      ],
      [
        { mine: 3, unknown: 1 },
        'Somebody else may have made 1 of these files. It’s',
        /and that somebody else may have made 1 of them$/,
      ],
      [
        { mine: 2, unknown: 2 },
        'Other people may have made any of these 2 files.',
        /may have made any of them$/,
      ],
      [{ mine: 1, unknown: 1 }, 'Somebody else may have made this file.', /may have made it$/],
    ];
    for (const [count, said, tick] of words) {
      const { host, calls } = hostOf({ defaultSpace: { id: 'works', ask: false } });
      open(host, { kind: 'people' }, async () => ({ ...count, others: 0 }));
      const dialog = await askDelete();
      fireEvent.click(await within(dialog).findByRole('radio', { name: /for Good/ }));
      expect(dialog.textContent).toContain(said);
      const go = within(dialog).getByRole<HTMLButtonElement>('button', {
        name: /^Delete Space and/,
      });
      expect(go.disabled).toBe(true);
      fireEvent.click(within(dialog).getByRole('checkbox', { name: tick }));
      fireEvent.click(go);
      await waitFor(() =>
        expect(calls.remove).toHaveBeenLastCalledWith(OWN, {
          files: 'delete',
          count: count.mine,
          unknown: count.unknown,
        }),
      );
      cleanup();
    }
  });

  it('can go back to moving, and asks nothing about files when they made none', async () => {
    const { host, calls } = hostOf();
    open(host, { kind: 'people' }, async () => ({ mine: 2, others: 0 }));
    const dialog = await askDelete();
    fireEvent.click(await within(dialog).findByRole('radio', { name: /Delete Them for Good/ }));
    fireEvent.click(within(dialog).getByRole('radio', { name: /Move Them/ }));
    expect(button(dialog, 'Delete Space').disabled).toBe(false);
    fireEvent.click(button(dialog, 'Cancel'));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(calls.remove).not.toHaveBeenCalled();
    cleanup();
    open(host, { kind: 'people' }, async () => ({ mine: 0, others: 0 }));
    const empty = await askDelete();
    await within(empty).findByLabelText('New Files Go To');
    expect(within(empty).queryByRole('radio')).toBeNull();
  });

  it('says it couldn’t count them, and can be tried again', async () => {
    const { host } = hostOf();
    let up = false;
    open(host, { kind: 'people' }, async () => {
      if (!up) throw new Error('away');
      return { mine: 2, others: 0 };
    });
    const dialog = await askDelete();
    const again = await within(dialog).findByRole('button', { name: 'Try Again' });
    expect(button(dialog, 'Delete Space').disabled).toBe(true);
    up = true;
    fireEvent.click(again);
    expect(await within(dialog).findByRole('radio', { name: /Move Them/ })).toBeTruthy();
  });

  it('keeps the question up to say why it was refused', async () => {
    const { host, calls } = hostOf();
    calls.remove.mockResolvedValue({ ok: false, error: 'own_space_not_ready' });
    open(host);
    const dialog = await askDelete();
    await within(dialog).findByRole('radio', { name: /Move Them/ });
    fireEvent.click(button(dialog, 'Delete Space'));
    expect(await within(dialog).findByText(/still being set up/)).toBeTruthy();
    expect(button(dialog, 'Delete Space').disabled).toBe(false);
  });
});

it('stays up while the space is going, and closes by Escape before that', async () => {
  const { host, calls } = hostOf();
  const pending = deferred<{ ok: true; value: null }>();
  calls.remove.mockReturnValue(pending.promise);
  open(host);
  let dialog = await askDelete();
  await within(dialog).findByRole('radio', { name: /Move Them/ });
  fireEvent.keyDown(dialog, { key: 'Escape' });
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  dialog = await askDelete();
  await within(dialog).findByRole('radio', { name: /Move Them/ });
  fireEvent.click(button(dialog, 'Delete Space'));
  await waitFor(() => expect(button(dialog, 'Cancel').disabled).toBe(true));
  fireEvent.keyDown(dialog, { key: 'Escape' });
  expect(screen.getByRole('dialog')).toBe(dialog);
  // A second press sends nothing more.
  fireEvent.click(button(dialog, 'Delete Space'));
  expect(calls.remove).toHaveBeenCalledTimes(1);
  pending.resolve({ ok: true, value: null });
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
});

it('drops a count that was still being read as it closed', async () => {
  const { host } = hostOf();
  const reading = deferred<Count>();
  open(host, { kind: 'people' }, () => reading.promise);
  const dialog = await askDelete();
  fireEvent.click(button(dialog, 'Cancel'));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  reading.reject(new DOMException('stopped', 'AbortError'));
  expect(await screen.findByRole('button', { name: 'Leave Space' })).toBeTruthy();
});

it('says a team that isn’t their default couldn’t be deleted or left', async () => {
  const { host, calls } = hostOf();
  calls.remove.mockResolvedValue({ ok: false, error: 'files_moving' });
  calls.removeMember.mockResolvedValue({ ok: false, error: 'last_space' });
  open(host, { kind: 'team', id: 'works', tab: 'people' });
  await fromMenu('Works', 'Delete Team');
  fireEvent.click(
    button(await screen.findByRole('dialog', { name: 'Delete Team?' }), 'Delete Team'),
  );
  expect(await screen.findByText(/Works: Files you moved are still on their way/)).toBeTruthy();
  fireEvent.click(await screen.findByRole('button', { name: 'Leave Team' }));
  fireEvent.click(button(await screen.findByRole('dialog', { name: 'Leave Team?' }), 'Leave Team'));
  expect(await screen.findByText(/Works: It’s the only space you have/)).toBeTruthy();
});

describe('the last space somebody has', () => {
  it('can’t be deleted or left, and both say why', async () => {
    const { host, calls } = hostOf({ teams: [] });
    open(host);
    expect(await screen.findByText(/It’s the only space you have/)).toBeTruthy();
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Leave Space' }).disabled).toBe(
      true,
    );
    await fromMenu(NAME, 'Delete Space');
    const dialog = await screen.findByRole('dialog', { name: `${NAME} Can’t Be Deleted` });
    expect(dialog.textContent).toContain('Make or join another first');
    fireEvent.click(button(dialog, 'OK'));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    // One way out, not two buttons that do the same.
    await fromMenu(NAME, 'Delete Space');
    expect(within(await screen.findByRole('dialog')).getAllByRole('button')).toHaveLength(1);
    expect(calls.remove).not.toHaveBeenCalled();
  });
});

describe('what the dialogs say and hold', () => {
  const load = async (mine: number, list: Partial<MyTeams> = {}) => {
    open(hostOf(list).host, { kind: 'people' }, async () => ({ mine, others: 0 }));
    const dialog = await askDelete();
    await within(dialog).findByRole('radio', { name: /^Move (It|Them)/ });
    return dialog;
  };
  const who = (dialog: HTMLElement, label: string) =>
    document.getElementById(
      within(dialog).getByLabelText(label).getAttribute('aria-describedby')!,
    )!;

  it('speaks of one file as one', async () => {
    const dialog = await load(1);
    expect(within(dialog).getByRole('radio', { name: /^Move It(?!e)/ })).toBeTruthy();
    expect(within(dialog).getByRole('radio', { name: /^Delete It for Good/ })).toBeTruthy();
    expect(within(dialog).getByLabelText('Move File To')).toBeTruthy();
    expect(dialog.textContent).toContain('with its folder');
  });

  it('says who sees a space once when files and new files go to the same one', async () => {
    const dialog = await load(3);
    expect(who(dialog, 'Move Files To').className).not.toContain('sr-only');
    expect(who(dialog, 'New Files Go To').className).toContain('sr-only');
    fireEvent.change(within(dialog).getByLabelText('New Files Go To'), {
      target: { value: 'works' },
    });
    expect(who(dialog, 'New Files Go To').className).not.toContain('sr-only');
  });

  it('gives a long space name whole under its picker, for a phone', async () => {
    const name = 'The Northern Lights Research Collective';
    const dialog = await load(3, { teams: [{ id: 'long', name, memberCount: 1 }] });
    expect(dialog.querySelector('[data-ending="full-name"]')?.textContent).toBe(name);
  });

  it('starts leaving with focus on Cancel', async () => {
    open(hostOf().host);
    fireEvent.click(await screen.findByRole('button', { name: 'Leave Space' }));
    const dialog = await screen.findByRole('dialog', { name: `Leave ${NAME}?` });
    await waitFor(() => expect(document.activeElement).toBe(button(dialog, 'Cancel')));
  });

  it('starts the plain leave question on Cancel too', async () => {
    open(hostOf({ defaultSpace: { id: 'spare', ask: false } }).host, {
      kind: 'team',
      id: 'works',
      tab: 'people',
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Leave Team' }));
    const dialog = await screen.findByRole('dialog');
    await waitFor(() => expect(document.activeElement).toBe(button(dialog, 'Cancel')));
  });

  it('tells whoever loses to another’s delete that it has already been deleted', async () => {
    const { host, calls } = hostOf();
    calls.removeMember.mockResolvedValue({ ok: false, error: 'not_found' });
    const { onNavigate } = open(host);
    fireEvent.click(await screen.findByRole('button', { name: 'Leave Space' }));
    const dialog = await screen.findByRole('dialog', { name: `Leave ${NAME}?` });
    fireEvent.click(button(dialog, 'Leave Space'));
    expect(await screen.findByText('This space has already been deleted.')).toBeTruthy();
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(onNavigate).toHaveBeenCalled();
    // The list is read again, so the space leaves the sidebar.
    await waitFor(() => expect(calls.onTeamsChanged).toHaveBeenCalled());
  });

  it('says the same to whoever deletes second', async () => {
    const { host, calls } = hostOf();
    calls.remove.mockResolvedValue({ ok: false, error: 'not_found' });
    open(host);
    const dialog = await askDelete();
    await within(dialog).findByRole('radio', { name: /Move Them/ });
    fireEvent.click(button(dialog, 'Delete Space'));
    expect(await screen.findByText('This space has already been deleted.')).toBeTruthy();
  });
});

describe('leaving', () => {
  it('leaves their own space, its files staying with the others, and picks another default', async () => {
    const { host, calls } = hostOf();
    open(host);
    fireEvent.click(await screen.findByRole('button', { name: 'Leave Space' }));
    const dialog = await screen.findByRole('dialog', { name: `Leave ${NAME}?` });
    expect(dialog.textContent).toContain('stay there, for the people in it');
    calls.removeMember.mockResolvedValueOnce({ ok: false, error: 'last_admin' });
    fireEvent.click(button(dialog, 'Leave Space'));
    expect(await within(dialog).findByText(/needs an admin/)).toBeTruthy();
    fireEvent.click(button(dialog, 'Leave Space'));
    await waitFor(() =>
      expect(calls.removeMember).toHaveBeenLastCalledWith(OWN, ada.id, {
        defaultSpaceId: 'spare',
      }),
    );
    expect(await screen.findByText(`You left ${NAME}.`)).toBeTruthy();
  });

  it('asks for no default when new files go elsewhere, and leaves nothing on Cancel', async () => {
    const { host, calls } = hostOf({ defaultSpace: { id: 'works', ask: false } });
    open(host);
    fireEvent.click(await screen.findByRole('button', { name: 'Leave Space' }));
    const dialog = await screen.findByRole('dialog', { name: `Leave ${NAME}?` });
    expect(within(dialog).queryByLabelText('New Files Go To')).toBeNull();
    fireEvent.click(button(dialog, 'Cancel'));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    fireEvent.click(screen.getByRole('button', { name: 'Leave Space' }));
    fireEvent.click(
      button(await screen.findByRole('dialog', { name: `Leave ${NAME}?` }), 'Leave Space'),
    );
    await waitFor(() => expect(calls.removeMember).toHaveBeenCalledWith(OWN, ada.id, {}));
  });

  it('closes by Escape', async () => {
    open(hostOf().host);
    fireEvent.click(await screen.findByRole('button', { name: 'Leave Space' }));
    fireEvent.keyDown(await screen.findByRole('dialog'), { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('is told to delete it when they are alone in their own', async () => {
    const { host } = hostOf({}, [ada]);
    open(host);
    expect(await screen.findByText(/Delete it instead, from its menu/)).toBeTruthy();
  });

  it('says the last one out of a team deletes it, with the default asked for', async () => {
    const { host, calls } = hostOf({ defaultSpace: { id: 'works', ask: false } }, [ada]);
    calls.removeMember.mockResolvedValue({
      ok: true,
      value: { teamDeleted: true, removed: 'self' },
    });
    open(host, { kind: 'team', id: 'works', tab: 'people' });
    fireEvent.click(await screen.findByRole('button', { name: 'Leave Team' }));
    const dialog = await screen.findByRole('dialog', { name: 'Leave Works?' });
    expect(dialog.textContent).toContain('so leaving deletes the team');
    // Somebody else is in their own, so the one nobody sees into is offered first.
    expect(within(dialog).getByLabelText<HTMLSelectElement>('New Files Go To').value).toBe('spare');
    fireEvent.click(button(dialog, 'Leave and Delete'));
    await waitFor(() =>
      expect(calls.removeMember).toHaveBeenCalledWith('works', ada.id, { defaultSpaceId: 'spare' }),
    );
    expect(await screen.findByText('Works was deleted.')).toBeTruthy();
  });
});

it('deletes a team their new files go to with another picked, everyone’s files going back', async () => {
  const { host, calls } = hostOf({ defaultSpace: { id: 'works', ask: false } });
  const { spaceEnding } = open(host, { kind: 'team', id: 'works', tab: 'people' });
  const dialog = await askDelete('Works');
  expect(dialog.textContent).toContain('Files kept in it go back to whoever made them.');
  fireEvent.click(button(dialog, 'Delete Space'));
  await waitFor(() =>
    expect(calls.remove).toHaveBeenCalledWith('works', { defaultSpaceId: 'spare' }),
  );
  expect(spaceEnding).not.toHaveBeenCalled();
});

// "The default space": what is made on a page is on that page, and only a create that names no place goes to the default.
describe('New', () => {
  const made = async (
    list: Partial<MyTeams>,
    view: ExplorerView,
    myTeams?: TeamsHost['myTeams'],
  ) => {
    const { host, calls } = hostOf(list);
    if (myTeams) calls.myTeams.mockImplementation(myTeams);
    const { onCreate } = open(host, view);
    if (!myTeams) await waitFor(() => expect(spacesHere().members).not.toBeNull());
    fireEvent.click((await screen.findAllByRole('button', { name: /^(New Plan|Create)$/ }))[0]!);
    const row = screen.queryByRole('menuitem', { name: /^New Plan/ });
    if (row) fireEvent.click(row);
    await waitFor(() => expect(onCreate).toHaveBeenCalled());
    cleanup();
    return (onCreate.mock.calls[0] as unknown[])[0];
  };
  const elsewhere = { defaultSpace: { id: 'works', ask: false } };

  it('on their own space’s page names it when new files go elsewhere', async () => {
    const root = { folderId: null, teamId: null };
    expect(await made({}, { kind: 'all' })).toEqual(root);
    expect(await made(elsewhere, { kind: 'all' })).toEqual({ ...root, teamId: OWN });
    expect(await made({ defaultSpace: { id: null, ask: true } }, { kind: 'all' })).toEqual({
      ...root,
      teamId: OWN,
    });
    // Not converted yet, by the name others know it by.
    expect(await made({ ...elsewhere, own: null }, { kind: 'all' })).toEqual({
      ...root,
      teamId: 'my_user_ada',
    });
    // Before their spaces are read, where new files go isn't known.
    expect(await made({}, { kind: 'all' }, () => new Promise(() => {}))).toEqual({
      ...root,
      teamId: OWN,
    });
  });

  it('names no place from Home', async () => {
    expect(await made(elsewhere, { kind: 'home' })).toEqual({ folderId: null, teamId: null });
  });
});

describe('somebody with no space of their own', () => {
  const none = { own: null, noOwn: true };

  it('has no row for one, and its addresses open where their new files go', async () => {
    const { host } = hostOf({ ...none, defaultSpace: { id: 'works', ask: false } });
    open(host, { kind: 'all' });
    expect(await screen.findByRole('heading', { level: 1, name: 'Works' })).toBeTruthy();
    const sidebar = screen.getByRole('complementary', { name: 'Sections' });
    expect(within(sidebar).queryByText('My Work')).toBeNull();
    expect(within(sidebar).getByText('Works')).toBeTruthy();
  });

  it('opens the first space they are in when no default is said', async () => {
    const { host } = hostOf(none);
    open(host, { kind: 'all' });
    expect(await screen.findByRole('heading', { level: 1, name: 'Works' })).toBeTruthy();
  });

  it('renews a token that still names the one they lost, once', async () => {
    sayTokenOwnSpace({ id: OWN, name: NAME, role: 'admin' });
    const { host, calls } = hostOf(none);
    calls.onTeamsChanged.mockRejectedValue(new Error('away'));
    open(host, { kind: 'home' });
    await waitFor(() => expect(calls.onTeamsChanged).toHaveBeenCalledTimes(1));
    expect(spacesHere()).toMatchObject({ own: null, none: true });
    // The old token, read again, doesn't bring it back.
    sayTokenOwnSpace({ id: OWN, name: NAME, role: 'admin' });
    expect(spacesHere().own).toBeNull();
  });
});
