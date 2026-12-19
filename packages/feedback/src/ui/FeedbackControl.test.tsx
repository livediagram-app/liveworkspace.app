// @vitest-environment jsdom
// The editors' mount of Send Feedback: on a phone the whole wrapper hides (a hidden button inside a wrapper still in the
// bar's row left an empty slot after Settings, Work Tracker 1990), and elsewhere the wrapper adds no box of its own.
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@liveworkspace/workbench/components/providers/deferred-auth', () => ({
  useDeferredAuth: () => ({ isSignedIn: false, user: null, getToken: async () => null }),
}));

const { FeedbackControl } = await import('./FeedbackControl');
const { FEEDBACK_LABEL } = await import('./FeedbackButton');

describe('FeedbackControl', () => {
  it('renders its button, in a wrapper that is no box of its own on desktop', () => {
    const { container } = render(<FeedbackControl app="liveplanner" className="cluster-btn" />);
    const button = screen.getByRole('button', { name: FEEDBACK_LABEL });
    expect(button.className).toContain('cluster-btn');
    const wrapper = container.firstElementChild as HTMLElement;
    expect(wrapper.contains(button)).toBe(true);
    expect(wrapper.classList.contains('contents')).toBe(true);
  });

  it('hides the wrapper on a phone, so nothing is left in the row', () => {
    const { container } = render(<FeedbackControl app="liveplanner" className="cluster-btn" />);
    // The single root is the phone-hidden wrapper; the button carries no hiding class of its own to leave a wrapper behind.
    expect(container.children).toHaveLength(1);
    const wrapper = container.firstElementChild as HTMLElement;
    expect(wrapper.classList.contains('phone:hidden')).toBe(true);
    expect(
      screen.getByRole('button', { name: FEEDBACK_LABEL }).classList.contains('phone:hidden'),
    ).toBe(false);
  });
});
