// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DateClear, DateInput, dateCommit, isWholeDay, openDatePicker } from './DateInput';

afterEach(cleanup);

// The browser's `validity.badInput`: some segments typed, others empty. jsdom never sets it.
function partial(el: HTMLInputElement, on: boolean) {
  Object.defineProperty(el, 'validity', { value: { badInput: on }, configurable: true });
}

const field = () => screen.getByLabelText<HTMLInputElement>('Due');

describe('isWholeDay', () => {
  it('takes a real day with a four-digit year', () => {
    expect(isWholeDay('2026-10-30')).toBe(true);
    expect(isWholeDay('1000-01-01')).toBe(true);
    expect(isWholeDay('2028-02-29')).toBe(true);
  });

  it('refuses a year still being typed, a day that does not exist, and other shapes', () => {
    expect(isWholeDay('0002-10-30')).toBe(false);
    expect(isWholeDay('0202-10-30')).toBe(false);
    expect(isWholeDay('2026-04-31')).toBe(false);
    expect(isWholeDay('2027-02-29')).toBe(false);
    expect(isWholeDay('20261-10-30')).toBe(false);
    expect(isWholeDay('30/10/2026')).toBe(false);
  });
});

describe('dateCommit', () => {
  it('saves a whole day, clears an emptied field, and waits on a part-typed one', () => {
    expect(dateCommit('2026-10-30', false)).toEqual({ kind: 'set', day: '2026-10-30' });
    expect(dateCommit('', false)).toEqual({ kind: 'clear' });
    expect(dateCommit('', true)).toEqual({ kind: 'wait' });
    expect(dateCommit('0020-10-30', false)).toEqual({ kind: 'wait' });
  });
});

describe('DateInput', () => {
  it("mutes an empty date's mask as a placeholder, and keeps the caller's classes", () => {
    const { rerender } = render(
      <DateInput aria-label="Due" className="min-h-[34px]" value={undefined} onCommit={vi.fn()} />,
    );
    expect(field().className).toContain('[&::-webkit-datetime-edit]:text-slate-400');
    expect(field().className).toContain('min-h-[34px]');
    rerender(
      <DateInput aria-label="Due" className="min-h-[34px]" value="2026-10-30" onCommit={vi.fn()} />,
    );
    expect(field().className).not.toContain('datetime-edit');
    expect(field().className).toContain('min-h-[34px]');
  });

  it('saves only the whole year when 30/10/2026 is typed a digit at a time', () => {
    const onCommit = vi.fn();
    render(<DateInput aria-label="Due" value={undefined} onCommit={onCommit} />);
    const el = field();
    partial(el, true);
    // Day and month typed, year still empty: reads as ''.
    fireEvent.change(el, { target: { value: '' } });
    partial(el, false);
    for (const v of ['0002-10-30', '0020-10-30', '0202-10-30']) {
      fireEvent.change(el, { target: { value: v } });
    }
    expect(onCommit).not.toHaveBeenCalled();
    fireEvent.change(el, { target: { value: '2026-10-30' } });
    expect(onCommit).toHaveBeenCalledOnce();
    expect(onCommit).toHaveBeenCalledWith('2026-10-30');
  });

  it('never clears a saved date while a segment is being retyped', () => {
    const onCommit = vi.fn();
    render(<DateInput aria-label="Due" value="2026-10-30" onCommit={onCommit} />);
    const el = field();
    partial(el, true);
    fireEvent.change(el, { target: { value: '' } });
    expect(onCommit).not.toHaveBeenCalled();
  });

  it('clears the date when every segment is emptied', () => {
    const onCommit = vi.fn();
    render(<DateInput aria-label="Due" value="2026-10-30" onCommit={onCommit} />);
    fireEvent.change(field(), { target: { value: '' } });
    expect(onCommit).toHaveBeenCalledWith(undefined);
  });

  it('does not save the date it already holds', () => {
    const onCommit = vi.fn();
    render(<DateInput aria-label="Due" value="2026-10-30" onCommit={onCommit} />);
    fireEvent.change(field(), { target: { value: '2026-10-30' } });
    expect(onCommit).not.toHaveBeenCalled();
  });

  it('puts the saved date back when a short year is left', () => {
    const onBlur = vi.fn();
    render(<DateInput aria-label="Due" value="2026-10-30" onCommit={vi.fn()} onBlur={onBlur} />);
    const el = field();
    fireEvent.change(el, { target: { value: '0020-10-30' } });
    fireEvent.blur(el);
    expect(el.value).toBe('2026-10-30');
    expect(onBlur).toHaveBeenCalledOnce();
  });

  it('drops a part-typed date for a fresh field on blur, and on Escape keeps focus', () => {
    const onKeyDown = vi.fn();
    render(
      <DateInput aria-label="Due" value="2026-10-30" onCommit={vi.fn()} onKeyDown={onKeyDown} />,
    );
    const first = field();
    partial(first, true);
    fireEvent.blur(first);
    const second = field();
    expect(second).not.toBe(first);
    expect(second.value).toBe('2026-10-30');

    second.focus();
    partial(second, true);
    fireEvent.keyDown(second, { key: 'Escape' });
    const third = field();
    expect(third).not.toBe(second);
    expect(document.activeElement).toBe(third);
    expect(onKeyDown).toHaveBeenCalledOnce();
  });

  it('keeps the Escape that undoes typing from a listener on the node React listens on', () => {
    // Under Next, React's root is `project`, where a Dialog listens for Escape too.
    const { container } = render(
      <DateInput aria-label="Due" value="2026-10-30" onCommit={vi.fn()} />,
    );
    const dialogEscape = vi.fn();
    container.addEventListener('keydown', dialogEscape);
    const el = field();
    el.focus();
    partial(el, true);
    fireEvent.keyDown(el, { key: 'Escape' });
    expect(dialogEscape).not.toHaveBeenCalled();
    container.removeEventListener('keydown', dialogEscape);
  });

  it('lets an Escape with nothing typed through to whatever holds the field', () => {
    const outer = vi.fn();
    render(
      <div onKeyDown={outer}>
        <DateInput aria-label="Due" value="2026-10-30" onCommit={vi.fn()} />
      </div>,
    );
    fireEvent.keyDown(field(), { key: 'Escape' });
    expect(outer).toHaveBeenCalledOnce();
  });

  it('shows a change from elsewhere, except while it is being typed in', () => {
    const { rerender } = render(
      <DateInput aria-label="Due" value="2026-10-30" onCommit={vi.fn()} />,
    );
    const el = field();
    rerender(<DateInput aria-label="Due" value="2026-11-02" onCommit={vi.fn()} />);
    expect(el.value).toBe('2026-11-02');
    el.focus();
    fireEvent.change(el, { target: { value: '0002-11-02' } });
    rerender(<DateInput aria-label="Due" value="2026-12-25" onCommit={vi.fn()} />);
    expect(el.value).toBe('0002-11-02');
  });

  it('takes only the classes it is given when unstyled', () => {
    render(
      <DateInput
        aria-label="Due"
        unstyled
        className="dense"
        value={undefined}
        onCommit={vi.fn()}
      />,
    );
    expect(field().className).toBe('dense');
    expect(field().type).toBe('date');
  });

  it('caps the year at four digits', () => {
    render(<DateInput aria-label="Due" value={undefined} onCommit={vi.fn()} />);
    expect(field().min).toBe('1000-01-01');
    expect(field().max).toBe('9999-12-31');
  });
});

// docs/specs/004-interface-design/date-fields.md "Clearing a date" (Work Tracker 2013): iOS Safari's picker never
// empties a date, so the field has its own Clear.
describe('Clear', () => {
  // A field whose saves land, as the card panel's do.
  function Saved({
    start,
    onCommit,
  }: {
    start?: string;
    onCommit?: (d: string | undefined) => void;
  }) {
    const [due, setDue] = useState<string | undefined>(start);
    return (
      <DateInput
        aria-label="Due"
        compact
        value={due}
        onCommit={(d) => {
          onCommit?.(d);
          setDue(d);
        }}
      />
    );
  }
  const clear = () => screen.getByRole('button', { name: 'Clear Due' });
  // Hidden from a screen reader while there is nothing to clear, so found by its tag.
  const hiddenClear = () =>
    document.querySelector<HTMLButtonElement>('button[aria-label="Clear Due"]')!;

  it('clears a set date with a tap, and the box empties', () => {
    const onCommit = vi.fn();
    render(<Saved start="2026-12-24" onCommit={onCommit} />);
    fireEvent.pointerDown(clear(), { pointerType: 'touch' });
    fireEvent.click(clear(), { detail: 1 });
    expect(onCommit).toHaveBeenCalledExactlyOnceWith(undefined);
    expect(field().value).toBe('');
    // A tap leaves focus alone: focusing a date box opens iOS's picker.
    expect(document.activeElement).not.toBe(field()); // A pencil's tap too.
    fireEvent.change(field(), { target: { value: '2026-12-25' } });
    fireEvent.pointerDown(clear(), { pointerType: 'pen' });
    fireEvent.click(clear(), { detail: 1 });
    expect(field().value).toBe('');
    expect(document.activeElement).not.toBe(field());
  });

  it('keeps its place with no date, hidden, so setting or clearing never moves the box', () => {
    render(<Saved />);
    const button = hiddenClear();
    expect(button.className).toContain('invisible');
    expect(button.disabled).toBe(true);
    expect(button.getAttribute('aria-hidden')).toBe('true');
    expect(button.tabIndex).toBe(-1);
    fireEvent.change(field(), { target: { value: '2026-12-24' } });
    expect(clear()).toBe(button);
    expect(button.className).not.toContain('invisible');
    expect(button.disabled).toBe(false);
  });

  it('is a 44px tap area on a touch screen, a gap from the box, and says Clear in words', () => {
    render(<Saved start="2026-12-24" />);
    expect(clear().className).toMatch(/\brelative\b.*\btouch-target\b/);
    expect(clear().textContent).toBe('Clear');
    expect(clear().parentElement!.className).toContain('gap-2');
  });

  it('puts focus back in the box after a keyboard or mouse clear', () => {
    render(<Saved start="2026-12-24" />);
    clear().focus();
    // A keyboard press is a click with no pointer.
    fireEvent.click(clear(), { detail: 0 });
    expect(document.activeElement).toBe(field());
    expect(field().value).toBe('');
  });

  it('shows the cleared box even with focus back in it, and a refused clear keeps the date', () => {
    const onCommit = vi.fn();
    // A required card field refuses: the value never changes.
    render(<DateInput aria-label="Due" value="2026-12-24" onCommit={onCommit} />);
    fireEvent.click(clear(), { detail: 0 });
    expect(onCommit).toHaveBeenCalledWith(undefined);
    expect(field().value).toBe('2026-12-24');
    // Typing goes on as before: a later change from elsewhere waits while the box has focus.
    fireEvent.change(field(), { target: { value: '0002-11-02' } });
    expect(field().value).toBe('0002-11-02');
  });

  it('shows a clear its caller made (clears) even with focus in the box, whenever it lands', () => {
    const { rerender } = render(
      <DateInput aria-label="Due" clearable={false} value="2026-12-24" onCommit={vi.fn()} />,
    );
    const el = field();
    el.focus();
    // The caller's Clear first, its save after.
    rerender(
      <DateInput
        aria-label="Due"
        clearable={false}
        clears={1}
        value="2026-12-24"
        onCommit={vi.fn()}
      />,
    );
    expect(el.value).toBe('2026-12-24');
    rerender(
      <DateInput
        aria-label="Due"
        clearable={false}
        clears={1}
        value={undefined}
        onCommit={vi.fn()}
      />,
    );
    expect(el.value).toBe('');
    // Then a change from elsewhere waits on typing again.
    fireEvent.change(el, { target: { value: '0002-11-02' } });
    rerender(
      <DateInput
        aria-label="Due"
        clearable={false}
        clears={1}
        value="2026-12-25"
        onCommit={vi.fn()}
      />,
    );
    expect(el.value).toBe('0002-11-02');
  });

  it('names its field: its own label, else the aria-label, else "date"', () => {
    const { rerender } = render(
      <DateInput id="d" clearLabel="Clear Start" value="2026-12-24" onCommit={vi.fn()} />,
    );
    expect(screen.getByRole('button', { name: 'Clear Start' })).toBeTruthy();
    rerender(<DateInput id="d" value="2026-12-24" onCommit={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Clear date' })).toBeTruthy();
  });

  it('is not drawn where the date can not be changed, or where the caller clears it itself', () => {
    const { rerender } = render(
      <DateInput aria-label="Due" disabled value="2026-12-24" onCommit={vi.fn()} />,
    );
    expect(screen.queryByRole('button', { hidden: true })).toBeNull();
    rerender(<DateInput aria-label="Due" readOnly value="2026-12-24" onCommit={vi.fn()} />);
    expect(screen.queryByRole('button', { hidden: true })).toBeNull();
    rerender(
      <DateInput aria-label="Due" clearable={false} value="2026-12-24" onCommit={vi.fn()} />,
    );
    expect(screen.queryByRole('button', { hidden: true })).toBeNull();
  });

  it('keeps an unstyled field its Clear', () => {
    render(<DateInput aria-label="Due" unstyled value="2026-12-24" onCommit={vi.fn()} />);
    expect(clear()).toBeTruthy();
  });

  it('says why a date a setting needs can not be emptied, and keeps it', () => {
    const onCommit = vi.fn();
    render(
      <DateInput
        aria-label="Due"
        value="2026-12-24"
        requiredReason="Pick Never instead."
        onCommit={onCommit}
      />,
    );
    const status = screen.getByRole('status');
    expect(status.textContent).toBe('');
    fireEvent.click(clear(), { detail: 1 });
    expect(onCommit).not.toHaveBeenCalled();
    expect(status.textContent).toBe('Pick Never instead.');
    expect(field().getAttribute('aria-describedby')).toBe(status.id);
    expect(field().value).toBe('2026-12-24');
    // Picking a day takes the line away.
    fireEvent.change(field(), { target: { value: '2026-12-25' } });
    expect(status.textContent).toBe('');
  });

  it('says why when such a date is emptied from the keyboard, and leaving puts it back', () => {
    const onCommit = vi.fn();
    render(
      <DateInput
        aria-label="Due"
        clearable={false}
        value="2026-12-24"
        requiredReason="It needs a day."
        onCommit={onCommit}
      />,
    );
    fireEvent.change(field(), { target: { value: '' } });
    expect(onCommit).not.toHaveBeenCalled();
    expect(screen.getByRole('status').textContent).toBe('It needs a day.');
    fireEvent.blur(field());
    expect(field().value).toBe('2026-12-24');
  });
});

describe('DateClear', () => {
  it('draws 14px type beside a full-size field, and clears without a focus target', () => {
    const onClear = vi.fn();
    render(<DateClear label="Clear Close On" shown compact={false} onClear={onClear} />);
    const b = screen.getByRole('button', { name: 'Clear Close On' });
    expect(b.className).toContain('text-sm');
    fireEvent.click(b, { detail: 0 });
    expect(onClear).toHaveBeenCalledOnce();
  });
});

describe('openDatePicker', () => {
  it('opens the system picker where the browser has one', () => {
    const el = document.createElement('input');
    const showPicker = vi.fn();
    Object.defineProperty(el, 'showPicker', { value: showPicker });
    openDatePicker(el);
    expect(showPicker).toHaveBeenCalledOnce();
  });

  it('focuses the field where the picker is missing or refused', () => {
    const missing = document.createElement('input');
    Object.defineProperty(missing, 'showPicker', { value: undefined });
    const refused = document.createElement('input');
    Object.defineProperty(refused, 'showPicker', {
      value: () => {
        throw new DOMException('No gesture', 'NotAllowedError');
      },
    });
    document.body.append(missing, refused);
    openDatePicker(missing);
    expect(document.activeElement).toBe(missing);
    openDatePicker(refused);
    expect(document.activeElement).toBe(refused);
    missing.remove();
    refused.remove();
  });
});
