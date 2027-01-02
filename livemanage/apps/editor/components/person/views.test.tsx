// @vitest-environment jsdom
import type { Level, PersonFile } from '@livemanage/people';
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FULL, onPhone, onScreen, wide, wrongOn } from '@/test/on-screen';
import { ActionsView } from './ActionsView';
import { FilesView } from './FilesView';
import { JourneysView } from './JourneysView';
import { PerformanceView } from './PerformanceView';
import { TimelineView } from './TimelineView';
import { YearView } from './YearView';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const REVIEW: PersonFile['reviews'][number] = {
  id: 'v1',
  status: 'draft',
  scale: null,
  content: {
    title: 'Half Year',
    start: '2026-04-06',
    end: '2026-10-05',
    rating: null,
    strengths: '',
    improve: '',
    goals: '',
    summary: '',
    pinned: [],
  },
};

describe.each([390, 800, 1300, 2400])('at %ipx', (px) => {
  it('the Timeline holds every record under its month, newest first', () => {
    wide(px);
    onScreen(<TimelineView />, { file: FULL });
    const months = screen
      .getAllByRole('heading', { level: 2 })
      .map((h) => h.textContent)
      .filter((t) => /^(July|August|September)$/.test(t ?? ''));
    expect(months).toEqual(['September', 'August', 'July']);
    for (const said of ['Led the migration', 'Planning', 'Asked a sharp question'])
      expect(screen.getAllByText(said).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Claude/).length).toBeGreaterThan(0);
  });

  it('the Year and the review draw', () => {
    wide(px);
    onScreen(<YearView />, { file: FULL });
    expect(screen.getAllByText('2026').length).toBeGreaterThan(0);
    cleanup();
    onScreen(<PerformanceView />, { file: { ...FULL, reviews: [REVIEW] } });
    expect(screen.getByDisplayValue('Half Year')).toBeTruthy();
  });
});

describe('what each level is offered on the Timeline', () => {
  const WRITES = /Log Catchup|Add Performance|Add Meeting|Performance$|Meeting$/;
  it.each<[Level, boolean, boolean]>([
    ['owner', true, true],
    ['edit', true, true],
    ['participate', false, true],
    ['view', false, false],
  ])('%s: writes %s, comments %s', (level, writes, comments) => {
    wide(1300);
    onScreen(<TimelineView />, { file: FULL, level });
    const names = screen
      .getAllByRole('button')
      .map((b) => b.getAttribute('aria-label') ?? b.textContent ?? '');
    expect(names.includes('Log Catchup')).toBe(writes);
    expect(names.some((n) => /^(Add )?Comment$/.test(n))).toBe(comments);
    if (!writes) expect(names.filter((n) => WRITES.test(n) && /^Add|^Log/.test(n))).toEqual([]);
  });

  it('starts an empty file with one thing to do, and a reader with none', () => {
    onScreen(<TimelineView />);
    expect(screen.getByRole('region', { name: 'Example' })).toBeTruthy();
    cleanup();
    onScreen(<TimelineView />, { level: 'view' });
    expect(screen.queryByRole('button', { name: 'Log Catchup' })).toBeNull();
    expect(screen.queryByRole('region', { name: 'Example' })).toBeNull();
  });
});

describe('a review', () => {
  it('shows an example until there is one, and a reader that there is none', () => {
    onScreen(<PerformanceView />, { file: FULL, level: 'view' });
    expect(screen.getByText('No Reviews Yet')).toBeTruthy();
    cleanup();
    const page = onScreen(<PerformanceView />, { file: FULL });
    expect(screen.getByRole('region', { name: 'Example' })).toBeTruthy();
    press('Start a Review');
    expect(page.opened).toEqual([{ kind: 'review' }]);
  });

  it('can’t be completed without a rating, then keeps the scale it was rated on', async () => {
    wide(1300);
    const page = onScreen(<PerformanceView />, { file: { ...FULL, reviews: [REVIEW] } });
    press('Complete Review');
    const rating = screen.getByRole('group', { name: 'Your rating' });
    expect(wrongOn(rating)).toMatch(/Choose a rating/);
    expect(document.activeElement).toBe(screen.getByRole('button', { name: '1, Well Below' }));
    press('4, Strong');
    expect(wrongOn(rating)).toBeNull();
    fireEvent.change(screen.getByLabelText('Strengths'), { target: { value: 'Calm under load' } });
    press('Complete Review');
    await waitFor(() => expect(page.file().reviews[0]?.status).toBe('completed'));
    expect(page.file().reviews[0]).toMatchObject({
      scale: ['Well Below', 'Below', 'On Track', 'Strong', 'Outstanding'],
      content: { rating: 4, strengths: 'Calm under load' },
    });
    expect(screen.getByRole('button', { name: '4, Strong' }).hasAttribute('disabled')).toBe(true);
    press('Reopen');
    await waitFor(() => expect(page.file().reviews[0]?.status).toBe('in-progress'));
  });

  it('gathers what is dated in its period, and pins what matters', async () => {
    wide(1300);
    const page = onScreen(<PerformanceView />, { file: { ...FULL, reviews: [REVIEW] } });
    const evidence = screen.getByLabelText('Evidence');
    expect(within(evidence).getByText('Led the migration')).toBeTruthy();
    press('Pin Led the migration');
    await waitFor(() => expect(page.file().reviews[0]?.content.pinned).toEqual(['p1']));
  });

  it.each(['participate', 'view'] as const)('%s reads it and changes nothing', (level) => {
    wide(1300);
    onScreen(<PerformanceView />, { file: { ...FULL, reviews: [REVIEW] }, level });
    expect(
      screen.queryByRole('button', { name: /Complete|Delete Review|Start a Review|Customise/ }),
    ).toBeNull();
    for (const pin of screen.getAllByRole('button', { name: /^Pin / }))
      expect(pin.hasAttribute('disabled')).toBe(true);
    expect(screen.getByLabelText<HTMLInputElement>('Review title').readOnly).toBe(true);
  });
});

describe('on a phone', () => {
  const rowOf = (el: HTMLElement) => el.closest('div')!;

  it.each([
    ['a review', [REVIEW]],
    ['a completed one', [{ ...REVIEW, status: 'completed' as const }]],
  ])('Export shares its row with the status of %s, and Delete the title’s', (_, reviews) => {
    onPhone();
    onScreen(<PerformanceView />, { file: { ...FULL, reviews } });
    const row = within(rowOf(screen.getByRole('button', { name: 'Export' })));
    expect(row.getByText('Saved')).toBeTruthy();
    expect(row.getAllByText(/Draft|Completed/).length).toBeGreaterThan(0);
    const title = within(rowOf(screen.getByLabelText('Review title')));
    expect(title.getByRole('button', { name: 'Delete Review' })).toBeTruthy();
  });

  it.each([
    ['Performance', <PerformanceView key="p" />, 'Start a Review', 'Review'],
    ['Journeys', <JourneysView key="j" />, 'Start a Journey', 'Journey'],
    ['Actions', <ActionsView key="a" />, 'Add Action', 'Action'],
    ['Files', <FilesView key="f" />, 'Create New File', 'New File'],
  ])('%s has a short button with its whole name for a screen reader', (_, view, name, word) => {
    onPhone();
    onScreen(view, { file: FULL, offline: true });
    expect(screen.getAllByRole('button', { name })[0]!.textContent).toBe(word);
    cleanup();
    wide(1300);
    onScreen(view, { file: FULL, offline: true });
    expect(screen.getAllByRole('button', { name })[0]!.textContent).toBe(name);
  });
});
