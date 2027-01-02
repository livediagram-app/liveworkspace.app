// @vitest-environment jsdom
// Job Role and Team in Details: the same control New Person has.
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { newDetails } from '@livemanage/people';
import { expect, it, vi } from 'vitest';
import { onScreen } from '@/test/on-screen';
import { DetailsDialog } from './DetailsDialog';
import { suggestedFor } from './StartJourney';

const TEAMS = vi.hoisted(() => [
  { id: 't1', name: 'Storefront' },
  { id: 't2', name: 'Front of House' },
]);
vi.mock('@/hooks/persistence/useAccountBootstrap', () => ({
  useAccountBootstrap: () => ({ accountUserId: 'user_sam' }),
}));
vi.mock('@/lib/explorer-host', () => ({ useTokenTeams: () => TEAMS }));

const box = (name: string) => screen.getByRole<HTMLInputElement>('combobox', { name });

it('suggests both while someone is edited, and saves what was picked or typed', async () => {
  const page = onScreen(<DetailsDialog onClose={() => {}} />, {
    file: { details: { ...newDetails(), title: 'Wizard of Light Bulbs', team: 'Payments' } },
  });
  expect(box('Job Role').value).toBe('Wizard of Light Bulbs');
  fireEvent.change(box('Job Role'), { target: { value: 'front desk' } });
  fireEvent.click(await screen.findByRole('option', { name: 'Hotel Receptionist' }));
  fireEvent.change(box('Team'), { target: { value: '' } });
  const rows = within(screen.getByRole('listbox')).getAllByRole('option');
  expect(rows.map((row) => row.textContent)).toEqual(['FHFront of House', 'SStorefront']);
  fireEvent.click(rows[0]!);
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() =>
    expect(page.file().details).toMatchObject({
      title: 'Hotel Receptionist',
      team: 'Front of House',
    }),
  );
  // The team's name alone: nothing says which space it was.
  expect(JSON.stringify(page.asked)).not.toContain('t2');
});

it.each([
  ['Hotel Receptionist', 'a'],
  ['Accountant', 'an'],
  ['HR Manager', 'an'],
  ['SEO Specialist', 'an'],
  ['UX Designer', 'a'],
  ['Sales Manager', 'a'],
])('reads %s with “%s”', (role, article) => {
  expect(suggestedFor(role)).toBe(`Suggested for ${article} ${role}`);
});
