// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { UiScaleProvider } from '@liveworkspace/workbench/components/providers/ui-scale';
import { UNSCALED } from '@liveworkspace/workbench/lib/ui-scale';
import { ModelEmptyTray } from './ModelEmptyTray';
import { ModelReviewPill } from './ModelReviewPill';

afterEach(cleanup);

// docs/specs/032-model/model-pages.md "The viewport": Review.
describe('the Reviewing pill', () => {
  it('stops on Stop, or on Esc without it reaching the editor', () => {
    const stop = vi.fn();
    const below = vi.fn();
    window.addEventListener('keydown', below);
    render(<ModelReviewPill onStop={stop} />);
    expect(screen.getByRole('status').textContent).toContain('Reviewing');
    fireEvent.click(screen.getByRole('button', { name: 'Stop' }));
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(stop).toHaveBeenCalledTimes(2);
    expect(below).not.toHaveBeenCalled();
    fireEvent.keyDown(window, { key: 'a' });
    expect(stop).toHaveBeenCalledTimes(2);
    window.removeEventListener('keydown', below);
  });
});

// docs/specs/007-editor/ui-scale.md "Behaviour": a message at the top starts under the toolbar at every size.
describe("a model's pills at each toolbar size", () => {
  it.each([
    ['Reviewing', <ModelReviewPill key="r" onStop={() => {}} />, '.absolute'],
    ['the empty hint', <ModelEmptyTray key="e" shown />, '.fixed'],
  ])('%s stays put at 100%% and clears a larger toolbar', (_name, pill, box) => {
    const at = (toolbar: number) => (
      <UiScaleProvider value={{ ...UNSCALED, toolbar }}>{pill}</UiScaleProvider>
    );
    const { rerender } = render(at(1.15));
    const top = () => screen.getByRole('status').closest<HTMLElement>(box)!.style.top;
    expect(top()).toBe('');
    rerender(at(1.61));
    expect(parseFloat(top())).toBeGreaterThan(12 + 46 * 1.61);
  });
});
