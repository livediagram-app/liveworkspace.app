// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PagePickerDialog } from './PagePickerDialog';

// The page picker (Save as Page, Always in Context's Add a Page): one art for both, the title and line saying which.
afterEach(cleanup);

const PAGES = [
  { id: 'a', name: 'Handbook' },
  { id: 'b', name: 'Deploys', parent: 'a' },
];

describe('the page picker', () => {
  it('wears the hero header with its tree art, its line and close (Work Tracker 1706)', async () => {
    const onPick = vi.fn();
    const onClose = vi.fn();
    render(
      <PagePickerDialog
        title="Save as Page"
        about="The answer becomes a subpage of the page you pick, its sources linked."
        confirmLabel="Save as Page"
        pages={PAGES}
        help="ask"
        onPick={onPick}
        onClose={onClose}
      />,
    );
    const dialog = screen.getByRole('dialog', { name: 'Save as Page' });
    const hero = dialog.querySelector<HTMLElement>('[data-dialog-hero="page-picker"]')!;
    expect(hero.textContent).toContain('its sources linked.');
    fireEvent.click(within(hero).getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledTimes(1);
    fireEvent.click(await within(dialog).findByText('Deploys'));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save as Page' }));
    expect(onPick).toHaveBeenCalledWith('b');
  });
});
