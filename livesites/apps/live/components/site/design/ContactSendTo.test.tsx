// @vitest-environment jsdom
// A Contact section's Send Answers To, Plan (docs/specs/030-site/section-library.md "A plan made for the answers"):
// with no plans it offers to make one set up for the form, from the dropdown's last option too, chooses it with its
// card type and first column, says it is busy while it runs, and says why when it can't.
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ContactSendTo as SendTo, SiteSection } from '@livesites/design/site';
import { ContactSendTo } from './ContactSendTo';

const api = vi.hoisted(() => ({
  items: vi.fn(),
  cardTargets: vi.fn(),
  contactPlan: vi.fn(),
}));
vi.mock('@/app/site/[id]/EditorContext', () => ({
  useOptionalEditorContext: () => ({ selfParticipant: { id: 'user_1' } }),
}));
const reach = vi.hoisted(() => ({ unreachable: new Set<string>() }));
vi.mock('../../publish/useContactReach', () => ({ useContactReach: () => reach.unreachable }));
const track = vi.hoisted(() => vi.fn());
vi.mock('@/lib/telemetry', () => ({ track }));
vi.mock('@/lib/api/connected', () => {
  class ConnectedError extends Error {}
  return { connectedApi: api, ConnectedError };
});

const FORM = {
  siteName: 'Bakery',
  fields: [
    { label: 'Name', kind: 'text' as const },
    { label: 'Email', kind: 'email' as const },
  ],
};
const MADE = {
  plan: { itemId: 'p_new', name: 'Bakery Enquiries' },
  cardTypeId: 'sc-enquiry',
  status: 'sc-new',
};
const TARGETS = [
  {
    id: 'sc-enquiry',
    label: 'Enquiry',
    columns: [
      { status: 'sc-new', name: 'New' },
      { status: 'sc-replied', name: 'Replied' },
    ],
  },
];

const seen: SendTo[] = [];
function Host({ start }: { start: SendTo }) {
  const [sendTo, setSendTo] = useState<SendTo>(start);
  const section = { id: 's1', kind: 'contact', sendTo } as unknown as SiteSection;
  return (
    <ContactSendTo
      section={section}
      form={FORM}
      onChange={(next) => {
        seen.push(next);
        setSendTo(next);
      }}
    />
  );
}
const PLAN: SendTo = { kind: 'plan', planId: '', cardTypeId: '', status: '' };

beforeEach(() => {
  seen.length = 0;
  reach.unreachable = new Set();
  api.items.mockReset().mockResolvedValue([]);
  api.cardTargets.mockReset().mockResolvedValue(TARGETS);
  api.contactPlan.mockReset().mockResolvedValue(MADE);
  track.mockReset();
});
afterEach(cleanup);

describe('Send Answers To, Plan', () => {
  it("says when the plan's chooser can no longer edit it", async () => {
    api.items.mockResolvedValue([
      { kind: 'form', app: 'liveplanner', itemId: 'p1', name: 'Leads' },
    ]);
    reach.unreachable = new Set(['s1']);
    render(
      <Host start={{ kind: 'plan', planId: 'p1', cardTypeId: 'sc-enquiry', status: 'sc-new' }} />,
    );
    expect(
      (await screen.findAllByRole('alert')).some((a) =>
        /The plan this form sends to can.t be reached/.test(a.textContent ?? ''),
      ),
    ).toBe(true);
  });

  it('offers to make a plan when there are none, in place of a dead end', async () => {
    render(<Host start={PLAN} />);
    expect(await screen.findByText('No plans yet')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByRole('combobox', { name: 'Plan' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Create a Plan for Answers' })).toBeTruthy();
  });

  it("makes one from the site and the form's fields, then sends to it with its type and column", async () => {
    render(<Host start={PLAN} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Create a Plan for Answers' }));
    expect(api.contactPlan).toHaveBeenCalledWith('user_1', FORM);
    await waitFor(() =>
      expect(seen.at(-1)).toEqual({
        kind: 'plan',
        planId: 'p_new',
        planName: 'Bakery Enquiries',
        cardTypeId: 'sc-enquiry',
        status: 'sc-new',
      }),
    );
    const plan = await screen.findByRole<HTMLSelectElement>('combobox', { name: 'Plan' });
    expect(plan.value).toBe('p_new');
    expect((await screen.findByLabelText<HTMLSelectElement>('Status')).value).toBe('sc-new');
    expect(api.cardTargets).toHaveBeenCalledWith('user_1', 'p_new', expect.anything());
    expect(track).toHaveBeenCalledWith('Document', 'Created', 'SiteContactPlan');
  });

  it('says it is busy while the plan is made, and presses only once', async () => {
    let finish: (v: typeof MADE) => void = () => {};
    api.contactPlan.mockReturnValue(new Promise((r) => (finish = r)));
    render(<Host start={PLAN} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Create a Plan for Answers' }));
    const busy = await screen.findByRole('button', { name: 'Creating Plan…' });
    expect(busy.getAttribute('aria-busy')).toBe('true');
    fireEvent.click(busy);
    expect(api.contactPlan).toHaveBeenCalledTimes(1);
    await act(async () => finish(MADE));
  });

  it("says why when it couldn't, and leaves the section as it was", async () => {
    const { ConnectedError } = (await import('@/lib/api/connected')) as unknown as {
      ConnectedError: new (m: string) => Error;
    };
    api.contactPlan.mockRejectedValue(new ConnectedError("Couldn't make the plan. Try again."));
    render(<Host start={PLAN} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Create a Plan for Answers' }));
    expect((await screen.findByRole('alert')).textContent).toBe(
      "Couldn't make the plan. Try again.",
    );
    expect(seen).toEqual([]);
    expect(screen.getByRole('button', { name: 'Create a Plan for Answers' })).toBeTruthy();
  });

  it("offers Create a New Plan… as the plan dropdown's last option when there are plans", async () => {
    api.items.mockResolvedValue([
      {
        kind: 'form',
        app: 'liveplanner',
        itemId: 'p1',
        name: 'Orders',
        detail: 'Plan',
        updatedAt: 1,
      },
    ]);
    render(<Host start={PLAN} />);
    const plan = await screen.findByRole<HTMLSelectElement>('combobox', { name: 'Plan' });
    await waitFor(() => expect(plan.options.length).toBe(3));
    const options = [...plan.options].map((o) => o.textContent);
    expect(options).toEqual(['Choose a Plan…', 'Orders', 'Create a New Plan…']);
    fireEvent.change(plan, { target: { value: plan.options[2]!.value } });
    expect(api.contactPlan).toHaveBeenCalledWith('user_1', FORM);
    await waitFor(() => expect(seen.at(-1)).toMatchObject({ planId: 'p_new' }));
    await waitFor(() =>
      expect([...plan.options].map((o) => o.textContent)).toEqual([
        'Bakery Enquiries',
        'Orders',
        'Create a New Plan…',
      ]),
    );
  });
});
