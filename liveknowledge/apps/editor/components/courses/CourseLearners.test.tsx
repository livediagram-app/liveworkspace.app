// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen } from '@testing-library/react';
import type { CourseResponse } from '@liveknowledge/api-schema';
import { chromeValue, renderInEditor } from '@/components/ask/test-chrome';
import { Learners } from './CourseLearners';

// Learners' Who It's For (courses.md "Assigning"; Work Tracker 1872): Chosen People changed after the course is made,
// adding or taking people off, through the same picker as New Course.

const data = (over: Partial<CourseResponse['course']> = {}): CourseResponse => ({
  course: {
    id: 'c1',
    title: 'Onboarding',
    state: 'open',
    audience: 'people',
    people: ['u_bo'],
    passMark: 80,
    steps: 1,
    counts: { assigned: 1, started: 0, passed: 0 },
    mine: { assigned: false, done: 0, total: 1 },
    updatedAt: 1,
    aiMarking: false,
    ...over,
  },
  steps: [],
  questions: [],
  builds: true,
  audiences: { everyone: true, organisation: false, teamAdmin: true },
  candidates: [
    { id: 'u_bo', name: 'Bo Chen' },
    { id: 'u_zoe', name: 'Zoe Park' },
  ],
});

function show(d: CourseResponse) {
  const change = vi.fn();
  renderInEditor(
    <Learners data={d} busy={false} change={change} onRemind={() => {}} />,
    chromeValue('edit'),
  );
  return change;
}

describe('Learners', () => {
  it('adds and takes off chosen people, saved together', async () => {
    const change = show(data());
    const save = screen.getByRole('button', { name: 'Saved' });
    expect(save.hasAttribute('disabled')).toBe(true);
    fireEvent.click(await screen.findByRole('checkbox', { name: /Zoe Park/ }));
    fireEvent.click(screen.getByRole('checkbox', { name: /Bo Chen/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Save Chosen People' }));
    expect(change).toHaveBeenCalledWith({ audience: 'people', people: ['u_zoe'] });
  });

  it('saves the whole team at once, and keeps the organisation greyed for a team admin alone', async () => {
    const change = show(data({ audience: 'everyone', people: undefined }));
    expect(screen.queryByRole('searchbox')).toBeNull();
    const org = screen.getByRole('radio', { name: 'The Whole Organisation' });
    expect(org.getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(org);
    expect(change).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('radio', { name: 'Chosen People' }));
    expect(await screen.findByRole('searchbox', { name: 'Find a person' })).toBeTruthy();
    expect(change).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('radio', { name: 'Everyone in the Team' }));
    expect(change.mock.calls[0]![0]).toEqual({ audience: 'everyone' });
  });

  it('goes back to who it is for now when the choice could not be saved', () => {
    const change = show(data());
    fireEvent.click(screen.getByRole('radio', { name: 'Everyone in the Team' }));
    act(() => (change.mock.calls[0]![2] as () => void)());
    expect(screen.getByRole('radio', { name: 'Chosen People' }).getAttribute('aria-checked')).toBe(
      'true',
    );
  });
});
