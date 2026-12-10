import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { KitMarks } from '../kits';
import { NEW_PROJECT_WORDS, NewProjectItem } from './NewProjectItem';

afterEach(cleanup);

// Work Tracker 1672: in a 224 px menu the card's logos (Home's 24 px discs) and a dark arrow disc shared one row with
// its words, so "New Project" wrapped and its line was cut to "A file in ev...".
describe('NewProjectItem', () => {
  it('stacks small logos and a quiet arrow over its name and its whole line', () => {
    render(<NewProjectItem />);
    const card = screen.getByRole('menuitem', { name: /^New Project/ });
    expect(card.getAttribute('href')).toMatch(/\/kits$/);
    expect(card.className).toContain('flex-col');
    expect(card.querySelector('[data-kit-marks]')?.getAttribute('data-kit-marks')).toBe('sm');
    // Nothing truncates: the line may wrap to a second line.
    const line = screen.getByText(NEW_PROJECT_WORDS.line);
    expect(line.className).not.toContain('truncate');
    expect(screen.getByText(NEW_PROJECT_WORDS.label).className).not.toContain('truncate');
    // The arrow is a glyph in the line's colour, not a filled disc.
    const arrow = card.querySelector('[data-new-project-arrow]')!;
    expect(arrow.className).not.toMatch(/bg-slate-900|rounded-full/);
    expect(arrow.className).toContain('text-slate-600');
  });
});

describe('KitMarks', () => {
  it('keeps Home’s full size by default', () => {
    const { container } = render(<KitMarks ring="bg-white" />);
    const row = container.querySelector('[data-kit-marks]')!;
    expect(row.getAttribute('data-kit-marks')).toBe('md');
    expect(row.className).toContain('-space-x-1.5');
    const discs = [...row.children];
    expect(discs).toHaveLength(4);
    expect(discs[0]!.className).toContain('size-6');
    expect(discs[0]!.querySelector('svg')!.getAttribute('class')).toContain('size-4');
  });

  it('draws a menu’s small row: 20 px discs overlapping by 5 px', () => {
    const { container } = render(<KitMarks ring="bg-white" size="sm" />);
    const row = container.querySelector('[data-kit-marks]')!;
    expect(row.className).toContain('-space-x-[5px]');
    expect(row.className).toContain('group-hover:-space-x-px');
    const disc = row.children[0]!;
    expect(disc.className).toContain('size-5');
    expect(disc.querySelector('svg')!.getAttribute('class')).toContain('size-3.5');
  });
});
