// A website's link to an item (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "A site's link"): what a
// site's visitors open is content alone, as a Community post's link is. The index signs `site` on the grant.
import { describe, expect, it } from 'vitest';
import { COMMUNITY_CONTENT, grantOn, type RouteContext } from './context';

const ctx = (grant: Record<string, unknown>) =>
  ({
    community: null,
    grant: {
      item: 'item-1',
      level: 'view',
      tab: null,
      sub: 'link:SITECODE',
      team: null,
      exp: 0,
      shareCode: 'SITECODE',
      token: 't',
      ...grant,
    },
  }) as unknown as RouteContext;

describe('a site’s link', () => {
  it('opens only the doors that serve content alone, with comments taken out', () => {
    // Every other door (comments, threads, history, the room, any added later) reads as no access.
    expect(grantOn(ctx({ site: true }), 'item-1')).toBeNull();
    expect(grantOn(ctx({ site: true }), 'item-1', COMMUNITY_CONTENT)).toMatchObject({
      role: 'view',
      community: true,
    });
  });

  it('is only ever a viewer’s, and keeps to its tab', () => {
    expect(
      grantOn(ctx({ site: true, level: 'edit', tab: 'tab-2' }), 'item-1', COMMUNITY_CONTENT),
    ).toMatchObject({ role: 'view', tabScope: 'tab-2' });
  });

  it('leaves an ordinary view link as it was', () => {
    expect(grantOn(ctx({}), 'item-1')).toMatchObject({ role: 'view', community: false });
  });
});
