// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';

const state = vi.hoisted(() => ({
  tier: 'free' as 'free' | 'pro',
  order: [] as string[],
  checkout: vi.fn(),
}));

vi.mock('@/components/subscription/SiteSubscription', () => ({
  SiteSubscription: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
vi.mock('@liveworkspace/subscription-ui', () => ({
  billingErrorMessage: () => 'Could not start the checkout.',
  pricePeriod: () => '/ month',
  tierPrice: () => '£8',
  usePrices: () => ({}),
  useSubscription: () => ({
    status: 'ready',
    me: { personal: { tier: state.tier, owner: { kind: 'user', id: 'me' } } },
  }),
  useBilling: () => ({
    checkout: (owner: unknown) => {
      state.order.push('checkout');
      state.checkout(owner);
      return new Promise(() => {});
    },
  }),
}));

const { ProStep } = await import('./ProStep');

afterEach(() => {
  cleanup();
  state.tier = 'free';
  state.order = [];
  state.checkout.mockReset();
});

describe('the Pro for Individuals step', () => {
  it('offers Pro with what it adds, and saves the welcome before the checkout opens', async () => {
    const onOffered = vi.fn();
    const beforeCheckout = vi.fn(async () => {
      state.order.push('saved');
    });
    render(<ProStep onOffered={onOffered} beforeCheckout={beforeCheckout} />);
    expect(onOffered).toHaveBeenLastCalledWith(true);
    expect(screen.getByRole('list', { name: 'What Pro adds' }).children).toHaveLength(4);
    expect(screen.getByText('£8')).toBeTruthy();
    // What Get Pro agrees to, under it, before the checkout (Work Tracker 1953).
    expect(document.querySelector('[data-terms-consent]')?.textContent).toBe(
      'By continuing you agree to the Terms of Use and Privacy Policy.',
    );
    expect(screen.getByRole('link', { name: 'Privacy Policy' }).getAttribute('href')).toMatch(
      /\/privacy$/,
    );
    fireEvent.click(screen.getByRole('button', { name: /Get Pro/ }));
    await waitFor(() => expect(state.checkout).toHaveBeenCalledWith({ kind: 'user', id: 'me' }));
    expect(state.order).toEqual(['saved', 'checkout']);
    // Back from the checkout, out of the browser's cache: Get Pro is let go, and a press opens it again.
    const back = new Event('pageshow');
    Object.defineProperty(back, 'persisted', { value: true });
    act(() => void window.dispatchEvent(back));
    fireEvent.click(screen.getByRole('button', { name: /Get Pro/ }));
    await waitFor(() => expect(state.checkout).toHaveBeenCalledTimes(2));
  });

  it('says so for someone already on Pro, with nothing to buy', () => {
    state.tier = 'pro';
    const onOffered = vi.fn();
    render(<ProStep onOffered={onOffered} beforeCheckout={vi.fn()} />);
    expect(onOffered).toHaveBeenLastCalledWith(false);
    expect(screen.getByText('You’re on Pro')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Get Pro/ })).toBeNull();
    expect(document.querySelector('[data-terms-consent]')).toBeNull();
  });
});
