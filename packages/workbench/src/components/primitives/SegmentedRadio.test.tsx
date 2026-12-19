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
});
