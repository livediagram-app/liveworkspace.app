// @vitest-environment jsdom
// docs/specs/026-plan/plan-tabs.md "Cards": a Key Date's date lands as one step when the field is left or Enter is
// pressed, never once per keystroke.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DashboardContext, type DashboardContextValue } from './dashboard-context';
import { DashboardKeyDateCard } from './DashboardKeyDateCard';

afterEach(cleanup);

function show(date = '2026-10-01') {
  const setSlotContent = vi.fn();
  const value = {
    tabs: [],
    elements: new Map(),
    canEdit: true,
    actions: { setSlotContent },
    openTab: vi.fn(),
    tabStatus: () => 'loaded',
    retryTab: vi.fn(),
  } as unknown as DashboardContextValue;
  render(
    <DashboardContext.Provider value={value}>
      <DashboardKeyDateCard slotId="s" keyDate={{ title: 'Launch', date }} />
    </DashboardContext.Provider>,
  );
  return { setSlotContent, field: screen.getByLabelText('Date') };
}

describe('a Key Date’s date', () => {
  it('saves once, when the field is left, however many changes typing it made', () => {
    const { setSlotContent, field } = show();
    for (const v of ['0002-10-01', '0020-10-01', '0202-10-01', '2027-10-01'])
      fireEvent.change(field, { target: { value: v } });
    expect(setSlotContent).not.toHaveBeenCalled();
    fireEvent.blur(field);
    expect(setSlotContent).toHaveBeenCalledTimes(1);
    expect(setSlotContent).toHaveBeenCalledWith('s', {
      type: 'key-date',
      title: 'Launch',
      date: '2027-10-01',
    });
  });

  it('saves on Enter', () => {
    const { setSlotContent, field } = show();
    fireEvent.change(field, { target: { value: '2026-12-25' } });
    fireEvent.keyDown(field, { key: 'Enter' });
    expect(setSlotContent).toHaveBeenCalledTimes(1);
    expect(setSlotContent.mock.calls[0]![1]).toMatchObject({ date: '2026-12-25' });
  });

  // date-fields.md "Typing and saving": a part-typed date reads as '' too, and is never kept.
  it('keeps the saved date when a part-typed one is left', () => {
    const { setSlotContent, field } = show();
    Object.defineProperty(field, 'validity', { configurable: true, value: { badInput: true } });
    fireEvent.change(field, { target: { value: '' } });
    fireEvent.blur(field);
    expect(setSlotContent).not.toHaveBeenCalled();
    expect((screen.getByLabelText('Date') as HTMLInputElement).value).toBe('2026-10-01');
  });

  it('never saves a year still being typed', () => {
    const { setSlotContent, field } = show();
    fireEvent.change(field, { target: { value: '0002-10-01' } });
    fireEvent.blur(field);
    expect(setSlotContent).not.toHaveBeenCalled();
  });

  it('saves nothing when left unchanged', () => {
    const { setSlotContent, field } = show();
    fireEvent.blur(field);
    expect(setSlotContent).not.toHaveBeenCalled();
  });
});

// docs/specs/004-interface-design/date-fields.md "Clearing a date": iOS Safari's picker never empties a date.
describe('a Key Date’s Clear', () => {
  it('clears the date as one step, and keeps its place, hidden, once there is none', () => {
    const { setSlotContent, field } = show();
    fireEvent.click(screen.getByRole('button', { name: 'Clear Date' }), { detail: 0 });
    expect(setSlotContent).toHaveBeenCalledExactlyOnceWith('s', {
      type: 'key-date',
      title: 'Launch',
      date: '',
    });
    expect(document.activeElement).toBe(field);
    cleanup();
    show('');
    const none = document.querySelector<HTMLButtonElement>('button[aria-label="Clear Date"]')!;
    expect(none.disabled).toBe(true);
    expect(screen.getByText('No date set.')).toBeTruthy();
  });

  it('drops a date typed but not yet saved without writing anything', () => {
    const { setSlotContent, field } = show('');
    fireEvent.change(field, { target: { value: '2026-12-25' } });
    fireEvent.click(screen.getByRole('button', { name: 'Clear Date' }));
    expect(setSlotContent).not.toHaveBeenCalled();
    expect((field as HTMLInputElement).value).toBe('');
  });
});
