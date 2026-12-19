// @vitest-environment jsdom
// Learn, the curriculum modal (liveworkspace/docs/specs/011-workbench/learn.md): the ring and the levels' counts, each
// lesson's state and button, starting one, All and To Do, the finished note, the keys, empty and loading, and a phone's
// own layout.
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { LearnEntry } from './learn-store';

let phone = false;
vi.mock('../../hooks/ui/useIsMobileViewport', () => ({
  useIsMobileViewport: () => phone,
  useIsLandscapePhone: () => false,
}));

const { LearnModal, resetLearnVisitForTests } = await import('./LearnModal');

const lesson = (id: string, more: Partial<LearnEntry> = {}): LearnEntry => ({
  key: `watch:${id}`,
  source: 'watch',
  id,
  title: id,
  line: `What ${id} teaches.`,
  kind: 'watch',
  length: '20 s',
  start: () => {},
  ...more,
});

const LESSONS = [
  lesson('The Basics', { done: true }),
  lesson('Look and Feel'),
  lesson('Sketch', { unavailable: 'Plays in a Draw tab' }),
  lesson('Tidy', { level: 'intermediate', progress: { value: 0.6, label: '6 s of 10 s watched' } }),
  lesson('Ask the Room', { level: 'intermediate' }),
];

function open(lessons: readonly LearnEntry[] = LESSONS, more: Record<string, unknown> = {}) {
  const onStart = vi.fn();
  const onClose = vi.fn();
  const view = render(
    <LearnModal lessons={lessons} onStart={onStart} onClose={onClose} help={null} {...more} />,
  );
  return { onStart, onClose, ...view };
}

const dialog = () => screen.getByRole('dialog', { name: 'Learn' });
const tab = (name: RegExp) => screen.getByRole('tab', { name });
const panel = () => screen.getByRole('tabpanel');

beforeEach(() => {
  phone = false;
  resetLearnVisitForTests();
});
afterEach(cleanup);

describe('LearnModal on a desktop', () => {
  it('shows the overall ring and each level with its count, and opens on the lesson to resume', () => {
    open();
    const ring = screen.getByRole('progressbar', { name: 'Lessons done' });
    expect(ring.getAttribute('aria-valuenow')).toBe('1');
    expect(ring.getAttribute('aria-valuemax')).toBe('5');
    expect(ring.textContent).toContain('1 of 5');
    expect(tab(/Beginner/).textContent).toContain('1 of 3 done');
    expect(tab(/Advanced/).textContent).toContain('No lessons yet');
    expect(tab(/Advanced/).getAttribute('aria-disabled')).toBe('true');
    // Tidy is in progress: Intermediate opens, Tidy's button is the one filled and focused.
    expect(tab(/Intermediate/).getAttribute('aria-selected')).toBe('true');
    const resume = within(panel()).getByRole('button', { name: 'Resume: Tidy' });
    expect(resume.hasAttribute('data-learn-up-next')).toBe(true);
    expect(document.activeElement).toBe(resume);
    expect(within(panel()).getByText('6 s of 10 s watched')).toBeTruthy();
    expect(screen.getByText('Pick Up Where You Left Off')).toBeTruthy();
  });

  it('draws each state with its own words and button', () => {
    open();
    fireEvent.click(tab(/Beginner/));
    const cards = within(panel()).getAllByRole('listitem');
    expect(cards.map((c) => c.getAttribute('data-learn-state'))).toEqual([
      'done',
      'not-started',
      'not-started',
    ]);
    expect(within(cards[0]!).getByText('Done')).toBeTruthy();
    expect(within(cards[0]!).getByRole('button', { name: 'Watch Again: The Basics' })).toBeTruthy();
    expect(within(cards[1]!).getByText('Watch · 20 s')).toBeTruthy();
    expect(within(cards[2]!).getByText('Plays in a Draw tab')).toBeTruthy();
    expect(
      within(cards[2]!)
        .getByRole('button', { name: 'Sketch: Plays in a Draw tab' })
        .getAttribute('aria-disabled'),
    ).toBe('true');
  });

  it('starts a lesson from its button or the rail, and never one that cannot start here', () => {
    const { onStart } = open();
    fireEvent.click(within(panel()).getByRole('button', { name: 'Resume: Tidy' }));
    expect(onStart).toHaveBeenLastCalledWith('watch:Tidy');
    fireEvent.click(tab(/Beginner/));
    fireEvent.click(screen.getByRole('button', { name: 'Sketch: Plays in a Draw tab' }));
    expect(onStart).toHaveBeenCalledTimes(1);
    fireEvent.click(within(panel()).getByRole('button', { name: 'Watch: Look and Feel' }));
    expect(onStart).toHaveBeenLastCalledWith('watch:Look and Feel');
  });

  it('starts the up-next lesson from the rail foot', () => {
    const { onStart } = open([lesson('Look and Feel'), lesson('Find Anything')]);
    expect(screen.getByText('Start Here')).toBeTruthy();
    const foot = document.querySelector('[data-learn-up-next-block]') as HTMLElement;
    fireEvent.click(within(foot).getByRole('button', { name: 'Watch: Look and Feel' }));
    expect(onStart).toHaveBeenCalledWith('watch:Look and Feel');
  });

  it('says Up Next once something is done, and Again for a tour done', () => {
    open([
      lesson('a', { done: true, kind: 'tour' }),
      lesson('b', { kind: 'tour', length: undefined }),
    ]);
    expect(screen.getByText('Up Next')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Again: a' })).toBeTruthy();
    expect(within(panel()).getByText('Tour')).toBeTruthy();
  });

  it('shows To Do alone, and the level done when nothing is left in it', () => {
    open();
    fireEvent.click(tab(/Beginner/));
    fireEvent.click(screen.getByRole('button', { name: 'To Do' }));
    expect(within(panel()).queryByText('The Basics')).toBeNull();
    expect(within(panel()).getAllByRole('listitem')).toHaveLength(2);
  });

  it('says a level is done, with Stay Here and the next level', () => {
    open(
      [
        lesson('a', { done: true }),
        lesson('Card Types', { level: 'intermediate' }),
        lesson('c', { level: 'intermediate' }),
      ],
      {},
    );
    fireEvent.click(tab(/Beginner/));
    const note = screen.getByRole('status');
    expect(note.textContent).toContain('Beginner done. Nice work.');
    expect(note.textContent).toContain('Intermediate is next: Card Types and 1 more.');
    fireEvent.click(within(note).getByRole('button', { name: 'Stay Here' }));
    expect(screen.queryByRole('status')).toBeNull();
    fireEvent.click(tab(/Intermediate/));
    fireEvent.click(tab(/Beginner/));
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('moves to the next level from the finished note', () => {
    open([lesson('a', { done: true }), lesson('b', { level: 'advanced' })]);
    fireEvent.click(tab(/Beginner/));
    fireEvent.click(screen.getByRole('button', { name: 'Start Advanced' }));
    expect(tab(/Advanced/).getAttribute('aria-selected')).toBe('true');
  });

  it('opens on a level just finished, with its note', () => {
    const first = open([lesson('a'), lesson('b', { level: 'intermediate' })]);
    first.onStart.mockClear();
    fireEvent.click(within(panel()).getByRole('button', { name: 'Watch: a' }));
    first.unmount();
    open([lesson('a', { done: true }), lesson('b', { level: 'intermediate' })]);
    expect(tab(/Beginner/).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('status').textContent).toContain('Beginner done.');
  });

  it('opens on To Do with nothing left once everything is done, and shows them all again', () => {
    open([lesson('a', { done: true }), lesson('b', { level: 'advanced', done: true })]);
    expect(tab(/Advanced/).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByText('Nothing Left to Learn Here')).toBeTruthy();
    expect(screen.getByText(/All 2 lessons here are done/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Show All Lessons' }));
    expect(within(panel()).getAllByRole('listitem')).toHaveLength(1);
  });

  it('says a level is done under To Do while another still has lessons', () => {
    open([lesson('a', { done: true }), lesson('b', { level: 'intermediate' })]);
    fireEvent.click(tab(/Beginner/));
    fireEvent.click(screen.getByRole('button', { name: 'To Do' }));
    expect(screen.getByText('Every Beginner Lesson Is Done')).toBeTruthy();
  });

  it('chooses a level with 1, 2 and 3, and the rail with its arrows', () => {
    open();
    act(() => {
      fireEvent.keyDown(dialog().querySelector('[data-learn]')!, { key: '1' });
    });
    expect(tab(/Beginner/).getAttribute('aria-selected')).toBe('true');
    fireEvent.keyDown(dialog().querySelector('[data-learn]')!, { key: '3' });
    expect(tab(/Beginner/).getAttribute('aria-selected')).toBe('true');
    fireEvent.keyDown(dialog().querySelector('[data-learn]')!, { key: '2', ctrlKey: true });
    expect(tab(/Beginner/).getAttribute('aria-selected')).toBe('true');
    fireEvent.keyDown(tab(/Beginner/), { key: 'ArrowDown' });
    expect(tab(/Intermediate/).getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(tab(/Intermediate/));
    fireEvent.keyDown(tab(/Intermediate/), { key: 'ArrowDown' });
    expect(tab(/Intermediate/).getAttribute('aria-selected')).toBe('true');
    fireEvent.keyDown(tab(/Intermediate/), { key: 'ArrowUp' });
    expect(tab(/Beginner/).getAttribute('aria-selected')).toBe('true');
    fireEvent.keyDown(tab(/Beginner/), { key: 'Tab' });
    fireEvent.click(tab(/Advanced/));
    expect(tab(/Beginner/).getAttribute('aria-selected')).toBe('true');
  });

  it('moves between lessons with the arrows', () => {
    open();
    fireEvent.click(tab(/Beginner/));
    const actions = [...panel().querySelectorAll<HTMLElement>('[data-learn-action]')];
    actions[0]!.focus();
    fireEvent.keyDown(actions[0]!, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(actions[1]);
    fireEvent.keyDown(actions[1]!, { key: 'End' });
    expect(document.activeElement).toBe(actions[2]);
    fireEvent.keyDown(actions[2]!, { key: 'x' });
    expect(document.activeElement).toBe(actions[2]);
  });

  it('ticks a lesson the file already shows, with Untick', () => {
    const onUntick = vi.fn();
    open([lesson('The Basics', { doneInFile: true, onUntick }), lesson('b')]);
    expect(screen.getByText('Already done in this file')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Untick' }));
    expect(onUntick).toHaveBeenCalledOnce();
  });

  it('measures a length it was handed, with the app’s own words and level lines', () => {
    open([lesson('a', { length: undefined, kind: 'tour' })], {
      lengths: { 'watch:a': '6 steps' },
      subtitle: 'From your first shape to running a workshop.',
      note: 'Kept here.',
      levelLines: { beginner: 'Shapes and looks.' },
    });
    expect(within(panel()).getByText('Tour · 6 steps')).toBeTruthy();
    expect(screen.getByText('From your first shape to running a workshop.')).toBeTruthy();
    expect(screen.getByText('Kept here.')).toBeTruthy();
    expect(screen.getByText(/Shapes and looks\./)).toBeTruthy();
  });

  it('holds the layout while loading, and says so', () => {
    open([], { loading: true });
    expect(screen.getByLabelText('Loading your progress').getAttribute('aria-busy')).toBe('true');
    expect(screen.getByText('Loading your progress…')).toBeTruthy();
    expect(screen.queryByRole('progressbar')).toBeNull();
  });

  it('says when there are no lessons here', () => {
    open([]);
    expect(screen.getByText('No Lessons Here Yet')).toBeTruthy();
  });

  it('closes on Escape', () => {
    const { onClose } = open();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalled();
  });
});

describe('LearnModal on a phone', () => {
  it('has a level switch, lesson rows and Up Next pinned at its foot, and no keys', () => {
    phone = true;
    const { onStart } = open();
    expect(dialog().querySelector('[data-learn-layout="phone"]')).not.toBeNull();
    expect(tab(/Intermediate/).getAttribute('aria-label')).toBe('Intermediate, 0 of 2 done');
    expect(screen.queryByText('Esc')).toBeNull();
    const bar = document.querySelector('[data-learn-up-next-block]') as HTMLElement;
    expect(bar.textContent).toContain('Up Next');
    expect(bar.textContent).toContain('6 s of 10 s watched');
    fireEvent.click(within(bar).getByRole('button', { name: 'Resume: Tidy' }));
    expect(onStart).toHaveBeenCalledWith('watch:Tidy');
    fireEvent.keyDown(tab(/Intermediate/), { key: 'ArrowLeft' });
    expect(tab(/Beginner/).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByText('Done')).toBeTruthy();
    // A row says its length once, in its meta line, never beside the title too.
    const rows = [...document.querySelectorAll<HTMLElement>('[data-learn-lesson]')];
    const meta = rows.flatMap((r) => within(r).queryAllByText(/·/));
    expect(meta.length).toBeGreaterThan(0);
    for (const r of rows)
      expect(r.textContent.match(/\d+ s(?! of)/g)?.length ?? 0).toBeLessThanOrEqual(1);
  });

  it('shows a lesson done in this file in its row, and a skeleton while loading', () => {
    phone = true;
    open([lesson('a', { doneInFile: true, onUntick: () => {} }), lesson('b')]);
    expect(screen.getByText('Done in this file')).toBeTruthy();
    cleanup();
    open([], { loading: true });
    expect(screen.getByLabelText('Loading your progress')).toBeTruthy();
  });
});
