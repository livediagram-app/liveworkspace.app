// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FULL, onScreen, wide } from '@/test/on-screen';
import { ActionsView } from './ActionsView';

const net = vi.hoisted(() => ({ ask: vi.fn(), actions: vi.fn() }));
vi.mock('@/lib/person/client', async (real) => ({
  ...(await real<object>()),
  askPerson: net.ask,
  listActions: net.actions,
}));
beforeEach(() => {
  wide(1300);
  net.ask.mockReset();
  net.actions.mockReset().mockResolvedValue({ actions: [], partial: false });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const row = (personId: string, personName: string, recordId: string, id: string, text: string) => ({
  personId,
  personName,
  recordId,
  from: '2026-09-01',
  mine: true,
  action: { id, text, due: null, doneOn: null, assignee: 'user_sam' },
});

describe('the Actions tab', () => {
  it('groups this person’s by when they are due, with what is finished folded away', async () => {
    const page = onScreen(<ActionsView />, { file: FULL });
    expect(screen.getByRole('region', { name: 'Overdue' }).textContent).toContain('Find a project');
    expect(screen.getByRole('region', { name: 'Later' }).textContent).toContain('Write a plan');
    expect(screen.queryByText('Book the time off')).toBeNull();
    press('Show Finished');
    expect(screen.getByText('Book the time off')).toBeTruthy();
    press('Add Action');
    expect(page.opened).toEqual([{ kind: 'action', id: null }]);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Finish Find a project' }));
    await waitFor(() => expect(page.asked.at(-1)?.body).toEqual({ doneOn: '2026-10-05' }));
  });

  it('lists everyone’s, and ticks each in its own file', async () => {
    net.actions.mockResolvedValue({
      actions: [
        row('p2', 'Tom Hale', 'c9', 'z', 'Send the draft'),
        row('p1', 'Priya Nair', 'c2', 'x2', 'Find a project'),
      ],
      partial: true,
    });
    const page = onScreen(<ActionsView />, { file: FULL });
    fireEvent.change(screen.getByLabelText('Whose actions'), { target: { value: 'all' } });
    const link = await screen.findByRole('link', { name: 'Send the draft' });
    expect(link.getAttribute('href')).toBe('/person/p2#r=c9');
    expect(screen.getByText(/could not be read/)).toBeTruthy();
    net.ask.mockRejectedValueOnce(new Error('offline'));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Finish Send the draft' }));
    expect(await screen.findByText(/seem to be offline/)).toBeTruthy();
    expect(net.ask).toHaveBeenCalledWith('p2', expect.anything(), 'PUT', 'records/c9/actions/z', {
      doneOn: '2026-10-05',
    });
    // The open person's goes through the page, so what is behind the list changes too.
    fireEvent.click(screen.getByRole('checkbox', { name: 'Finish Find a project' }));
    await waitFor(() => expect(page.asked.at(-1)?.path).toBe('records/c2/actions/x2'));
    expect(net.ask).toHaveBeenCalledTimes(1);
  });

  it('asks the server nothing for someone kept only here', () => {
    onScreen(<ActionsView />, { file: FULL, offline: true });
    expect(net.actions).not.toHaveBeenCalled();
    expect(screen.queryByLabelText('Whose actions')).toBeNull();
  });

  it('shows an example to whoever can add one, and a reader that there are none', () => {
    onScreen(<ActionsView />);
    expect(screen.getByRole('region', { name: 'Example' })).toBeTruthy();
    cleanup();
    onScreen(<ActionsView />, { level: 'view' });
    expect(screen.getByText('Priya has no actions.')).toBeTruthy();
  });
});
