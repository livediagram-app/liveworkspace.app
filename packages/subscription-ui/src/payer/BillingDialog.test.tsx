// @vitest-environment jsdom
// Our own billing page for an admin whose card doesn't pay (subscription.md "What the other admins may do").
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { SpacePayer } from '@liveworkspace/subscription';
import { formatDay } from '../price';
import { SubscriptionContext, type SubscriptionHost } from '../provider/context';
import { BillingDialog, type BilledPaid } from './BillingDialog';

afterEach(cleanup);
const DAY = Date.UTC(2027, 1, 10);
const payer: SpacePayer = {
  who: 'other',
  name: 'Ada Byron',
  left: false,
  manage: false,
  addCard: true,
  cancel: true,
  chargedFrom: DAY,
  takenOn: false,
};
const open = (over: Partial<BilledPaid> = {}, host: Partial<SubscriptionHost> = {}) => {
  const paid: BilledPaid = {
    tier: 'pro',
    state: 'active',
    periodEnd: DAY,
    seats: 3,
    amount: 18,
    currency: 'GBP',
    payer,
    ...over,
  };
  const does = { cancel: vi.fn(async () => {}), checkout: vi.fn(async () => {}), ...host };
  const onClose = vi.fn();
  const onCancelled = vi.fn();
  render(
    <SubscriptionContext value={does as unknown as SubscriptionHost}>
      <BillingDialog
        owner="t:garden"
        name="Garden"
        paid={paid}
        onClose={onClose}
        onCancelled={onCancelled}
      />
    </SubscriptionContext>,
  );
  return {
    does,
    onClose,
    onCancelled,
    dialog: screen.getByRole('dialog', { name: 'Billing for Garden' }),
  };
};
const press = (name: string, within_ = screen.getAllByRole('dialog').at(-1)!) =>
  fireEvent.click(within(within_).getByRole('button', { name }));

it('shows the plan, the people, the cost and the day, whose card it is, and nothing of the card', () => {
  const { dialog } = open();
  for (const text of ['Pro', '3', '£18 a month', formatDay(DAY), 'Ada Byron'])
    expect(dialog.textContent).toContain(text);
  expect(dialog.textContent).toContain('Any admin of the space can see what it costs');
  expect(dialog.textContent).not.toMatch(/invoice|ending in/i);
});

it('asks before it cancels, and cancels once', async () => {
  const { does, onClose, onCancelled } = open();
  press('Cancel Pro');
  expect(does.cancel).not.toHaveBeenCalled();
  press('Keep Pro');
  expect(does.cancel).not.toHaveBeenCalled();
  press('Cancel Pro');
  press('Cancel Pro');
  await waitFor(() => expect(onClose).toHaveBeenCalled());
  expect(does.cancel).toHaveBeenCalledExactlyOnceWith('t:garden');
  expect(onCancelled).toHaveBeenCalled();
});

it('stays open and says why when it is refused', async () => {
  const { onClose } = open({}, { cancel: vi.fn(async () => Promise.reject(new Error('down'))) });
  press('Cancel Pro');
  press('Cancel Pro');
  expect((await screen.findByRole('alert')).textContent).toContain('Couldn’t reach billing');
  expect(onClose).not.toHaveBeenCalled();
});

it('offers only what may be done: no checkout near the renewal, no second cancel', () => {
  open({ payer: { ...payer, addCard: false, chargedFrom: null } });
  expect(screen.queryByRole('button', { name: 'Add a Card' })).toBeNull();
  cleanup();
  const { does } = open({ state: 'cancelling', payer: { ...payer, cancel: false } });
  expect(screen.queryByRole('button', { name: 'Cancel Pro' })).toBeNull();
  press('Add a Card');
  expect(does.checkout).toHaveBeenCalledWith('t:garden');
});
