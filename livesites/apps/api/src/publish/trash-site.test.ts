import { describe, expect, it } from 'vitest';
import { publishStanding } from './trash-site';
import { testRegistry } from './testing';

describe('a site in the Trash', () => {
  it('goes offline when trashed and comes back on restore', async () => {
    const { core, api, kv } = testRegistry();
    await core.goLive({ siteId: 's1', owner: 'a', buildId: 'b1', name: 'bin' });
    await publishStanding({}, 's1', true, api);
    expect(kv.read('site:s1')).toMatchObject({ state: 'unpublished', buildId: 'b1' });
    await publishStanding({}, 's1', false, api);
    expect(kv.read('site:s1')).toMatchObject({ state: 'live', buildId: 'b1' });
  });

  it('does nothing for a site never published, or a deployment that does not publish', async () => {
    const { api } = testRegistry();
    await expect(publishStanding({}, 'never', true, api)).resolves.toBeUndefined();
    await expect(publishStanding({}, 's1', true, null)).resolves.toBeUndefined();
    await expect(publishStanding({}, 's1', false)).resolves.toBeUndefined();
  });
});
