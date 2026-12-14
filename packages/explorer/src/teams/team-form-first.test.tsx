import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TeamFormDialog } from './TeamFormDialog';

// New Team opened from the site's Organisations page (liveworkspace/docs/specs/010-site/site.md "Organisations"):
// Add to Organisation starts on there, and still turns off; everywhere else it starts off. While it is on there, the
// dialog says what was pressed: New Organisation, made with Create Organisation; turned off, it is New Team again.

afterEach(cleanup);

const search = vi.fn(async () => ({ exact: null, matches: [] }));

function open(first?: boolean) {
  const onSubmit = vi.fn(
    async (_input: { name: string; organisation: string | null; onItsOwn?: boolean }) => ({
      ok: true as const,
      value: null,
    }),
  );
  render(
    <TeamFormDialog
      mode="create"
      search={search}
      onSubmit={onSubmit}
      onClose={() => {}}
      {...(first === undefined ? {} : { addToOrganisationFirst: first })}
    />,
  );
  return onSubmit;
}

describe('New Team with Add to Organisation first', () => {
  it('starts off without the prop', () => {
    open();
    expect(
      screen.getByRole('switch', { name: 'Add to Organisation' }).getAttribute('aria-checked'),
    ).toBe('false');
    expect(screen.getByRole('dialog', { name: 'New Team' })).toBeTruthy();
    fireEvent.click(screen.getByRole('switch', { name: 'Add to Organisation' }));
    // Turned on by hand, it is still New Team: only Create an Organisation asks for an organisation first.
    expect(screen.getByRole('dialog', { name: 'New Team' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Create Team' })).toBeTruthy();
  });

  it('is New Organisation with the prop, and New Team again once turned off', async () => {
    open(true);
    expect(screen.getByRole('dialog', { name: 'New Organisation' })).toBeTruthy();
    expect(
      screen.getByText('Your company’s teams in one place, starting with this one.'),
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Create Organisation' })).toBeTruthy();
    fireEvent.click(screen.getByRole('switch', { name: 'Add to Organisation' }));
    expect(await screen.findByRole('dialog', { name: 'New Team' })).toBeTruthy();
    expect(screen.getByText('One home for your work, in every app.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Create Team' })).toBeTruthy();
  });

  it('starts on with the prop, and sends the organisation typed', async () => {
    const onSubmit = open(true);
    expect(
      screen.getByRole('switch', { name: 'Add to Organisation' }).getAttribute('aria-checked'),
    ).toBe('true');
    expect(screen.getByText('A new organisation, run by you, with this team in it.')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Team Name'), { target: { value: 'Design' } });
    fireEvent.change(screen.getByLabelText('Organisation Name'), {
      target: { value: 'Harbour Studio' },
    });
    fireEvent.submit(screen.getByLabelText('Team Name').closest('form')!);
    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
    expect(onSubmit.mock.calls[0]![0]).toMatchObject({
      name: 'Design',
      organisation: 'Harbour Studio',
    });
    expect(onSubmit.mock.calls[0]![0]).not.toHaveProperty('onItsOwn');
  });

  it('still turns off, and the team is then made on its own', async () => {
    const onSubmit = open(true);
    fireEvent.click(screen.getByRole('switch', { name: 'Add to Organisation' }));
    fireEvent.change(screen.getByLabelText('Team Name'), { target: { value: 'Design' } });
    fireEvent.submit(screen.getByLabelText('Team Name').closest('form')!);
    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
    expect(onSubmit.mock.calls[0]![0]).toMatchObject({ organisation: null, onItsOwn: true });
  });
});
