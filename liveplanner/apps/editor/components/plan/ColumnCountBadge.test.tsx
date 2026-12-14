// @vitest-environment jsdom

// A column's count (docs/specs/026-plan/plan-board.md "What the board shows", Work Tracker 1644): never a bare ratio.
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { ColumnCountBadge } from './ColumnCountBadge';
import { planPalette } from './plan-palette';
import { LIMIT_HINT } from './widgets/widget-hints';

afterEach(cleanup);

const palette = planPalette('light', {});
const col = (count: number, wipLimit?: number) => ({
  count,
  overLimit: wipLimit !== undefined && count > wipLimit,
  column: wipLimit === undefined ? {} : { wipLimit },
});

describe('ColumnCountBadge', () => {
  it('reads a plain count with no limit', () => {
    render(<ColumnCountBadge col={col(2)} palette={palette} />);
    expect(screen.getByLabelText('2 items').textContent).toBe('2');
  });

  it('reads "3 / 4" against a limit, spoken in words and described by what a work limit is', () => {
    render(<ColumnCountBadge col={col(3, 4)} palette={palette} size="md" />);
    const badge = screen.getByLabelText('3 of 4 max');
    expect(badge.textContent).toBe('3 / 4');
    const describedBy = badge.closest('[aria-describedby]')?.getAttribute('aria-describedby');
    expect(describedBy).toBeTruthy();
    expect(document.getElementById(describedBy!)?.textContent).toBe(LIMIT_HINT);
  });

  it('says so over the limit', () => {
    render(<ColumnCountBadge col={col(5, 4)} palette={palette} />);
    expect(screen.getByLabelText('5 of 4 max, over the limit').textContent).toBe('5 / 4');
  });
});
