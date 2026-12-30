// @vitest-environment jsdom
// docs/specs/026-plan/calendar-feed.md "Tiers", "What the dialog shows", "Where it lives": with Pro on and the owner's
// tier without calendar feeds (the api's `included: false`), the dialog shows the Pro panel with the offer for whoever
// is looking (Upgrade to Pro for the owner, Ask an Admin for a team's member), a Make the api refuses says nothing
// failed, and a feed made before reads as paused. The Tools row wears the round Pro mark while the person's own
// subscription read says the owner's tier has none. With the tier including feeds, or Pro off, none of it shows.
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { CalendarFeedResponse } from '@liveplanner/api-schema';
import { ASK_ADMIN_SENTENCE } from '@liveworkspace/subscription-ui';
import { setProForTests } from '@liveworkspace/subscription-ui/testing';
import { ownerOf, proOnForTests, proService, withPro, type Who } from '@/test/pro';
import { CalendarFeedDialog } from './CalendarFeedDialog';
import { CalendarFeedHost } from './CalendarFeedHost';
import { CalendarFeedNeedsProError } from './calendar-feed-pro';
import { useCalendarFeedToolsItem } from './calendar-feed-tools-item';

const client = vi.hoisted(() => ({
  readCalendarFeed: vi.fn(),
  issueCalendarFeed: vi.fn(),
  changeCalendarFeed: vi.fn(),
  turnOffCalendarFeed: vi.fn(),
  readMyWorkCalendarFeed: vi.fn(),
  issueMyWorkCalendarFeed: vi.fn(),
  turnOffMyWorkCalendarFeed: vi.fn(),
}));
vi.mock('./calendar-feed-client', () => client);
vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));

proOnForTests();
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const SCOPE = { ownerId: 'user_1', projectId: 'p1' };
const PLAN = { kind: 'plan', scope: SCOPE } as const;
const MY_WORK = { kind: 'my-work', ownerId: 'user_1' } as const;
const FEED = { typeIds: null, mine: false, includeDone: false, createdAt: Date.UTC(2026, 10, 3) };

// The Pro panel, once the service has said who is looking (a loading row is a status too).
const panel = async () => {
  await screen.findByText(/Subscribe to Calendar comes with Pro/);
  return document.querySelector<HTMLElement>('[data-calendar-feed-pro]')!;
};

async function open(who: Who, over: Partial<CalendarFeedResponse> = {}) {
  client.readCalendarFeed.mockResolvedValue({
    feed: null,
    types: [],
    included: false,
    owner: ownerOf(who),
    ...over,
  });
  render(withPro(<CalendarFeedDialog target={PLAN} onClose={() => {}} />, proService(who).fetcher));
  await screen.findByText('What It Shows');
}

describe('the dialog on a tier without calendar feeds', () => {
  it('offers the owner Pro, and a Make the api refuses fails nothing', async () => {
    await open('owner');
    const shown = await panel();
    expect(shown.textContent).toContain('Subscribe to Calendar comes with Pro.');
    expect(shown.textContent).toContain('Pro keeps this plan’s dates in your calendar.');
    expect(shown.getAttribute('data-calendar-feed-pro')).toBe('off');
    expect(await screen.findByRole('button', { name: 'Upgrade to Pro' })).toBeTruthy();

    client.issueCalendarFeed.mockRejectedValue(
      new CalendarFeedNeedsProError({ owner: ownerOf('owner') }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Make Calendar Link' }));
    await act(async () => {});
    expect(client.issueCalendarFeed).toHaveBeenCalled();
    expect(screen.queryByText('Couldn’t save. Try again.')).toBeNull();
    expect(
      document
        .querySelector('[data-calendar-feed-state]')
        ?.getAttribute('data-calendar-feed-state'),
    ).toBe('off');
    expect(await panel()).toBeTruthy();
  });

  it('points a team’s member at an admin', async () => {
    await open('member');
    const shown = await panel();
    expect(shown.textContent).toContain(ASK_ADMIN_SENTENCE);
    expect(await screen.findByRole('button', { name: 'Ask an Admin' })).toBeTruthy();
  });

  it('reads a feed made before as paused, kept, with Turn Off and Reset Link still there', async () => {
    await open('owner', { feed: FEED });
    expect(await screen.findByText(/Your calendar link is paused\./)).toBeTruthy();
    const shown = await panel();
    expect(shown.getAttribute('data-calendar-feed-pro')).toBe('paused');
    expect(shown.textContent).toContain('calendars using this link show no cards for now');
    expect(screen.getByRole('button', { name: 'Turn Off' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Reset Link' })).toBeTruthy();
  });

  it('shows the panel once a Make is refused though the read said nothing', async () => {
    await open('owner', { included: true });
    expect(document.querySelector('[data-calendar-feed-pro]')).toBeNull();
    client.issueCalendarFeed.mockRejectedValue(new CalendarFeedNeedsProError({}));
    fireEvent.click(screen.getByRole('button', { name: 'Make Calendar Link' }));
    expect(await panel()).toBeTruthy();
  });

  it('says it on My Work in the person’s own words', async () => {
    client.readMyWorkCalendarFeed.mockResolvedValue({
      feed: null,
      included: false,
      owner: ownerOf('owner'),
    });
    render(
      withPro(
        <CalendarFeedDialog target={MY_WORK} onClose={() => {}} />,
        proService('owner').fetcher,
      ),
    );
    expect(await screen.findByText(/Pro keeps your cards in your calendar\./)).toBeTruthy();
  });
});

describe('a tier with calendar feeds, or Pro off', () => {
  it('shows no panel on Pro', async () => {
    await open('owner-pro', { included: true, feed: FEED });
    expect(await screen.findByText(/Your calendar link is on\./)).toBeTruthy();
    expect(document.querySelector('[data-calendar-feed-pro]')).toBeNull();
  });

  it('shows no panel with Pro off in this build, whatever the api says', async () => {
    setProForTests(false);
    client.readCalendarFeed.mockResolvedValue({ feed: FEED, types: [], included: false });
    render(<CalendarFeedDialog target={PLAN} onClose={() => {}} />);
    expect(await screen.findByText(/Your calendar link is on\./)).toBeTruthy();
    expect(document.querySelector('[data-calendar-feed-pro]')).toBeNull();
  });
});

function Row() {
  const item = useCalendarFeedToolsItem();
  if (!item) return null;
  return (
    <button type="button" aria-describedby="line" onClick={() => item.onSelect(null)}>
      {item.label}
      <span id="line">{item.description}</span>
      {item.aside}
    </button>
  );
}

describe('the Tools row', () => {
  it('wears the round Pro mark while the owner is on Free, and says so in its line', async () => {
    render(
      withPro(
        <CalendarFeedHost scope={SCOPE} owner={ownerOf('owner')}>
          <Row />
        </CalendarFeedHost>,
        proService('owner').fetcher,
      ),
    );
    const row = await screen.findByRole('button', { name: /Subscribe to Calendar/ });
    await vi.waitFor(() => {
      if (!row.querySelector('[data-pro-badge="mark"]')) throw new Error('No mark yet');
    });
    expect(row.querySelector('[data-pro-badge="mark"]')?.classList).toContain('rounded-full');
    expect(row.textContent).toContain('Part of Pro.');
  });

  it('wears none on Pro', async () => {
    render(
      withPro(
        <CalendarFeedHost scope={SCOPE} owner={ownerOf('owner-pro')}>
          <Row />
        </CalendarFeedHost>,
        proService('owner-pro').fetcher,
      ),
    );
    const row = await screen.findByRole('button', { name: /Subscribe to Calendar/ });
    await act(async () => {});
    expect(row.querySelector('[data-pro-badge]')).toBeNull();
    expect(row.textContent).not.toContain('Part of Pro.');
  });
});
