// @vitest-environment jsdom
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SUBSCRIBED_NOTICE_MS, SubscribedNotice } from './SubscribedNotice';

// subscription.md "Back from the checkout": said once, for a few seconds.

afterEach(() => vi.useRealTimers());

describe('SubscribedNotice', () => {
  it('leaves a short while after it appeared, whatever function it is handed on later renders', () => {
    vi.useFakeTimers();
    const first = vi.fn();
    const latest = vi.fn();
    const { rerender } = render(
      <SubscribedNotice tier="pro" spaceName={null} pricingHref="/pricing" onDismiss={first} />,
    );
    expect(screen.getByRole('status').textContent).toContain('You’re on Pro');
    // A new function on every render: the timer keeps the time it started with, and calls the newest.
    for (let at = 1000; at < SUBSCRIBED_NOTICE_MS; at += 1000) {
      act(() => void vi.advanceTimersByTime(1000));
      rerender(
        <SubscribedNotice
          tier="pro"
          spaceName={null}
          pricingHref="/pricing"
          onDismiss={() => latest()}
        />,
      );
    }
    expect(latest).not.toHaveBeenCalled();
    act(() => void vi.advanceTimersByTime(1000));
    expect(latest).toHaveBeenCalledTimes(1);
    expect(first).not.toHaveBeenCalled();
  });

  it('names the space for one that isn’t My Work, and stops its timer when it goes', () => {
    vi.useFakeTimers();
    const dismiss = vi.fn();
    const { unmount } = render(
      <SubscribedNotice
        tier="pro"
        spaceName="Garden Club"
        pricingHref="/pricing"
        onDismiss={dismiss}
      />,
    );
    expect(screen.getByRole('status').textContent).toContain('Garden Club Is on Pro');
    unmount();
    act(() => void vi.advanceTimersByTime(SUBSCRIBED_NOTICE_MS));
    expect(dismiss).not.toHaveBeenCalled();
  });

  it('says what the tier changed, from the contract’s own figures, with the way to every limit', () => {
    render(
      <SubscribedNotice tier="pro" spaceName={null} pricingHref="/pricing" onDismiss={vi.fn()} />,
    );
    const said = screen.getByRole('status').textContent;
    expect(said).toContain('Your space’s new limits are live in every app.');
    expect(said).toContain('2,000 automation runs a month for each member, up from 250.');
    expect(said).toContain('As many people as you like, up from 5.');
    expect(said).toContain(
      '300 AI credits a month and 5 GB of file storage for each member, and every version kept.',
    );
    expect(screen.getByRole('link', { name: 'See Limits' }).getAttribute('href')).toBe('/pricing');
  });

  it('waits while the pointer rests on it or the keyboard is inside it, then runs out what was left', () => {
    vi.useFakeTimers();
    const dismiss = vi.fn();
    render(
      <SubscribedNotice tier="pro" spaceName={null} pricingHref="/pricing" onDismiss={dismiss} />,
    );
    const notice = screen.getByRole('status');
    act(() => void vi.advanceTimersByTime(SUBSCRIBED_NOTICE_MS - 1000));
    fireEvent.pointerEnter(notice);
    act(() => void vi.advanceTimersByTime(SUBSCRIBED_NOTICE_MS * 2));
    expect(dismiss).not.toHaveBeenCalled();
    fireEvent.pointerLeave(notice);
    fireEvent.focus(screen.getByRole('button', { name: 'Dismiss' }));
    act(() => void vi.advanceTimersByTime(SUBSCRIBED_NOTICE_MS));
    expect(dismiss).not.toHaveBeenCalled();
    fireEvent.blur(screen.getByRole('button', { name: 'Dismiss' }));
    act(() => void vi.advanceTimersByTime(999));
    expect(dismiss).not.toHaveBeenCalled();
    act(() => void vi.advanceTimersByTime(1));
    expect(dismiss).toHaveBeenCalledTimes(1);
  });

  it('goes at once when dismissed', () => {
    const dismiss = vi.fn();
    render(
      <SubscribedNotice tier="pro" spaceName={null} pricingHref="/pricing" onDismiss={dismiss} />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    expect(dismiss).toHaveBeenCalledTimes(1);
  });
});
