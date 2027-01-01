// @vitest-environment jsdom
// The upgrade dialog for a space whose payer left (subscription.md "Whose card pays"): its button adds a card, and what
// that costs, and when, is said beside it.
import { useEffect } from 'react';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, expect, it, vi } from 'vitest';
import { formatDay } from '../price';
import { useUpgrade } from '../provider/hooks';
import { preloadUpgradeDialog } from '../provider/SubscriptionProvider';
import { GARDEN, meResponse, serviceFetch, team, withProvider } from '../test/fixture';

beforeAll(async () => {
  await preloadUpgradeDialog();
}, 60_000);
afterEach(cleanup);

const ENDS = Date.UTC(2027, 1, 10);
// The dialog's first draw is slow on a busy CI runner, past the one second a find waits for by itself.
const DRAWN = { timeout: 10_000 };
const TARGET = { owner: GARDEN } as const;
function Open() {
  const { openUpgrade } = useUpgrade();
  useEffect(() => openUpgrade(TARGET), [openUpgrade]);
  return null;
}

async function dialogFor(chargedFrom: number | null, refuse?: { status: number; error: string }) {
  const payer = {
    who: 'other',
    name: 'Ada Byron',
    left: true,
    manage: false,
    addCard: true,
    chargedFrom,
    takenOn: false,
  } as const;
  const me = meResponse({
    teams: [
      team(GARDEN, 'Garden', 'admin', 'pro', { state: 'cancelling', periodEnd: ENDS, payer }),
    ],
  });
  render(withProvider(<Open />, serviceFetch({ me, refuse }).fetcher, vi.fn()));
  const dialog = await screen.findByRole('dialog', { name: 'One Upgrade, Every App' }, DRAWN);
  const add = await within(dialog).findByRole('button', { name: 'Add a Card' }, DRAWN);
  return { dialog, add };
}

it(
  'says that nothing is charged today, and the day of the first payment',
  { timeout: 30_000 },
  async () => {
    const { dialog } = await dialogFor(ENDS);
    expect(dialog.textContent).toContain(
      `nothing is charged today, and the first payment is on ${formatDay(ENDS)}.`,
    );
    expect(dialog.textContent).not.toContain('Everything on Free stays free');
  },
);

it('says it is charged today when no paid month is left', { timeout: 30_000 }, async () => {
  const { dialog } = await dialogFor(null);
  expect(dialog.textContent).toContain('it’s charged today, for a month');
});

it('says plainly that someone else added a card first', { timeout: 30_000 }, async () => {
  const { dialog, add } = await dialogFor(ENDS, { status: 409, error: 'already_subscribed' });
  fireEvent.click(add);
  expect((await within(dialog).findByRole('alert')).textContent).toContain(
    'Someone has added a card for it, and nothing was charged to yours.',
  );
});
