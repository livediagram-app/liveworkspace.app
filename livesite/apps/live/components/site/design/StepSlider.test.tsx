// @vitest-environment jsdom
// A size from named steps is a slider (site-editor.md "Right panel"): it snaps to the steps, stores the step's own
// value, and reads out the step's name and size.
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { StepSlider, stepReadout } from './StepSlider';

const steps = [
  { value: 'none', label: 'None', detail: '0px' },
  { value: 'tight', label: 'Tight', detail: '20px' },
  { value: 'normal', label: 'Normal', detail: '96px' },
] as const;

describe('a step slider', () => {
  it("snaps to the steps, stores the step's value, and its Field reads out its name and size", () => {
    const onChange = vi.fn();
    render(<StepSlider label="Spacing" value="normal" steps={steps} onChange={onChange} />);
    const slider = screen.getByRole('slider', { name: 'Spacing' });
    expect(slider.getAttribute('aria-valuetext')).toBe('Normal, 96px');
    expect((slider as HTMLInputElement).max).toBe('2');
    fireEvent.change(slider, { target: { value: '1' } });
    expect(onChange).toHaveBeenCalledWith('tight');
    // Its Field reads the step out in the label row.
    expect(stepReadout(steps, 'normal')).toEqual({ name: 'Normal', detail: '96px' });
  });

  it('shows the first step for a value it does not know', () => {
    render(<StepSlider label="Gap" value={'odd' as 'none'} steps={steps} onChange={vi.fn()} />);
    expect(screen.getByRole('slider', { name: 'Gap' }).getAttribute('aria-valuetext')).toBe(
      'None, 0px',
    );
  });
});
