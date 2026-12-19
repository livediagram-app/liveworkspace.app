// @vitest-environment jsdom
// Whose library a usage list counts (subscription.md "Settings, Subscription", "A team's page in the Explorer").
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { SubscriptionProvider } from '../provider';
import { GARDEN, ME, serviceFetch, summary, tokenOf } from '../testing';
import { UsageList, usageScopeLine } from './UsageList';

afterEach(cleanup);

describe('usageScopeLine', () => {
  it('names the personal library, a Free team’s shared library and a subscribed team’s pooled seats', () => {
    expect(usageScopeLine(null)).toBe('Items in your personal library count toward these limits.');
    expect(usageScopeLine({ tier: 'free', seats: 3 })).toBe(
      'Everything in the team’s library counts toward these limits, shared by everyone in it.',
    );
    expect(usageScopeLine({ tier: 'team', seats: 3 }, 'Garden’s')).toBe(
      'Everything in Garden’s library counts toward these limits: each member’s share, pooled across 3 seats.',
    );
    expect(usageScopeLine({ tier: 'team', seats: 1 })).toMatch(/pooled across 1 seat\.$/);
  });
});

describe('UsageList', () => {
  it('stands what it is given before the first group, beside the groups', () => {
    const { fetcher } = serviceFetch();
    const { container } = render(
      <SubscriptionProvider getToken={tokenOf(null)} fetch={fetcher} navigate={() => {}}>
        <UsageList summary={summary(ME, 'free')} before={<p data-before="">Before</p>} />
      </SubscriptionProvider>,
    );
    const list = container.querySelector('[data-usage-list]')!;
    expect(list.firstElementChild?.hasAttribute('data-before')).toBe(true);
    expect(list.children[1]?.tagName).toBe('SECTION');
  });

  // Work Tracker 1971: Free has Reader Insights' last 7 days, so the row is never locked behind Pro.
  it('says Last 7 days on Free with Pro’s 180 days beside it, and 180 days on Pro (Reader Insights)', () => {
    const { fetcher } = serviceFetch();
    const row = (tier: 'free' | 'pro') => {
      const { container, unmount } = render(
        <SubscriptionProvider getToken={tokenOf(null)} fetch={fetcher} navigate={() => {}}>
          <UsageList summary={summary(ME, tier)} />
        </SubscriptionProvider>,
      );
      const text = container.querySelector('[data-usage-row="readerInsights"]')?.textContent ?? '';
      unmount();
      return text;
    };
    expect(row('free')).toContain('Last 7 days');
    expect(row('free')).toContain('180 days');
    expect(row('free')).not.toContain('Part of Pro');
    expect(row('pro')).toContain('180 days');
    expect(row('pro')).not.toContain('Last 7 days');
  });

  it('offers Pro on a yes-or-no Free leaves out, and says Included on Pro (Subscribe to Calendar)', () => {
    const { fetcher } = serviceFetch();
    const row = (tier: 'free' | 'pro') => {
      const { container, unmount } = render(
        <SubscriptionProvider getToken={tokenOf(null)} fetch={fetcher} navigate={() => {}}>
          <UsageList summary={summary(ME, tier)} />
        </SubscriptionProvider>,
      );
      const text = container.querySelector('[data-usage-row="calendarFeeds"]')?.textContent ?? '';
      unmount();
      return text;
    };
    expect(row('free')).toContain('Part of Pro');
    expect(row('pro')).toContain('Included');
    expect(row('pro')).not.toContain('Part of Pro');
  });

  it('lists Team Google Drive Sync for a team only: Part of Pro on Free, Included on Pro for Teams', () => {
    const { fetcher } = serviceFetch();
    const row = (owner: typeof ME, tier: 'free' | 'pro' | 'team') => {
      const { container, unmount } = render(
        <SubscriptionProvider getToken={tokenOf(null)} fetch={fetcher} navigate={() => {}}>
          <UsageList summary={summary(owner, tier)} />
        </SubscriptionProvider>,
      );
      const found = container.querySelector('[data-usage-row="teamDriveSync"]');
      const text = found ? (found.textContent ?? '') : null;
      unmount();
      return text;
    };
    // A person's own list never shows it: their own Pro can't reach a team's work.
    expect(row(ME, 'free')).toBeNull();
    expect(row(ME, 'pro')).toBeNull();
    expect(row(GARDEN, 'free')).toContain('Part of Pro');
    expect(row(GARDEN, 'team')).toContain('Included');
  });
});
