// Merge Organisations (organisations.md "Merging organisations", Work Tracker 1837): the organisation to merge and this
// one as full-width rows, Merge above Into, each with its logo or initials, full name and counts; Merge a picker
// (a select-only combobox) of every other organisation the person runs, read with its counts in one request; a
// single choice a plain row; the closing organisation named in full under them.
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { MergeChoice, MyTeams, OrganisationRef, TeamsHost } from '../data/teams';
import { TeamsProvider } from '../teams/context';
import { MergeDialog, teamsAndPeople } from './MergeDialog';

// Pro on or off for a test, and billing's merge (check, then move) as the subscription service answers it.
const pro = vi.hoisted(() => ({
  on: false,
  organisationMerge: vi.fn(async () => ({ ok: true, moves: true })),
}));
vi.mock('@liveworkspace/subscription-ui', async (original) => ({
  ...(await original<typeof import('@liveworkspace/subscription-ui')>()),
  proOn: () => pro.on,
  useBilling: () =>
    pro.on ? { organisations: { organisationMerge: pro.organisationMerge } } : null,
}));

const INTO = { id: 'org_into', name: 'Just Eat Takeaway.com Group Design and Research' };
const LONG = 'liveworkspace Product and Engineering Studio of the Northern Hemisphere';
const LOGO = `data:image/png;base64,${'A'.repeat(40)}`;

const ORGS: OrganisationRef[] = [
  { id: INTO.id, name: INTO.name, role: 'admin' },
  { id: 'org_a', name: LONG, role: 'admin' },
  { id: 'org_b', name: 'Takeaway.com Logistics', role: 'admin' },
  { id: 'org_c', name: 'Menulog', role: 'admin' },
  // One they are only in: never offered.
  { id: 'org_m', name: 'Member Only', role: 'member' },
];
const COUNTS: MergeChoice[] = [
  { id: 'org_a', name: LONG, teams: 4, people: 23 },
  { id: 'org_b', name: 'Takeaway.com Logistics', teams: 1, people: 1 },
  { id: 'org_c', name: 'Menulog', teams: 3, people: 19 },
];

function setup(
  orgs: OrganisationRef[] = ORGS,
  over: Partial<TeamsHost> = {},
  choices: () => Promise<MergeChoice[]> = async () => COUNTS,
) {
  const mergeChoices = vi.fn(choices);
  const mergeOrganisations = vi.fn(async () => ({ ok: true as const, value: null }));
  const host = {
    myTeams: async (): Promise<MyTeams> => ({ teams: [], invitations: [], organisations: orgs }),
    teamLogos: async () => ({ teams: {}, organisations: { org_c: LOGO } }),
    mergeChoices,
    mergeOrganisations,
    ...over,
  } as unknown as TeamsHost;
  const onClose = vi.fn();
  const onDone = vi.fn();
  render(
    <TeamsProvider host={host} signedIn eager>
      <MergeDialog
        organisation={INTO}
        into={{ teams: 7, people: 64 }}
        onClose={onClose}
        onDone={onDone}
      />
    </TeamsProvider>,
  );
  return { mergeChoices, mergeOrganisations, onClose, onDone };
}

const row = (which: 'from' | 'into') =>
  document.querySelector<HTMLElement>(`[data-merge-row="${which}"]`)!;

describe('Merge Organisations', () => {
  it('stacks Merge above Into as full-width rows, names in full with counts, read once', async () => {
    const { mergeChoices } = setup();
    // The rows' parts are blocks in a browser, read with a pause between; jsdom joins them as they are.
    const picker = await screen.findByRole('combobox', {
      name: /^Merge\s*liveworkspace .* Hemisphere\s*4 teams · 23 people\s*Closes after$/,
    });
    expect(mergeChoices).toHaveBeenCalledWith(INTO.id, expect.any(AbortSignal));
    // Merge first, then Into, in the document's order.
    expect(
      row('from').compareDocumentPosition(row('into')) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    // The picker's name (above) reads the label, the organisation, its counts and that it closes.
    expect(mergeChoices).toHaveBeenCalledTimes(1);
    expect(picker.className).toContain('w-full');
    // Full names, never cut: no truncation, a wrapping name.
    const name = within(picker).getByText(LONG);
    expect(name.className).not.toContain('truncate');
    expect(name.className).toContain('[overflow-wrap:anywhere]');
    expect(within(row('into')).getByText(INTO.name).className).not.toContain('truncate');
    expect(row('into').textContent).toContain('7 teams · 64 people');
    expect(row('into').textContent).toContain('Keeps its name');
    expect(row('from').textContent).toContain('Closes after');
    // Initials when there's no logo.
    expect(picker.textContent).toContain('LH');
    // The closing organisation named in full under them.
    expect(screen.getByText(/then closes, and this can’t be undone/).textContent).toContain(LONG);
  });

  it('lists every other organisation you run with its logo or initials, full name and counts', async () => {
    setup();
    const picker = await screen.findByRole('combobox', { name: /Merge/ });
    await waitFor(() => expect(picker.textContent).toContain('23 people'));
    fireEvent.click(picker);
    const list = await screen.findByRole('listbox', { name: 'Organisations you run' });
    const options = within(list).getAllByRole('option');
    expect(options.map((o) => o.getAttribute('data-merge-choice'))).toEqual([
      'org_a',
      'org_b',
      'org_c',
    ]);
    expect(options[0]?.getAttribute('aria-selected')).toBe('true');
    expect(options[1]!.textContent).toContain('1 team · 1 person');
    await waitFor(() => expect(options[2]!.querySelector('img')?.getAttribute('src')).toBe(LOGO));
    expect(picker?.getAttribute('aria-expanded')).toBe('true');
    // Choosing one closes the list and names it everywhere.
    fireEvent.click(options[1]!);
    await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull());
    expect(picker.textContent).toContain('Takeaway.com Logistics');
    expect(screen.getByText(/then closes/).textContent).toContain('Takeaway.com Logistics');
  });

  it('works from the keyboard, and Escape closes the list but not the dialog', async () => {
    const { mergeOrganisations, onClose, onDone } = setup();
    const picker = await screen.findByRole('combobox', { name: /Merge/ });
    picker.focus();
    fireEvent.keyDown(picker, { key: 'ArrowDown' });
    await screen.findByRole('listbox');
    expect(picker.getAttribute('aria-activedescendant')).toBeTruthy();
    const active = () => document.getElementById(picker.getAttribute('aria-activedescendant')!);
    expect(active()?.getAttribute('data-merge-choice')).toBe('org_a');
    fireEvent.keyDown(picker, { key: 'End' });
    expect(active()?.getAttribute('data-merge-choice')).toBe('org_c');
    fireEvent.keyDown(picker, { key: 'ArrowUp' });
    expect(active()?.getAttribute('data-merge-choice')).toBe('org_b');
    fireEvent.keyDown(picker, { key: 'Home' });
    fireEvent.keyDown(picker, { key: 'PageDown' });
    expect(active()?.getAttribute('data-merge-choice')).toBe('org_c');
    fireEvent.keyDown(picker, { key: 'PageUp' });
    fireEvent.keyDown(picker, { key: 'ArrowDown' });
    fireEvent.keyDown(picker, { key: 'Enter' });
    await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull());
    expect(picker.textContent).toContain('Takeaway.com Logistics');
    expect(document.activeElement).toBe(picker);

    fireEvent.keyDown(picker, { key: ' ' });
    await screen.findByRole('listbox');
    fireEvent.keyDown(picker, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull());
    expect(onClose).not.toHaveBeenCalled();

    fireEvent.keyDown(picker, { key: 'ArrowUp' });
    await screen.findByRole('listbox');
    fireEvent.keyDown(picker, { key: 'Tab' });
    await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull());
    // A key the list doesn't use, closed, opens nothing.
    fireEvent.keyDown(picker, { key: 'a' });
    expect(screen.queryByRole('listbox')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Merge' }));
    await waitFor(() => expect(mergeOrganisations).toHaveBeenCalledWith(INTO.id, 'org_b'));
    await waitFor(() => expect(onDone).toHaveBeenCalled());
  });

  it('closes the list on a press outside it, choosing nothing; a second press on the picker closes it', async () => {
    setup();
    const picker = await screen.findByRole('combobox', { name: /Merge/ });
    fireEvent.click(picker);
    await screen.findByRole('listbox');
    fireEvent.click(picker);
    await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull());
    fireEvent.click(picker);
    const options = within(await screen.findByRole('listbox')).getAllByRole('option');
    fireEvent.pointerMove(options[2]!);
    expect(picker.getAttribute('aria-activedescendant')).toBe(options[2]!.id);
    // A press inside the list keeps it open.
    fireEvent.pointerDown(options[2]!);
    expect(screen.getByRole('listbox')).toBeTruthy();
    // A press elsewhere in the dialog closes it too (the dialog stops presses inside it from bubbling).
    fireEvent.pointerDown(screen.getByText('Its admins become admins here.'));
    await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull());
    fireEvent.click(picker);
    await screen.findByRole('listbox');
    fireEvent.pointerDown(document.body);
    await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull());
    expect(picker.textContent).toContain(LONG);
  });

  it('shows a single organisation to merge as a row, not a picker', async () => {
    const { mergeOrganisations } = setup([ORGS[0]!, ORGS[1]!]);
    await waitFor(() => expect(row('from').textContent).toContain(LONG));
    expect(screen.queryByRole('combobox')).toBeNull();
    await waitFor(() => expect(row('from').textContent).toContain('4 teams · 23 people'));
    fireEvent.click(screen.getByRole('button', { name: 'Merge' }));
    await waitFor(() => expect(mergeOrganisations).toHaveBeenCalledWith(INTO.id, 'org_a'));
  });

  it('shows the names alone while the counts load, and when they can’t be read', async () => {
    let fail: (e: Error) => void = () => {};
    const { mergeChoices } = setup(
      ORGS,
      {},
      () =>
        new Promise<MergeChoice[]>((_, reject) => {
          fail = reject;
        }),
    );
    const picker = await screen.findByRole('combobox', { name: /Merge/ });
    expect(picker.querySelector('[data-merge-counts-loading]')).not.toBeNull();
    await waitFor(() => expect(mergeChoices).toHaveBeenCalled());
    fail(new Error('offline'));
    await waitFor(() => expect(picker.querySelector('[data-merge-counts-loading]')).toBeNull());
    expect(picker.textContent).not.toContain('teams');
    expect(picker.textContent).toContain(LONG);
  });

  it('shows names alone with a host that cannot read the counts', async () => {
    setup(ORGS, { mergeChoices: undefined });
    const picker = await screen.findByRole('combobox', { name: /Merge/ });
    expect(picker.querySelector('[data-merge-counts-loading]')).toBeNull();
    expect(picker.textContent).not.toContain('teams');
  });

  it('says so, and reads nothing, when you run no other organisation', async () => {
    const { mergeChoices, onClose } = setup([ORGS[0]!, ORGS[4]!]);
    expect(await screen.findByText('You don’t run another organisation')).toBeTruthy();
    expect(mergeChoices).not.toHaveBeenCalled();
    // The footer's answer is Close (the header has its own).
    fireEvent.click(screen.getAllByRole('button', { name: 'Close' }).at(-1)!);
    await waitFor(() => expect(onClose).toHaveBeenCalled());
  });

  it('says a refusal under the rows and stays open', async () => {
    const { onClose } = setup([ORGS[0]!, ORGS[1]!], {
      mergeOrganisations: vi.fn(async () => ({
        ok: false as const,
        error: 'organisation_team_limit' as const,
      })),
    });
    await waitFor(() => expect(row('from').textContent).toContain(LONG));
    fireEvent.click(screen.getByRole('button', { name: 'Merge' }));
    expect((await screen.findByRole('alert')).textContent).toBe(
      'An organisation can have up to 200 teams.',
    );
    expect(onClose).not.toHaveBeenCalled();
  });

  it.each([
    ['organisation_team_limit', true, true],
    ['organisation_team_limit', false, false],
    ['offline', true, false],
  ])(
    'refused with %s after billing (moved: %s), gives the billing back: %s',
    async (error, moves, back) => {
      pro.on = true;
      pro.organisationMerge.mockClear();
      pro.organisationMerge.mockResolvedValue({ ok: true, moves });
      try {
        setup([ORGS[0]!, ORGS[1]!], {
          mergeOrganisations: vi.fn(async () => ({ ok: false as const, error })),
        });
        await waitFor(() => expect(row('from').textContent).toContain(LONG));
        fireEvent.click(screen.getByRole('button', { name: 'Merge' }));
        await screen.findByRole('alert');
        expect(pro.organisationMerge.mock.calls).toEqual([
          ['org_a', INTO.id, true],
          ['org_a', INTO.id],
          ...(back ? [[INTO.id, 'org_a']] : []),
        ]);
      } finally {
        pro.on = false;
        pro.organisationMerge.mockClear();
        pro.organisationMerge.mockResolvedValue({ ok: true, moves: true });
      }
    },
  );

  it('with Pro on, checks and moves the billing first, and stops when billing refuses', async () => {
    pro.on = true;
    try {
      const { mergeOrganisations } = setup([ORGS[0]!, ORGS[1]!]);
      await waitFor(() => expect(row('from').textContent).toContain(LONG));
      pro.organisationMerge.mockRejectedValueOnce(new Error('offline'));
      fireEvent.click(screen.getByRole('button', { name: 'Merge' }));
      expect((await screen.findByRole('alert')).textContent).toContain('Couldn’t reach billing');
      expect(mergeOrganisations).not.toHaveBeenCalled();
      pro.organisationMerge.mockClear();
      fireEvent.click(screen.getByRole('button', { name: 'Merge' }));
      await waitFor(() => expect(mergeOrganisations).toHaveBeenCalledWith(INTO.id, 'org_a'));
      expect(pro.organisationMerge.mock.calls).toEqual([
        ['org_a', INTO.id, true],
        ['org_a', INTO.id],
      ]);
    } finally {
      pro.on = false;
    }
  });

  it('keeps focus on the picker when an option is pressed', async () => {
    setup();
    const picker = await screen.findByRole('combobox', { name: /Merge/ });
    fireEvent.click(picker);
    const option = within(await screen.findByRole('listbox')).getAllByRole('option')[1]!;
    // The press's default (moving focus) is held back.
    expect(fireEvent.mouseDown(option)).toBe(false);
  });

  it('words the counts in the singular and plural', () => {
    expect(teamsAndPeople({ teams: 1, people: 1 })).toBe('1 team · 1 person');
    expect(teamsAndPeople({ teams: 0, people: 2 })).toBe('0 teams · 2 people');
  });
});
