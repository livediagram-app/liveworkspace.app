import { describeAgentPresence } from '@liveworkspace/api-core/testing/agent-presence-suite';
import * as roomClient from '../room-client';
import { accountsServiceFor } from '../test-accounts-service';
import { sqliteD1, type SqliteD1 } from '../test-sqlite-d1';
import { handleDocuments } from './documents';
import { makeTestRouteContext } from './test-route-context';

// An agent's presence through this app's gates, and the level its token shows at.
describeAgentPresence({
  item: 'document',
  sqliteD1,
  makeTestRouteContext,
  handleItems: handleDocuments,
  roomClient,
  seedProfile: (db, id, profile) =>
    void accountsServiceFor((db as SqliteD1).env).profiles.set(id, { ...profile, createdAt: 1 }),
  participantShownAs: 'view',
  readOnlyToken: 'shown',
  shape: 'signpost',
});
