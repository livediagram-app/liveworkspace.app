import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { KitGrid, KitMarks } from '../kits';
import { NEW_PROJECT_WORDS, NewProjectItem } from './NewProjectItem';

afterEach(cleanup);

// Work Tracker 1678: New Project is one row like the menu's others: the kit's four logos two by two where the others
// have their tile, its name over its line, a chevron at the end, in the kit's ring and wash.
describe('NewProjectItem', () => {
  it('is one row: the kit’s logos two by two, its name over its whole line, a chevron', () => {
    render(<NewProjectItem />);
    const row = screen.getByRole('menuitem', { name: NEW_PROJECT_WORDS.label });
    expect(row.getAttribute('href')).toMatch(/\/kits$/);
    expect(document.getElementById(row.getAttribute('aria-describedby')!)!.textContent).toBe(
      NEW_PROJECT_WORDS.line,
    );
    expect(row.querySelector('[data-kit-grid]')).toBeTruthy();
    expect(row.querySelector('[data-kit-marks]')).toBeNull();
    // Nothing truncates: the line may wrap to a second line.
    expect(screen.getByText(NEW_PROJECT_WORDS.line).className).not.toContain('truncate');
    expect(screen.getByText(NEW_PROJECT_WORDS.label).className).not.toContain('truncate');
    // The chevron is a glyph in the line's colour, not a filled disc.
    const arrow = row.querySelector('[data-new-project-arrow]')!;
    expect(arrow.className).not.toMatch(/bg-slate-900|rounded-full/);
    expect(arrow.className).toContain('text-slate-600');
    expect(row.getAttribute('style')).toContain('--kit-ring');
  });
});

describe('KitGrid', () => {
  it('draws the kit’s four apps’ logos two by two, 34 px, each white on its app’s colour', () => {
    const { container } = render(<KitGrid />);
    const grid = container.querySelector('[data-kit-grid]')!;
    expect(grid.className).toContain('size-[34px]');
    expect(grid.className).toContain('grid-cols-2');
    const cells = [...grid.children] as HTMLElement[];
    expect(cells.map((c) => c.dataset.kitApp)).toEqual([
      'liveplanner',
      'livediagram',
      'livedocuments',
      'livehuddle',
    ]);
    expect(cells[0]!.style.backgroundColor).not.toBe('');
    expect(cells[0]!.className).toContain('text-white');
    expect(cells[0]!.querySelector('svg')).toBeTruthy();
  });
});

describe('KitMarks', () => {
  it('keeps Home’s overlapping discs', () => {
    const { container } = render(<KitMarks ring="bg-white" />);
    const row = container.querySelector('[data-kit-marks]')!;
    expect(row.className).toContain('-space-x-1.5');
    const discs = [...row.children];
    expect(discs).toHaveLength(4);
    expect(discs[0]!.className).toContain('size-6');
    expect(discs[0]!.querySelector('svg')!.getAttribute('class')).toContain('size-4');
  });
});
