import { describeAgentPresence } from '@liveworkspace/api-core/testing/agent-presence-suite';
import { vi } from 'vitest';
import * as roomClient from '../room-client';
import { resetProfiles, seedProfile } from '../test-profiles';
import { sqliteD1 } from '../test-sqlite-d1';
import { handleSites } from './sites';
import { makeTestRouteContext } from './test-route-context';
vi.mock('../accounts/profiles', async () =>
  (await import('../test-profiles')).fakeProfilesModule(),
);

// An agent's presence through this app's gates, and the level its token shows at.
describeAgentPresence({
  item: 'site',
  sqliteD1,
  makeTestRouteContext,
  handleItems: handleSites,
  roomClient,
  seedProfile: (_db, id, { name, color }) => {
    resetProfiles();
    seedProfile(id, name, color);
  },
  participantShownAs: 'participate',
  readOnlyToken: 'shown',
});
