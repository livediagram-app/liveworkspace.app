import { describeAgentWrites } from '@liveworkspace/api-core/testing/agent-writes-suite';
import { sqliteD1 } from '../test-sqlite-d1';
import { makeTestRouteContext } from './test-route-context';
import { handleDocuments } from './documents';

// Agents write changesets, and a person's save keeps them.
describeAgentWrites({
  item: 'document',
  sqliteD1,
  makeTestRouteContext,
  handleItems: handleDocuments, // The owner's full token: an Editor's agent holds `write` with nothing granted (knowledge/agent-access.ts).
  fullToken: { agent: { readOnly: false } },
  // Agents write here (docs/specs/030-knowledgebase/ai-editing.md): the default only suggests.
  created: { knowledgeSettings: { reviewEvery: 90, aiEditing: 'unverified' } },
});
