// @vitest-environment jsdom
import { renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import type { MeResponse, OwnerScope, OwnerView } from '@liveworkspace/subscription';
import { spacesOf } from '../spaces';
import { meResponse, ownerView, personal, serviceFetch, setProForTests } from '../testing';
import { withProvider } from '../test/fixture';
import { useItemTier } from './item-tier';

// subscription.md "Who pays for an item": an item in someone's own space names that space, `t:my_<them>`, and a page or a
// service from before says `p:<them>`.
const SPACE: OwnerScope = 't:my_user_ada';
const PERSON: OwnerScope = 'p:user_ada';

// The provider's working half, its own chunk: in before the first wait is counted.
beforeAll(async () => {
  await import('../provider/SubscriptionDriver');
});
afterEach(() => setProForTests(null));

function tierOf(scope: OwnerScope, me: MeResponse, view: OwnerView) {
  setProForTests(true);
  const { fetcher } = serviceFetch({ me, owners: { [scope]: view } });
  return renderHook(() => useItemTier(scope), {
    wrapper: ({ children }) => withProvider(children, fetcher),
  }).result;
}

describe('an item in the reader’s own space', () => {
  const own = (owner: OwnerScope) => meResponse({ personal: personal('free', { owner }) });

  it('is theirs, with its usage, by either name', async () => {
    for (const [scope, mine] of [
      [SPACE, SPACE],
      [SPACE, PERSON],
      [PERSON, SPACE],
    ] as const) {
      const me = own(mine);
      const view = { ...ownerView(scope, 'upgrade'), own: true as const };
      const tier = tierOf(scope, me, view);
      await waitFor(() => expect(tier.current.summary).toEqual(me.personal));
      await waitFor(() => expect(tier.current.voice.whose).toBe('yours'));
      expect(tier.current.voice.offer?.tier).toBe('pro');
    }
  });

  it('is worded as any space where somebody else runs it', async () => {
    const view = { ...ownerView(SPACE, 'ask_admin'), own: true as const };
    const tier = tierOf(SPACE, own(SPACE), view);
    await waitFor(() => expect(tier.current.voice.whose).toBe('team'));
    expect(tier.current.voice.offer).toBeNull();
  });

  it('is only theirs to subscribe while they are its admin', () => {
    const runs = (role?: 'admin' | 'member') =>
      spacesOf(meResponse({ personal: personal('free', { owner: SPACE, role }) }))[0]!.admin;
    expect([runs(), runs('admin'), runs('member')]).toEqual([true, true, false]);
  });
});

it('someone else’s space made for them is a space like any other', async () => {
  const tier = tierOf('t:my_user_bea', meResponse(), ownerView('t:my_user_bea', 'upgrade'));
  await waitFor(() => expect(tier.current.voice.whose).toBe('team'));
  expect(tier.current.summary).toBeNull();
});
