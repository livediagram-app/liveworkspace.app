// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { PagesQuick } from '@/components/page-tree/usePageTreeModel';
import { PagesQuickFilters, quickChips } from './PagesQuickFilters';

// docs/specs/030-knowledgebase/sidebar-views.md "Pages": Due and Waiting, toggles; no All and no Mine (Work Tracker 1692).
const quick = (over: Partial<PagesQuick> = {}): PagesQuick => ({
  filter: 'all',
  counts: { due: 2, waiting: 1 },
  onFilter: vi.fn(),
  ...over,
});
const group = () => screen.getByRole('group', { name: 'Show pages' });
const chip = (name: RegExp) => within(group()).getByRole('button', { name });

afterEach(() => cleanup());

describe('the Pages quick filters', () => {
  it('draws Due and Waiting with their counts, and never All or Mine', () => {
    render(<PagesQuickFilters quick={quick()} inset="px-3" />);
    const names = within(group())
      .getAllByRole('button')
      .map((b) => b.textContent);
    expect(names).toEqual(['Due2', 'Waiting1']);
    expect(screen.queryByRole('button', { name: /^All/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Mine/ })).toBeNull();
    expect(screen.queryByRole('radiogroup')).toBeNull();
  });

  it('hides a filter at 0, and draws nothing with neither', () => {
    render(<PagesQuickFilters quick={quick({ counts: { due: 0, waiting: 3 } })} />);
    expect(within(group()).getAllByRole('button')).toHaveLength(1);
    cleanup();
    const { container } = render(
      <PagesQuickFilters quick={quick({ counts: { due: 0, waiting: 0 } })} />,
    );
    expect(container.innerHTML).toBe('');
    expect(quickChips(quick({ counts: { due: 0, waiting: 0 } }))).toEqual([]);
    expect(quickChips(undefined)).toEqual([]);
    cleanup();
    const none = render(<PagesQuickFilters quick={undefined} />);
    expect(none.container.innerHTML).toBe('');
  });

  it('turns a filter on, moves to the other, and turns the one on off', () => {
    const off = quick();
    render(<PagesQuickFilters quick={off} />);
    expect(chip(/^Due/).getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(chip(/^Due/));
    expect(off.onFilter).toHaveBeenLastCalledWith('due');
    cleanup();
    const on = quick({ filter: 'due' });
    render(<PagesQuickFilters quick={on} />);
    expect(chip(/^Due/).getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(chip(/^Waiting/));
    expect(on.onFilter).toHaveBeenLastCalledWith('waiting');
    fireEvent.click(chip(/^Due/));
    expect(on.onFilter).toHaveBeenLastCalledWith('all');
  });

  it('sits in a row of its own with its inset, or inline in the heading’s row', () => {
    render(<PagesQuickFilters quick={quick()} inset="px-3" />);
    expect(group().className.split(' ')).toEqual(expect.arrayContaining(['px-3', 'pb-1.5']));
    cleanup();
    render(<PagesQuickFilters quick={quick()} inset="px-3" inline touch />);
    expect(group().className).not.toMatch(/px-3|pb-1\.5/);
    expect(chip(/^Due/).className).toMatch(/\bh-9\b/);
  });
});
