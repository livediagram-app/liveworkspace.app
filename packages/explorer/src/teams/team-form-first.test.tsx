import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TeamFormDialog } from './TeamFormDialog';

// New Team opened from the site's Organisations page (liveworkspace/docs/specs/010-site/site.md "Organisations"):
// Add to Organisation starts on there, and still turns off; everywhere else it starts off.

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
