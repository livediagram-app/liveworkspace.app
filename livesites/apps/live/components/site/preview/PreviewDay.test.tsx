// @vitest-environment jsdom
// The Preview's date (docs/specs/040-publishing/timed-changes.md "What people see").
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { change } from '@/components/timed/timed-testing';
import { dayWords, PreviewDay, type PreviewDayProps } from './PreviewDay';
import { momentAsked, partOfView } from './usePreviewDay';

const DAY = 86_400_000;
const NOW = Date.parse('2026-12-10T12:00:00Z');
const closed = change({
  state: 'coming',
  from: Date.parse('2026-12-17T09:00:00Z'),
  until: Date.parse('2027-01-02T07:00:00Z'),
});
let wide = true;
beforeEach(() => {
  wide = true;
  vi.stubGlobal('matchMedia', (q: string) => ({
    matches: wide,
    media: q,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
function show(over: Partial<PreviewDayProps> = {}) {
  const props = {
    timed: [closed],
    up: [],
    moment: NOW,
    onMoment: vi.fn(),
    of: 'edits' as const,
    onOf: vi.fn(),
    missing: false,
    now: NOW,
    ...over,
  };
  render(<PreviewDay {...props} />);
  return props;
}

describe('the day', () => {
  it('says which, and what is showing', () => {
    expect(dayWords(Date.parse('2026-12-24T12:00:00Z'), [closed], 'en-GB')).toMatch(
      /^Thursday,? 24 December 2026 · Closed for the Holidays is showing$/,
    );
    expect(dayWords(NOW, [], 'en-GB')).toMatch(/No timed changes showing$/);
  });

  it('moves a day at a time, and to the next change with Page Up', () => {
    const p = show();
    const slider = screen.getByRole('slider', { name: 'Day' });
    fireEvent.change(slider, { target: { value: '1' } });
    expect(p.onMoment).toHaveBeenLastCalledWith(NOW + DAY);
    fireEvent.keyDown(slider, { key: 'PageUp' });
    expect(p.onMoment).toHaveBeenLastCalledWith(closed.from! + 60_000);
    expect(Number(slider.getAttribute('max'))).toBeGreaterThanOrEqual(23);
  });

  it('shows the published page or the edits', () => {
    const p = show();
    fireEvent.click(screen.getByRole('button', { name: 'As It’s Live' }));
    expect(p.onOf).toHaveBeenCalledWith('live');
    expect(screen.getByRole('button', { name: 'With My Edits' }).getAttribute('aria-pressed')).toBe(
      'true',
    );
  });

  it('is a button that opens a sheet on a phone', async () => {
    wide = false;
    show();
    expect(screen.queryByRole('slider')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /No timed changes showing/ }));
    expect(await screen.findByRole('slider', { name: 'Day' })).toBeTruthy();
  });

  it('opens on the moment its link asks for', () => {
    expect(momentAsked('?at=1797498060000', NOW)).toBe(1797498060000);
    expect(momentAsked('?at=nonsense', NOW)).toBe(NOW);
    expect(partOfView(closed.parts[1]!)).toEqual({
      kind: 'part',
      target: { sectionId: 's1', nodeId: 't1', field: 'text' },
      now: 'Closed for Christmas',
    });
  });
});
