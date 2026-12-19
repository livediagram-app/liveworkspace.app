// @vitest-environment jsdom
// Learn's sources and host (liveworkspace/docs/specs/011-workbench/learn.md "Levels and done-state are data"): a host's
// lessons published and taken back, republished only when what they show changes, joined with the offers and this
// browser's progress, one host drawing Learn, a pick closing it and starting the lesson.
import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
  within,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  closeLearn,
  learnIsOpen,
  learnLessons,
  openLearn,
  publishLearnLessons,
  resetLearnForTests,
  toggleLearn,
  useLearnLessons,
  useLearnLessonsPublished,
  useLearnLoading,
  type LearnLesson,
} from './learn-store';
import { LEARN_PROGRESS_KEY, recordLearnProgress } from './learn-progress';
import { publishTourOffer, resetTourOffersForTests } from './tour-offer';
import { LearnHost, offerLesson } from './LearnHost';
import { resetLearnVisitForTests } from './LearnModal';
import { writeLocalStorageValue } from '../../hooks/ui/useLocalStorageValue';

afterEach(() => {
  cleanup();
  act(() => {
    resetLearnForTests();
    resetTourOffersForTests();
  });
  resetLearnVisitForTests();
  writeLocalStorageValue(LEARN_PROGRESS_KEY, '{}');
});

const lesson = (id: string, more: Partial<LearnLesson> = {}): LearnLesson => ({
  id,
  title: id,
  line: `${id} line`,
  start: () => {},
  ...more,
});

describe('learn store', () => {
  it('publishes a host’s lessons keyed by source, and takes them back when null or unmounted', () => {
    const published = renderHook(() => useLearnLessonsPublished());
    const { rerender, unmount } = renderHook(
      ({ on }: { on: boolean }) => useLearnLessons('watch', on ? [lesson('a')] : null),
      { initialProps: { on: true } },
    );
    expect(published.result.current.map((l) => l.key)).toEqual(['watch:a']);
    // The same list, read outside render.
    expect(learnLessons()).toBe(published.result.current);
    rerender({ on: false });
    expect(published.result.current).toEqual([]);
    rerender({ on: true });
    expect(published.result.current).toHaveLength(1);
    unmount();
    expect(published.result.current).toEqual([]);
  });

  it('republishes only when what a lesson shows changes, and reads its latest closures', () => {
    const published = renderHook(() => useLearnLessonsPublished());
    const first = vi.fn();
    const second = vi.fn();
    const untick = vi.fn();
    const { rerender } = renderHook(
      ({ start, done }: { start: () => void; done: boolean }) =>
        useLearnLessons('watch', [
          lesson('a', { start, done, onUntick: untick, measureLength: () => '3 s' }),
        ]),
      { initialProps: { start: first, done: false } },
    );
    const before = published.result.current;
    rerender({ start: second, done: false });
    expect(published.result.current).toBe(before);
    published.result.current[0]!.start();
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledOnce();
    published.result.current[0]!.onUntick!();
    expect(untick).toHaveBeenCalledOnce();
    expect(published.result.current[0]!.measureLength!()).toBe('3 s');
    rerender({ start: second, done: true });
    expect(published.result.current[0]!.done).toBe(true);
  });

  it('is loading while any source says so', () => {
    const loading = renderHook(() => useLearnLoading());
    act(() => publishLearnLessons('a', [], { loading: true }));
    expect(loading.result.current).toBe(true);
    act(() => publishLearnLessons('a', null));
    expect(loading.result.current).toBe(false);
    act(() => publishLearnLessons('a', null));
    expect(loading.result.current).toBe(false);
  });

  it('opens, closes and toggles Learn', () => {
    openLearn();
    expect(learnIsOpen()).toBe(true);
    toggleLearn();
    expect(learnIsOpen()).toBe(false);
    toggleLearn();
    closeLearn();
    expect(learnIsOpen()).toBe(false);
  });
});

describe('LearnHost', () => {
  it('draws nothing until Learn opens, then every lesson and offer, with this browser’s progress', async () => {
    render(
      <LearnHost
        copy={{ subtitle: 'From your first card to dashboards and forms.', note: null }}
      />,
    );
    act(() => {
      publishLearnLessons('plan', [
        lesson('boards', { kind: 'tour', length: '5 missions', done: true }),
      ]);
      publishTourOffer('forms', { id: 'forms', name: 'Forms', rank: 1, start: vi.fn() });
      publishTourOffer('plan', {
        id: 'plan',
        name: 'Boards',
        rank: 1,
        start: vi.fn(),
        ownPanel: true,
      });
      recordLearnProgress('plan:card-types', { value: 0.5, label: 'Mission 2 of 3' });
      publishLearnLessons('plan', [
        lesson('boards', { kind: 'tour', length: '5 missions', done: true }),
        lesson('card-types', { kind: 'tour' }),
      ]);
    });
    expect(screen.queryByRole('dialog')).toBeNull();
    act(() => openLearn());
    const learn = await screen.findByRole('dialog', { name: 'Learn' });
    expect(within(learn).getByText('From your first card to dashboards and forms.')).toBeTruthy();
    const titles = [...learn.querySelectorAll('[data-learn-lesson] h4')].map((h) => h.textContent);
    expect(titles).toEqual(['boards', 'card-types', 'Forms Tour']);
    expect(within(learn).getAllByText('Mission 2 of 3').length).toBeGreaterThan(0);
    expect(within(learn).queryByText('Boards Tour')).toBeNull();
  });

  it('measures each length that has to be worked out, as it opens', async () => {
    render(<LearnHost />);
    act(() => {
      publishLearnLessons('k', [
        lesson('a', { measureLength: () => Promise.resolve('6 steps') }),
        lesson('b', { measureLength: () => undefined }),
      ]);
      openLearn();
    });
    expect(await screen.findAllByText('6 steps')).not.toHaveLength(0);
  });

  it('closes Learn and starts the lesson picked, never one that cannot start', async () => {
    const start = vi.fn();
    const far = vi.fn();
    render(<LearnHost />);
    act(() => {
      publishLearnLessons('w', [
        lesson('a', { start }),
        lesson('far', { start: far, unavailable: 'Plays in a Draw tab' }),
      ]);
      openLearn();
    });
    const panel = await screen.findByRole('tabpanel');
    fireEvent.click(within(panel).getByRole('button', { name: 'far: Plays in a Draw tab' }));
    expect(far).not.toHaveBeenCalled();
    expect(learnIsOpen()).toBe(true);
    fireEvent.click(within(panel).getByRole('button', { name: 'Start: a' }));
    expect(start).toHaveBeenCalledOnce();
    expect(learnIsOpen()).toBe(false);
  });

  it('is drawn by one host however many are mounted', async () => {
    render(
      <>
        <LearnHost />
        <LearnHost />
      </>,
    );
    act(() => {
      publishLearnLessons('w', [lesson('a')]);
      openLearn();
    });
    expect(await screen.findAllByRole('dialog')).toHaveLength(1);
  });

  it('makes a tour offer a lesson in its words, done once taken', () => {
    const start = vi.fn();
    const l = offerLesson({ id: 'pages', name: 'Pages', rank: 1, start, taken: true });
    expect(l).toMatchObject({ key: 'offer:pages', title: 'Pages Tour', done: true, kind: 'tour' });
    expect(l.line).toBe('A short guided tour, step by step.');
    const named = offerLesson({
      id: 'r',
      name: 'R',
      label: 'Ask the Receptionist',
      description: 'Walk in.',
      rank: 1,
      start,
      length: () => '4 steps',
    });
    expect(named).toMatchObject({ title: 'Ask the Receptionist', line: 'Walk in.', done: false });
    expect(named.measureLength!()).toBe('4 steps');
  });
});
