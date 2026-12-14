// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { AgentSampleCard } from './HealthAndContext';

// Work Tracker 1696: What an Agent Sees follows the theme, light in light and dark in dark, through `dark:` classes on
// the app's `.dark` switch, so a change of theme (or of the system's) repaints it at once with no reload.
const classesOf = (el: Element) => String(el.getAttribute('class')).split(/\s+/);
// A colour class with no variant: what the box paints in the light theme.
const lightPaint = (classes: string[]) =>
  classes.filter((c) => /^(bg|text|border|ring)-(slate|white|black|brand)/.test(c));

describe('What an Agent Sees', () => {
  it('paints light surfaces and ink in the light theme, never a dark one', () => {
    render(<AgentSampleCard sample={'search_knowledge("Refunds")\n  Refund Policy · verified'} />);
    const box = screen.getByRole('region', { name: 'What an Agent Sees' });
    const sample = screen.getByLabelText('A sample search result');
    for (const el of [box, sample, screen.getByRole('heading', { name: 'What an Agent Sees' })]) {
      for (const c of lightPaint(classesOf(el))) {
        // A light-theme background is white or the 50 step; its ink is the 600 to 900 steps.
        if (c.startsWith('bg-')) expect(c).toMatch(/^bg-(white|slate-50)$/);
        if (c.startsWith('text-')) expect(c).toMatch(/^text-slate-(600|700|800|900)$/);
      }
    }
    expect(classesOf(box)).toEqual(expect.arrayContaining(['bg-white', 'text-slate-900']));
    expect(classesOf(sample)).toEqual(expect.arrayContaining(['bg-slate-50', 'text-slate-800']));
  });

  it('keeps its dark look in the dark theme, behind `dark:`', () => {
    render(<AgentSampleCard sample="search_knowledge" />);
    const box = screen.getByRole('region', { name: 'What an Agent Sees' });
    const sample = screen.getByLabelText('A sample search result');
    expect(classesOf(box)).toEqual(
      expect.arrayContaining(['dark:bg-slate-900', 'dark:text-slate-100', 'dark:border-slate-800']),
    );
    expect(classesOf(sample)).toEqual(
      expect.arrayContaining(['dark:bg-slate-950', 'dark:text-brand-200']),
    );
    // The monospace sample stays a focusable, scrollable well with a visible focus ring in both themes.
    expect(sample.tabIndex).toBe(0);
    expect(classesOf(sample)).toEqual(
      expect.arrayContaining([
        'font-mono',
        'focus-visible:outline-brand-600',
        'dark:focus-visible:outline-brand-400',
      ]),
    );
  });
});
