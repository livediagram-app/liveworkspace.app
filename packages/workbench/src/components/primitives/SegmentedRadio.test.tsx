// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SegmentedRadio } from './SegmentedRadio';

const OPTIONS = [
  { id: 'a', label: 'Alpha' },
  { id: 'b', label: 'Beta' },
  { id: 'c', label: 'Gamma' },
] as const;

const checked = () =>
  screen.getAllByRole('radio').find((r) => r.getAttribute('aria-checked') === 'true')?.textContent;

function Harness({ onChange }: { onChange?: (id: string) => void }) {
  const [value, setValue] = useState<string>('a');
  return (
    <SegmentedRadio
      label="Letter"
      options={OPTIONS}
      value={value}
      onChange={(id) => {
        setValue(id);
        onChange?.(id);
      }}
    />
  );
}

describe('SegmentedRadio', () => {
  afterEach(cleanup);

  it('chooses on a press', () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole('radio', { name: 'Beta' }));
    expect(checked()).toBe('Beta');
  });

  it('moves the choice and focus with the arrow keys, wrapping, and Home and End', () => {
    render(<Harness />);
    const group = screen.getByRole('radiogroup', { name: 'Letter' });
    fireEvent.keyDown(group, { key: 'ArrowRight' });
    expect(checked()).toBe('Beta');
    expect(document.activeElement).toBe(screen.getByRole('radio', { name: 'Beta' }));
    fireEvent.keyDown(group, { key: 'ArrowDown' });
    fireEvent.keyDown(group, { key: 'ArrowRight' });
    expect(checked()).toBe('Alpha');
    fireEvent.keyDown(group, { key: 'ArrowLeft' });
    expect(checked()).toBe('Gamma');
    fireEvent.keyDown(group, { key: 'Home' });
    expect(checked()).toBe('Alpha');
    fireEvent.keyDown(group, { key: 'End' });
    expect(checked()).toBe('Gamma');
    fireEvent.keyDown(group, { key: 'ArrowUp' });
    expect(checked()).toBe('Beta');
  });

  it('is one Tab stop: the chosen segment, or the first when none is', () => {
    const stops = () =>
      screen.getAllByRole('radio').flatMap((r) => (r.tabIndex === 0 ? [r.textContent] : []));
    render(<Harness />);
    fireEvent.click(screen.getByRole('radio', { name: 'Beta' }));
    expect(stops()).toEqual(['Beta']);
    cleanup();
    render(<SegmentedRadio label="Letter" options={OPTIONS} value="z" onChange={() => {}} />);
    expect(stops()).toEqual(['Alpha']);
  });

  it('leaves other keys alone and does not re-choose the chosen one', () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    const group = screen.getByRole('radiogroup', { name: 'Letter' });
    fireEvent.keyDown(group, { key: 'a' });
    fireEvent.keyDown(group, { key: 'Home' });
    expect(onChange).not.toHaveBeenCalled();
  });

  it('starts from the first when nothing is chosen', () => {
    const onChange = vi.fn();
    render(<SegmentedRadio label="Letter" options={OPTIONS} value="z" onChange={onChange} />);
    fireEvent.keyDown(screen.getByRole('radiogroup'), { key: 'ArrowRight' });
    expect(onChange).toHaveBeenCalledWith('a');
  });

  it('never chooses a locked option: the arrows pass over it and a press calls onLocked', () => {
    const onChange = vi.fn();
    const onLocked = vi.fn();
    const locked = [
      { id: 'a', label: 'Alpha' },
      { id: 'b', label: 'Beta', locked: true, aside: <span data-mark="">Pro</span> },
      { id: 'c', label: 'Gamma', locked: true },
    ] as const;
    render(
      <SegmentedRadio
        label="Letter"
        options={locked}
        value="a"
        onChange={onChange}
        onLocked={onLocked}
      />,
    );
    const group = screen.getByRole('radiogroup', { name: 'Letter' });
    for (const key of ['ArrowRight', 'ArrowLeft', 'End', 'Home']) fireEvent.keyDown(group, { key });
    expect(onChange).not.toHaveBeenCalled();
    const beta = screen.getByRole('radio', { name: 'BetaPro' });
    expect(beta.getAttribute('data-locked')).toBe('true');
    expect(beta.getAttribute('aria-checked')).toBe('false');
    fireEvent.click(beta);
    expect(onLocked).toHaveBeenCalledWith('b');
    expect(onChange).not.toHaveBeenCalled();
  });

  it('moves among the open options only, and does nothing when every option is locked', () => {
    const onChange = vi.fn();
    const { rerender } = render(
      <SegmentedRadio
        label="Letter"
        options={[
          { id: 'a', label: 'Alpha' },
          { id: 'b', label: 'Beta', locked: true },
          { id: 'c', label: 'Gamma' },
        ]}
        value="a"
        onChange={onChange}
      />,
    );
    fireEvent.keyDown(screen.getByRole('radiogroup'), { key: 'ArrowRight' });
    expect(onChange).toHaveBeenLastCalledWith('c');
    // A press on a locked option with no onLocked does nothing.
    fireEvent.click(screen.getByRole('radio', { name: 'Beta' }));
    expect(onChange).toHaveBeenCalledTimes(1);
    rerender(
      <SegmentedRadio
        label="Letter"
        options={[{ id: 'b', label: 'Beta', locked: true }]}
        value="a"
        onChange={onChange}
      />,
    );
    fireEvent.keyDown(screen.getByRole('radiogroup'), { key: 'ArrowRight' });
    expect(onChange).toHaveBeenCalledTimes(1);
  });
});
