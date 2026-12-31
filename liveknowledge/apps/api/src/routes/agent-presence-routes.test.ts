import { describeAgentPresence } from '@liveworkspace/api-core/testing/agent-presence-suite';
import { vi } from 'vitest';
import * as roomClient from '../room-client';
import { clearTestProfiles, setTestProfile } from '../test-profiles';
import { sqliteD1 } from '../test-sqlite-d1';
import { handleDocuments } from './documents';
import { makeTestRouteContext } from './test-route-context';
vi.mock('../person/profiles', () => import('../test-profiles'));

// An agent's presence through this app's gates, and the level its token shows at.
describeAgentPresence({
  item: 'document',
  sqliteD1,
  makeTestRouteContext,
  handleItems: handleDocuments,
  roomClient,
  seedProfile: (_db, id, { name, color }) => {
    clearTestProfiles();
    setTestProfile(id, name, color);
  },
  elementCount: true,
  participantShownAs: 'view',
  readOnlyToken: 'refused',
});
