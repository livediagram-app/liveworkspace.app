import { describe, expect, it } from 'vitest';
import { shareLinkAskedOf } from './share-link-ask';

// one-explorer-contracts.md "Sharing and access": an API client's share body is read whole, never dropped to the
// default, so a typo never makes an Editor link nor an unreadable tab a link to every tab.
describe('shareLinkAskedOf', () => {
  it('leaves out what the body leaves out, for the index default', () => {
    expect(shareLinkAskedOf({})).toEqual({ link: {} });
    expect(shareLinkAskedOf({ tabId: null })).toEqual({ link: {} });
  });

  it('reads a level, an expiry and a tab', () => {
    expect(shareLinkAskedOf({ role: 'view', expiry: 'week', tabId: 't1' })).toEqual({
      link: { level: 'view', expiry: 'week', tabId: 't1' },
    });
    expect(shareLinkAskedOf({ role: 'participate' })).toEqual({ link: { level: 'participate' } });
  });

  it('refuses a role that is no level, never an Editor link', () => {
    for (const role of ['viewer', 'VIEW', 'editor', 'comment', '', null, 1])
      expect(shareLinkAskedOf({ role })).toEqual({ error: 'invalid_level' });
  });

  it('refuses an expiry that is none of the four', () => {
    for (const expiry of ['forever', 7, null, ''])
      expect(shareLinkAskedOf({ expiry })).toEqual({ error: 'invalid_expiry' });
  });

  it('refuses a tab that is neither an id nor null, never a link to every tab', () => {
    for (const tabId of [5, '', ['t1'], { id: 't1' }])
      expect(shareLinkAskedOf({ tabId })).toEqual({ error: 'invalid_tab' });
  });
});
