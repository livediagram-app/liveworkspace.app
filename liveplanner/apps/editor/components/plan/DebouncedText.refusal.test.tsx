// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DebouncedText } from './item-field-editors';

// docs/specs/026-plan/items.md "Limits": a field stops at its limit and never keeps a value that was refused.
afterEach(cleanup);

describe('a debounced text field', () => {
  it('goes back to what is saved when a save is refused', async () => {
    const onSave = vi.fn(async () => false);
    render(<DebouncedText id="t" label="Title" value="Old" disabled={false} onSave={onSave} />);
    const box = screen.getByLabelText<HTMLInputElement>('Title');
    fireEvent.change(box, { target: { value: 'New' } });
    await act(async () => {
      fireEvent.blur(box);
    });
    expect(onSave).toHaveBeenCalledWith('New');
    expect(box.value).toBe('Old');
  });

  it('saves typing still waiting on the debounce when the field goes (Escape closing its card)', () => {
    const onSave = vi.fn(async () => true);
    const { unmount } = render(
      <DebouncedText id="t" label="Title" value="Old" disabled={false} onSave={onSave} />,
    );
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Typed fast' } });
    expect(onSave).not.toHaveBeenCalled();
    unmount();
    expect(onSave).toHaveBeenCalledWith('Typed fast');
  });

  it('keeps a save that lands', async () => {
    render(
      <DebouncedText id="t" label="Title" value="Old" disabled={false} onSave={async () => true} />,
    );
    const box = screen.getByLabelText<HTMLInputElement>('Title');
    fireEvent.change(box, { target: { value: 'New' } });
    await act(async () => {
      fireEvent.blur(box);
    });
    expect(box.value).toBe('New');
  });

  it.each(['beforeunload', 'pagehide', 'visibilitychange'])(
    'saves typing still waiting on the debounce on %s',
    (event) => {
      const onSave = vi.fn(async () => true);
      render(<DebouncedText id="t" label="Title" value="Old" disabled={false} onSave={onSave} />);
      fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Typed fast' } });
      expect(onSave).not.toHaveBeenCalled();
      const hidden = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
      const page = document;
      (event === 'visibilitychange' ? page : window).dispatchEvent(new Event(event));
      hidden.mockRestore();
      expect(onSave).toHaveBeenCalledExactlyOnceWith('Typed fast');
    },
  );

  it('puts a required field left empty back, with the reason, until it is typed in again', async () => {
    const onSave = vi.fn(async () => true);
    const onEnter = vi.fn();
    render(
      <DebouncedText
        id="t"
        label="Title"
        value="Old"
        required="A title is needed."
        disabled={false}
        onSave={onSave}
        onEnter={onEnter}
      />,
    );
    const box = screen.getByLabelText<HTMLInputElement>('Title');
    fireEvent.change(box, { target: { value: '  ' } });
    await act(async () => {
      fireEvent.blur(box);
    });
    expect(box.value).toBe('Old');
    expect(screen.getByRole('status').textContent).toBe('A title is needed.');
    fireEvent.change(box, { target: { value: '' } });
    expect(screen.queryByRole('status')).toBeNull();
    // Enter does the same, and stays in the field.
    await act(async () => {
      fireEvent.keyDown(box, { key: 'Enter' });
    });
    expect(box.value).toBe('Old');
    expect(onEnter).not.toHaveBeenCalled();
    expect(onSave).not.toHaveBeenCalled();
  });

  it('keeps the caret as the count near its limit comes', () => {
    render(
      <DebouncedText
        id="t"
        label="Title"
        value=""
        maxLength={10}
        disabled={false}
        onSave={vi.fn()}
      />,
    );
    const box = screen.getByLabelText<HTMLInputElement>('Title');
    box.focus();
    fireEvent.change(box, { target: { value: 'x'.repeat(9) } });
    expect(screen.getByText('1 character left')).toBeTruthy();
    expect(document.activeElement).toBe(box);
  });

  it('caps typing at its limit and counts down near it', () => {
    render(
      <DebouncedText
        id="t"
        label="Title"
        value={'x'.repeat(9)}
        maxLength={10}
        disabled={false}
        onSave={vi.fn()}
      />,
    );
    expect(screen.getByLabelText<HTMLInputElement>('Title').maxLength).toBe(10);
    expect(screen.getByText('1 character left')).toBeTruthy();
  });

  it('on Enter saves and then runs onEnter, but not when the save is refused', async () => {
    const onEnter = vi.fn();
    const { rerender } = render(
      <DebouncedText
        id="t"
        label="Title"
        value="Old"
        disabled={false}
        onSave={async () => true}
        onEnter={onEnter}
      />,
    );
    const box = screen.getByLabelText<HTMLInputElement>('Title');
    fireEvent.change(box, { target: { value: 'New' } });
    await act(async () => {
      fireEvent.keyDown(box, { key: 'Enter' });
    });
    expect(onEnter).toHaveBeenCalledTimes(1);
    rerender(
      <DebouncedText
        id="t"
        label="Title"
        value="New"
        disabled={false}
        onSave={async () => false}
        onEnter={onEnter}
      />,
    );
    fireEvent.change(box, { target: { value: 'Newer' } });
    await act(async () => {
      fireEvent.keyDown(box, { key: 'Enter' });
    });
    expect(onEnter).toHaveBeenCalledTimes(1);
  });
});
