// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FULL, onScreen, wide } from '@/test/on-screen';
import { CatchupDrawer } from './CatchupDrawer';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const type = (label: string | RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const catchups = (page: ReturnType<typeof onScreen>) =>
  page.file().records.flatMap(({ record }) => (record.kind === 'catchup' ? [record] : []));

describe('logging a catchup', () => {
  it('saves nothing until something is written, then everything that was', async () => {
    const onClose = vi.fn();
    const page = onScreen(<CatchupDrawer recordId={null} onClose={onClose} />);
    expect(page.asked).toEqual([]);
    press('Great');
    type('Topic', 'Projects');
    type('Notes on Projects', 'Wants to lead one');
    fireEvent.click(screen.getByRole('switch', { name: 'Share in Summary' }));
    type('In one line', 'Ready to lead');
    press('Add Action');
    type('Action', 'Find a project');
    press('Finish Catchup');
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(catchups(page)).toMatchObject([
      {
        draft: false,
        sentiment: 'great',
        headline: 'Ready to lead',
        parts: [{ heading: 'Projects', text: 'Wants to lead one', shared: true }],
        actions: [{ text: 'Find a project', assignee: null, doneOn: null }],
      },
    ]);
  });

  it('leaves nothing behind when it is opened and closed', async () => {
    const onClose = vi.fn();
    const page = onScreen(<CatchupDrawer recordId={null} onClose={onClose} />);
    press('Save Draft');
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(page.file().records).toEqual([]);
  });

  it('keeps the last one, the reminders and what is still open beside it', () => {
    wide(1300);
    onScreen(<CatchupDrawer recordId={null} onClose={vi.fn()} />, { file: FULL });
    const beside = screen.getByRole('complementary');
    expect(within(beside).getByText('Ask about the course')).toBeTruthy();
    expect(within(beside).getByText('Last Time')).toBeTruthy();
    expect(within(beside).getByText('Find a project')).toBeTruthy();
    expect(within(beside).queryByText('Book the time off')).toBeNull();
  });

  it('ticks a reminder off, or leaves it for the catchup after', async () => {
    wide(1300);
    const page = onScreen(<CatchupDrawer recordId={null} onClose={vi.fn()} />, { file: FULL });
    press('Done: Ask about the course');
    await waitFor(() => expect(page.file().reminders[0]?.doneOn).toBe('2026-10-05'));
  });

  it('adds a reminder for next time and a performance entry of its own', async () => {
    const page = onScreen(<CatchupDrawer recordId="c2" onClose={vi.fn()} />, { file: FULL });
    fireEvent.click(screen.getAllByRole('button', { name: /reminder for next time/i })[0]!);
    fireEvent.change(screen.getAllByLabelText('Reminder for next time')[0]!, {
      target: { value: 'Ask how it went' },
    });
    press('Add');
    await waitFor(() =>
      expect(page.file().reminders).toContainEqual(
        expect.objectContaining({ text: 'Ask how it went', after: 'c2' }),
      ),
    );
    press('Save as Performance');
    press('Bad');
    type('Performance', 'Late with the notes');
    press('Save');
    await waitFor(() =>
      expect(page.file().records).toContainEqual(
        expect.objectContaining({
          record: expect.objectContaining({ kind: 'performance', good: false, catchup: 'c2' }),
        }),
      ),
    );
  });

  it('assigns an action to a team member, finishes one and takes one away', async () => {
    const onClose = vi.fn();
    const page = onScreen(<CatchupDrawer recordId="c2" onClose={onClose} />, {
      file: FULL,
      members: [{ userId: 'user_ola', name: 'Ola Berg', email: null, picture: null }] as never,
    });
    type('Who Write a plan is for', 'user_ola');
    fireEvent.click(screen.getByRole('checkbox', { name: 'Finish Find a project' }));
    press('Add Topic');
    fireEvent.click(screen.getAllByRole('button', { name: /^Remove this topic/ })[0]!);
    press('Done');
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    const saved = catchups(page).find((c) => c.date === '2026-09-21');
    expect(saved?.actions).toMatchObject([
      { text: 'Find a project', doneOn: '2026-10-05' },
      { text: 'Write a plan', assignee: 'user_ola' },
    ]);
  });

  it('changes the day, the time and how long it took', async () => {
    const onClose = vi.fn();
    const page = onScreen(<CatchupDrawer recordId="c2" onClose={onClose} />, { file: FULL });
    press('Change Date');
    type('Started at', '14:15');
    type('Minutes', '25');
    press('Done');
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(catchups(page)).toContainEqual(expect.objectContaining({ time: '14:15', minutes: 25 }));
  });

  it('says so when a save is refused, and stays open', async () => {
    const onClose = vi.fn();
    const page = onScreen(<CatchupDrawer recordId={null} onClose={onClose} />);
    page.refuseWith({ status: 413, body: { error: 'file_full' } });
    type('In one line', 'Too much');
    press('Finish Catchup');
    expect(await screen.findByText(/This person’s file is full/)).toBeTruthy();
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe('who may write one', () => {
  it.each(['participate', 'view'] as const)(
    '%s reads it as words, with nothing to type',
    (level) => {
      onScreen(<CatchupDrawer recordId="c2" onClose={vi.fn()} />, { file: FULL, level });
      expect(screen.getByText('Ready for more')).toBeTruthy();
      expect(screen.queryByRole('textbox')).toBeNull();
      expect(screen.queryByRole('button', { name: /Finish Catchup|Delete|Preview/ })).toBeNull();
    },
  );

  it('a participant may tick their own action and no one else’s', () => {
    onScreen(<CatchupDrawer recordId="c2" onClose={vi.fn()} />, {
      file: FULL,
      level: 'participate',
    });
    const tick = (name: string) => screen.queryByRole('checkbox', { name });
    expect(tick('Finish Find a project')?.matches(':disabled, [aria-disabled="true"]')).toBe(false);
    expect(tick('Finish Write a plan')?.matches(':disabled, [aria-disabled="true"]') ?? true).toBe(
      true,
    );
  });
});
