// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { axeViolations } from '@liveworkspace/vitest-config/axe';
import { DEFAULT_FIND_OPTIONS } from '@liveworkspace/workbench/lib/find/find-text';
import { shape, sticky, tab } from './find-replace-fixture';
import { findReplaceMatches, groupByTab } from './find-replace-search';
import {
  FIND_REPLACE_ROWS_MAX,
  FindReplaceView,
  type FindReplaceViewProps,
} from './FindReplaceView';

// Find & Replace's body (docs/specs/007-editor/find-and-replace.md "The list", "Replace", "States", "Keyboard and
// screen reader"): every state, and every control reached and worked from the keyboard.

const TABS = [
  tab('a', [shape('1', 'Payment API'), { ...sticky('2', 'payments'), locked: true }]),
  tab('b', [shape('3', 'Ask payment team', { locked: true })]),
];
TABS[0]!.name = 'Services';
TABS[1]!.name = 'People';

function props(over: Partial<FindReplaceViewProps> = {}): FindReplaceViewProps {
  const query = over.query ?? 'payment';
  const matches = over.matches ?? findReplaceMatches(TABS, query, DEFAULT_FIND_OPTIONS).matches;
  return {
    query,
    replacement: '',
    matchCase: false,
    wholeWord: false,
    scope: 'all',
    tabScoped: false,
    findOnly: false,
    onQuery: vi.fn(),
    onReplacement: vi.fn(),
    onMatchCase: vi.fn(),
    onWholeWord: vi.fn(),
    onScope: vi.fn(),
    loading: false,
    hasText: true,
    matches,
    groups: over.groups ?? groupByTab(matches, (id) => TABS.find((t) => t.id === id)!.name),
    summary: '3 matches in 2 tabs',
    current: null,
    report: null,
    onGoTo: vi.fn(),
    onNext: vi.fn(),
    onPrevious: vi.fn(),
    onReplace: vi.fn(),
    onReplaceAll: vi.fn(),
    focusAsk: 0,
    ...over,
  };
}

const status = () => screen.getByRole('status').textContent;

afterEach(cleanup);

describe('FindReplaceView: matches', () => {
  it('groups the matches by tab, each row named with its kind, tab and words', async () => {
    render(<FindReplaceView {...props()} />);
    expect(status()).toBe('3 matches in 2 tabs');
    const services = screen.getByRole('group', { name: 'Services, 2 matches' });
    expect(
      within(services)
        .getAllByRole('button')
        .map((b) => b.getAttribute('aria-label')),
    ).toEqual(['Square on Services: Payment API', 'Sticky on Services: payments, locked']);
    const people = screen.getByRole('group', { name: 'People, 1 match' });
    expect(within(people).getByRole('button').getAttribute('aria-label')).toBe(
      'Square on People: Ask payment team, locked',
    );
    expect(within(people).getByText('Locked')).toBeTruthy();
    expect(screen.getByText('Payment', { selector: 'mark' })).toBeTruthy();
    // It sits in Tools' dialog in the app; here alone, so no landmark.
    expect(await axeViolations({ disable: ['region'] })).toEqual([]);
  });

  it('marks the match in hand and counts where it is', () => {
    render(<FindReplaceView {...props({ current: 1 })} />);
    expect(
      screen.getByRole('button', { name: /Sticky on Services/ }).getAttribute('aria-current'),
    ).toBe('true');
    expect(screen.getByText('2 of 3')).toBeTruthy();
  });

  it('goes to a row pressed, and steps with Previous and Next', () => {
    const p = props();
    render(<FindReplaceView {...p} />);
    fireEvent.click(screen.getByRole('button', { name: /Square on People/ }));
    expect(p.onGoTo).toHaveBeenCalledWith(2);
    fireEvent.click(screen.getByRole('button', { name: 'Next match' }));
    fireEvent.click(screen.getByRole('button', { name: 'Previous match' }));
    expect(p.onNext).toHaveBeenCalledTimes(1);
    expect(p.onPrevious).toHaveBeenCalledTimes(1);
  });

  it('draws the first rows of a long list and says so', () => {
    const many = Array.from({ length: 4 }, (_, t) =>
      tab(
        `t${t}`,
        Array.from({ length: 100 }, (_, i) => shape(`${t}-${i}`, 'pay')),
      ),
    );
    const matches = findReplaceMatches(many, 'pay', DEFAULT_FIND_OPTIONS).matches;
    render(
      <FindReplaceView
        {...props({ matches, groups: groupByTab(matches, (id) => id), summary: '400 matches' })}
      />,
    );
    expect(document.querySelectorAll('[data-find-row]')).toHaveLength(FIND_REPLACE_ROWS_MAX);
    expect(
      screen.getByText(/Showing the first 300\. Replace All changes every match\./),
    ).toBeTruthy();
    expect(screen.queryByRole('group', { name: 't3, 100 matches' })).toBeNull();
  });

  it('marks a table from a Sheet as such', () => {
    const t = tab('s', [
      {
        id: 'tb',
        type: 'table',
        x: 0,
        y: 0,
        width: 1,
        height: 1,
        cells: [['pay']],
        chartSheetSource: { planId: 'p', tabId: 'x' },
      } as never,
    ]);
    const matches = findReplaceMatches([t], 'pay', DEFAULT_FIND_OPTIONS).matches;
    render(<FindReplaceView {...props({ matches, groups: groupByTab(matches, () => 'Data') })} />);
    expect(screen.getByText('From a Sheet')).toBeTruthy();
    // Nothing replaceable: Replace All rests.
    expect(screen.getByRole('button', { name: 'Replace All' }).hasAttribute('disabled')).toBe(true);
  });
});

describe('FindReplaceView: find-only (a Participant, a Viewer, the Community)', () => {
  it('offers finding and the list, never the Replace field, Replace or Replace All', async () => {
    const p = props({ findOnly: true });
    render(<FindReplaceView {...p} />);
    expect(document.activeElement).toBe(screen.getByRole('textbox', { name: 'Find' }));
    expect(screen.queryByRole('textbox', { name: 'Replace with' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Replace' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Replace All' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Match case' })).toBeTruthy();
    expect(screen.getByRole('radiogroup', { name: 'Where to look' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Square on People/ }));
    expect(p.onGoTo).toHaveBeenCalledWith(2);
    expect(await axeViolations({ disable: ['region'] })).toEqual([]);
  });

  it('steps with Enter, and Alt+Enter replaces nothing', () => {
    const p = props({ findOnly: true });
    render(<FindReplaceView {...p} />);
    const find = screen.getByRole('textbox', { name: 'Find' });
    fireEvent.keyDown(find, { key: 'Enter', altKey: true });
    expect(p.onReplaceAll).not.toHaveBeenCalled();
    fireEvent.keyDown(find, { key: 'Enter' });
    fireEvent.keyDown(find, { key: 'Enter', shiftKey: true });
    expect(p.onNext).toHaveBeenCalledTimes(1);
    expect(p.onPrevious).toHaveBeenCalledTimes(1);
  });

  it('says only how many rows it draws of a long list', () => {
    const many = Array.from({ length: 4 }, (_, t) =>
      tab(
        `t${t}`,
        Array.from({ length: 100 }, (_, i) => shape(`${t}-${i}`, 'pay')),
      ),
    );
    const matches = findReplaceMatches(many, 'pay', DEFAULT_FIND_OPTIONS).matches;
    render(
      <FindReplaceView
        {...props({
          findOnly: true,
          matches,
          groups: groupByTab(matches, (id) => id),
          summary: '400 matches',
        })}
      />,
    );
    expect(screen.getByText('Showing the first 300.')).toBeTruthy();
  });
});

describe('FindReplaceView: long texts', () => {
  it('cuts the words around a match in a long text, marking each cut', () => {
    const long = tab('l', [
      shape('x', `${'lead in words '.repeat(6)}payment${' and more after'.repeat(6)}`),
    ]);
    const matches = findReplaceMatches([long], 'payment', DEFAULT_FIND_OPTIONS).matches;
    render(<FindReplaceView {...props({ matches, groups: groupByTab(matches, () => 'Long') })} />);
    const row = document.querySelector('[data-find-row]')!;
    expect(row.textContent).toMatch(/^Square….*payment.*…$/);
  });
});

describe('FindReplaceView: fields and options', () => {
  it('puts the caret in Find on opening and when asked again', () => {
    const { rerender } = render(<FindReplaceView {...props()} />);
    const find = screen.getByRole('textbox', { name: 'Find' });
    expect(document.activeElement).toBe(find);
    screen.getByRole('textbox', { name: 'Replace with' }).focus();
    rerender(<FindReplaceView {...props({ focusAsk: 1 })} />);
    expect(document.activeElement).toBe(find);
  });

  it('types into and clears each field', () => {
    const p = props({ replacement: 'bill' });
    render(<FindReplaceView {...p} />);
    fireEvent.change(screen.getByRole('textbox', { name: 'Find' }), { target: { value: 'pa' } });
    expect(p.onQuery).toHaveBeenCalledWith('pa');
    fireEvent.change(screen.getByRole('textbox', { name: 'Replace with' }), {
      target: { value: 'b' },
    });
    expect(p.onReplacement).toHaveBeenCalledWith('b');
    fireEvent.click(screen.getByRole('button', { name: 'Clear Find' }));
    expect(p.onQuery).toHaveBeenLastCalledWith('');
    fireEvent.click(screen.getByRole('button', { name: 'Clear Replace with' }));
    expect(p.onReplacement).toHaveBeenLastCalledWith('');
  });

  it('shows no clear button on an empty field', () => {
    render(<FindReplaceView {...props({ query: '', matches: [] })} />);
    expect(screen.queryByRole('button', { name: 'Clear Find' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Clear Replace with' })).toBeNull();
  });

  it('turns Match case and Whole word on and off, saying which is pressed', () => {
    const p = props({ matchCase: true });
    render(<FindReplaceView {...p} />);
    const mc = screen.getByRole('button', { name: 'Match case' });
    const ww = screen.getByRole('button', { name: 'Whole word' });
    expect(mc.getAttribute('aria-pressed')).toBe('true');
    expect(ww.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(mc);
    fireEvent.click(ww);
    expect(p.onMatchCase).toHaveBeenCalledWith(false);
    expect(p.onWholeWord).toHaveBeenCalledWith(true);
  });

  it('chooses This tab or All tabs, and offers no choice on a one-tab link', () => {
    const p = props();
    const { rerender } = render(<FindReplaceView {...p} />);
    const where = screen.getByRole('radiogroup', { name: 'Where to look' });
    fireEvent.click(within(where).getByRole('radio', { name: 'This tab' }));
    expect(p.onScope).toHaveBeenCalledWith('tab');
    rerender(<FindReplaceView {...props({ tabScoped: true, scope: 'tab' })} />);
    expect(screen.queryByRole('radiogroup', { name: 'Where to look' })).toBeNull();
  });
});

describe('FindReplaceView: keys', () => {
  it('steps with Enter and Shift+Enter in Find, and replaces every match with Alt+Enter', () => {
    const p = props();
    render(<FindReplaceView {...p} />);
    const find = screen.getByRole('textbox', { name: 'Find' });
    fireEvent.keyDown(find, { key: 'Enter' });
    fireEvent.keyDown(find, { key: 'Enter', shiftKey: true });
    fireEvent.keyDown(find, { key: 'Enter', altKey: true });
    fireEvent.keyDown(find, { key: 'a' });
    expect(p.onNext).toHaveBeenCalledTimes(1);
    expect(p.onPrevious).toHaveBeenCalledTimes(1);
    expect(p.onReplaceAll).toHaveBeenCalledTimes(1);
  });

  it('replaces the match in hand with Enter in Replace, and never while composing', () => {
    const p = props();
    render(<FindReplaceView {...p} />);
    const by = screen.getByRole('textbox', { name: 'Replace with' });
    fireEvent.keyDown(by, { key: 'Enter' });
    fireEvent.keyDown(by, { key: 'Enter', isComposing: true });
    expect(p.onReplace).toHaveBeenCalledTimes(1);
  });

  it('walks the rows with Up, Down, Home and End', () => {
    render(<FindReplaceView {...props()} />);
    const rows = [...document.querySelectorAll<HTMLButtonElement>('[data-find-row]')];
    const list = document.querySelector<HTMLElement>('[data-find-list]')!;
    rows[0]!.focus();
    fireEvent.keyDown(list, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(rows[1]);
    fireEvent.keyDown(list, { key: 'End' });
    expect(document.activeElement).toBe(rows[2]);
    fireEvent.keyDown(list, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(rows[2]);
    fireEvent.keyDown(list, { key: 'Home' });
    expect(document.activeElement).toBe(rows[0]);
    fireEvent.keyDown(list, { key: 'ArrowUp' });
    expect(document.activeElement).toBe(rows[0]);
    fireEvent.keyDown(list, { key: 'x' });
    expect(document.activeElement).toBe(rows[0]);
  });

  it('presses Replace and Replace All', () => {
    const p = props();
    render(<FindReplaceView {...p} />);
    fireEvent.click(screen.getByRole('button', { name: 'Replace' }));
    fireEvent.click(screen.getByRole('button', { name: 'Replace All' }));
    expect(p.onReplace).toHaveBeenCalledTimes(1);
    expect(p.onReplaceAll).toHaveBeenCalledTimes(1);
  });
});

describe('FindReplaceView: states', () => {
  it('asks for words with an empty Find, Replace resting', () => {
    render(
      <FindReplaceView {...props({ query: '', matches: [], groups: [], summary: 'No matches' })} />,
    );
    expect(screen.getByText('Type to find text on every tab.')).toBeTruthy();
    expect(status()).toBe('');
    expect(screen.getByRole('button', { name: 'Replace' }).hasAttribute('disabled')).toBe(true);
    expect(screen.getByRole('button', { name: 'Replace All' }).hasAttribute('disabled')).toBe(true);
    expect(screen.queryByRole('button', { name: 'Next match' })).toBeNull();
  });

  it('says there are no matches, with a hint while an option narrows it', () => {
    render(
      <FindReplaceView
        {...props({ query: 'zz', matches: [], groups: [], wholeWord: true, summary: 'No matches' })}
      />,
    );
    expect(screen.getByText('No matches for “zz”.')).toBeTruthy();
    expect(screen.getByText('Try turning off Match case or Whole word.')).toBeTruthy();
  });

  it('says an empty diagram has no text', () => {
    render(<FindReplaceView {...props({ query: 'x', matches: [], groups: [], hasText: false })} />);
    expect(screen.getByText('There is no text in this diagram yet.')).toBeTruthy();
  });

  it('says it is loading tabs, the list waiting', () => {
    render(<FindReplaceView {...props({ query: 'x', matches: [], groups: [], loading: true })} />);
    expect(status()).toBe('Loading tabs…');
    expect(screen.queryByText(/No matches/)).toBeNull();
  });

  it('tells the outcome of a replace in place of the summary', () => {
    render(<FindReplaceView {...props({ report: 'Replaced 14 in 6 tabs' })} />);
    expect(status()).toBe('Replaced 14 in 6 tabs');
  });
});
