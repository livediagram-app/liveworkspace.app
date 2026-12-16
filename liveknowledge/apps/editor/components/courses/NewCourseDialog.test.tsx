// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { chromeValue, renderInEditor } from '@/components/ask/test-chrome';
import { NewCourseDialog, type NewCourse } from './NewCourseDialog';

// New Course's Who It's For (courses.md "Making a course"; Work Tracker 1872): Everyone in the Team, Chosen People
// with the people picker, or The Whole Organisation.

const TEAM = [{ userId: 'u_bo', name: 'Bo Chen' }];
const ALL = { everyone: true, organisation: true, teamAdmin: true };

function open(choices?: Parameters<typeof NewCourseDialog>[0]['choices']) {
  const onCreate = vi.fn<(course: NewCourse) => void>();
  renderInEditor(
    <NewCourseDialog busy={false} choices={choices} onCreate={onCreate} onClose={() => {}} />,
    chromeValue('edit', { commentMentions: { candidates: TEAM } }),
  );
  return onCreate;
}

const next = () => screen.getByRole('button', { name: 'Next: Pages' });

async function finish() {
  fireEvent.click(next());
  fireEvent.click(await screen.findByRole('checkbox', { name: /Release Process/ }));
  fireEvent.click(await screen.findByRole('button', { name: 'Create Course' }));
}

describe('NewCourseDialog', () => {
  it('offers Chosen People beside the team and the organisation, and makes the course for whoever is ticked', async () => {
    const onCreate = open(ALL);
    fireEvent.change(screen.getByRole('textbox', { name: 'Name' }), {
      target: { value: 'Onboarding' },
    });
    const radios = screen.getAllByRole('radio');
    expect(radios.map((r) => r.textContent)).toEqual([
      'Everyone in the Team',
      'Chosen People',
      'The Whole Organisation',
    ]);
    expect(radios[0]!.getAttribute('aria-checked')).toBe('true');
    expect(screen.queryByRole('searchbox', { name: 'Find a person' })).toBeNull();

    fireEvent.click(radios[1]!);
    expect(await screen.findByRole('searchbox', { name: 'Find a person' })).toBeTruthy();
    // Nobody ticked: Next waits.
    expect(next().hasAttribute('disabled')).toBe(true);
    fireEvent.click(screen.getByRole('checkbox', { name: /Bo Chen/ }));
    await waitFor(() => expect(next().hasAttribute('disabled')).toBe(false));
    await finish();
    expect(onCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Onboarding',
        audience: 'people',
        people: ['u_bo'],
        pages: ['p1'],
      }),
    );
  });

  it('sets the steps off with a hairline once Basics scrolls under them', async () => {
    open(ALL);
    const steps = () => document.querySelector('[data-wizard-steps]')!.parentElement!;
    expect(steps().getAttribute('data-steps-edge')).toBeNull();
    expect(steps().className).toContain('border-transparent');
    const form = document.querySelector('form')!;
    form.scrollTop = 40;
    fireEvent.scroll(form);
    await waitFor(() => expect(steps().getAttribute('data-steps-edge')).toBe('stuck'));
    expect(steps().className).toContain('border-slate-200');
    form.scrollTop = 0;
    fireEvent.scroll(form);
    await waitFor(() => expect(steps().getAttribute('data-steps-edge')).toBeNull());
  });

  it('sends no people for the whole team', async () => {
    const onCreate = open(ALL);
    fireEvent.change(screen.getByRole('textbox', { name: 'Name' }), { target: { value: 'All' } });
    await finish();
    const made = onCreate.mock.calls[0]![0];
    expect(made.audience).toBe('everyone');
    expect(made).not.toHaveProperty('people');
  });

  it('starts on Chosen People with me ticked when neither of the others is open', async () => {
    const onCreate = open({ everyone: false, organisation: false, teamAdmin: false });
    const radios = screen.getAllByRole('radio');
    expect(radios[1]!.getAttribute('aria-checked')).toBe('true');
    expect(radios[0]!.getAttribute('aria-disabled')).toBe('true');
    // A greyed choice can't be picked.
    fireEvent.click(radios[0]!);
    expect(radios[1]!.getAttribute('aria-checked')).toBe('true');
    expect(
      (await screen.findByRole('checkbox', { name: /Ada Lovelace/ })).getAttribute('aria-checked'),
    ).toBe('true');
    fireEvent.change(screen.getByRole('textbox', { name: 'Name' }), { target: { value: 'Mine' } });
    await finish();
    expect(onCreate.mock.calls[0]![0]).toMatchObject({ audience: 'people', people: ['me'] });
  });
});
