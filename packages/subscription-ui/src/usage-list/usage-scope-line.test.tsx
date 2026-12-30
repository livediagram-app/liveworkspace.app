// @vitest-environment jsdom
// Whose library a usage list counts (subscription.md "Settings, Subscription", "A team's page in the Explorer").
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { SubscriptionProvider } from '../provider';
import { GARDEN, ME, serviceFetch, summary, tokenOf } from '../testing';
import { UsageList, usageScopeLine } from './UsageList';

afterEach(cleanup);

describe('usageScopeLine', () => {
  it('names the space, who shares it, and on Pro each member’s share pooled', () => {
    const alone = { tier: 'free', seats: 1, members: 1 } as const;
    expect(usageScopeLine(alone, 'My Work’s')).toBe(
      'Everything in My Work’s library counts toward these limits.',
    );
    expect(usageScopeLine({ ...alone, members: 3 })).toBe(
      'Everything in this space’s library counts toward these limits, shared by everyone in it.',
    );
    expect(usageScopeLine({ tier: 'pro', seats: 3, members: 3 }, 'Garden’s')).toBe(
      'Everything in Garden’s library counts toward these limits: each member’s share, pooled across 3 members.',
    );
    expect(usageScopeLine({ ...alone, tier: 'pro' })).toMatch(/toward these limits\.$/);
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

  it('lists Google Drive Sync for every space, My Work among them: Part of Pro on Free, Included on Pro', () => {
    const { fetcher } = serviceFetch();
    const row = (owner: typeof ME, tier: 'free' | 'pro') => {
      const { container, unmount } = render(
        <SubscriptionProvider getToken={tokenOf(null)} fetch={fetcher} navigate={() => {}}>
          <UsageList summary={summary(owner, tier)} />
        </SubscriptionProvider>,
      );
      const text = container.querySelector('[data-usage-row="driveSync"]')?.textContent ?? '';
      unmount();
      return text;
    };
    for (const owner of [ME, GARDEN]) {
      expect(row(owner, 'free')).toContain('Part of Pro');
      expect(row(owner, 'pro')).toContain('Included');
    }
  });

  it('counts the people in a space against Free’s 5, and has no row for automation rules', () => {
    const { fetcher } = serviceFetch();
    const { container } = render(
      <SubscriptionProvider getToken={tokenOf(null)} fetch={fetcher} navigate={() => {}}>
        <UsageList summary={summary(GARDEN, 'free')} />
      </SubscriptionProvider>,
    );
    const row = container.querySelector('[data-usage-row="spaceMembers"]')!;
    expect(row.textContent).toContain('Up to 5');
    expect(row.textContent).toContain('Unlimited on Pro');
    expect(container.textContent).not.toContain('Automation Rules');
  });
});
