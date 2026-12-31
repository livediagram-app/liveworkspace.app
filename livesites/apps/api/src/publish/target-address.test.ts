// What a site tells a picker of itself (docs/specs/013-workspace/automations.md "Steps in other apps"): the address it
// is live at, and nothing while it is not.
import { expect, it } from 'vitest';
import type { Env } from '../types';
import { siteTargetOf } from './target-address';
import { memoryBucket, memoryKv, testRegistry } from './testing';

it('is the live address as people read it, and nothing for a site not live or where nothing publishes', async () => {
  const registry = testRegistry(() => Date.now());
  const env = {
    SITES_BUCKET: memoryBucket().bucket,
    SITES_KV: memoryKv().kv,
    SITE_REGISTRY: { idFromName: () => 'registry', get: () => registry.api },
    APP_BASE_URL: 'https://www.livesites.app',
  } as unknown as Env;
  expect(await siteTargetOf(env, 's1')).toEqual({});
  await registry.api.goLive({ siteId: 's1', owner: 'o', buildId: 'b1', name: 'harbour-loaf' });
  expect(await siteTargetOf(env, 's1')).toEqual({ address: 'livesites.app/live/harbour-loaf' });
  await registry.api.unpublish('s1');
  expect(await siteTargetOf(env, 's1')).toEqual({});
  expect(await siteTargetOf({} as Env, 's1')).toEqual({});
});
