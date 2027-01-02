// @vitest-environment jsdom
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SubscribedNotice } from './SubscribedNotice';

// subscription.md "Back from the checkout": an ink card in the shared Dialog, open until somebody closes it.

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const notice = (over: Partial<Parameters<typeof SubscribedNotice>[0]> = {}) => {
  const onClose = vi.fn();
  const view = render(
    <SubscribedNotice
      tier="pro"
      name={null}
      organisation={false}
      pricingHref="/pricing"
      onClose={onClose}
      {...over}
    />,
  );
  return { onClose, ...view };
};

describe('SubscribedNotice', () => {
  it('is a modal centred over the page at the card’s own width, in its ink, and not in the toast stack', () => {
    notice();
    const dialog = screen.getByRole('dialog', { name: 'You’re on Pro' });
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(dialog.className).toContain('sm:w-[28rem]');
    expect(dialog.className).toContain('bg-slate-900');
    expect(dialog.className).not.toContain('bg-white');
    expect(dialog.parentElement!.className).toContain('items-center');
    expect(document.querySelector('[data-toast-notice-alone]')).toBeNull();
  });

  it('is a sheet from the bottom edge on a phone', () => {
    notice();
    const dialog = screen.getByRole('dialog');
    expect(dialog.parentElement!.className).toContain('max-sm:items-end');
    expect(dialog.querySelector('[data-sheet-handle]')).not.toBeNull();
  });

  it('names the space for one that isn’t My Work, and an organisation for its teams', () => {
    const long = 'The Northwind Traders Garden and Allotment Society of Greater Manchester';
    const space = notice({ name: long });
    expect(screen.getByRole('dialog', { name: `${long} Is on Pro` }).textContent).toContain(
      'Your space’s new limits are live in every app.',
    );
    space.unmount();
    notice({ name: 'Northwind', organisation: true });
    expect(screen.getByRole('dialog', { name: 'Northwind Is on Pro' }).textContent).toContain(
      'Your teams’ new limits are live in every app.',
    );
  });

  it('says what the tier changed, from the contract’s own figures', () => {
    notice();
    const said = screen.getByRole('dialog').textContent;
    expect(said).toContain('2,000 automation runs a month for each member, up from 250.');
    expect(said).toContain('As many people as you like, up from 5.');
    expect(said).toContain(
      '300 AI credits a month and 5 GB of file storage for each member, and every version kept.',
    );
  });

  it('stays open until somebody closes it: no timer', () => {
    vi.useFakeTimers();
    const { onClose } = notice();
    act(() => void vi.advanceTimersByTime(60 * 60 * 1000));
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog')).toBeTruthy();
  });

  it('closes with its close button', () => {
    const { onClose } = notice();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes with Escape', () => {
    const { onClose } = notice();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes with a press outside, and not with one inside', () => {
    const { onClose } = notice();
    const dialog = screen.getByRole('dialog');
    fireEvent.pointerDown(dialog);
    fireEvent.click(dialog);
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.pointerDown(dialog.parentElement!);
    fireEvent.click(dialog.parentElement!);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('See Limits goes to every limit, and following it closes', () => {
    const { onClose } = notice();
    const link = screen.getByRole('link', { name: 'See Limits' });
    expect(link.getAttribute('href')).toBe('/pricing');
    link.addEventListener('click', (event) => event.preventDefault());
    fireEvent.click(link);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('takes the focus as it opens and gives it back as it closes', () => {
    const before = document.createElement('button');
    document.body.append(before);
    before.focus();
    const { unmount } = notice();
    const dialog = screen.getByRole('dialog');
    expect(dialog.contains(document.activeElement)).toBe(true);
    unmount();
    expect(document.activeElement).toBe(before);
    before.remove();
  });
});
