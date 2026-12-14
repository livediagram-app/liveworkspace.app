import type { Tab } from '@livehuddle/document';
import { reportServerEvent } from '../server-telemetry';
import type { DocumentDTO, DocumentEnv, Env } from '../types';
import type { FrontDoor } from './front-door';
import type { Author } from './write';

// What follows a written changeset, off the response path (docs/specs/024-agents/blueprints/
// agent-changesets.md "The pipeline" step 11): the Agent telemetry for a token's changeset (livehuddle sends no
// new-comment email, as a save sends none).
// Never for a dry run (CS12).

type AgentAction = 'Applied' | 'Conflicted' | 'Held' | 'Reverted';

// One literal emit per action, so the telemetry dashboard's emitter scan can see each event.
function telemetry(env: Env, action: AgentAction, frontDoor: FrontDoor): Promise<void> {
  switch (action) {
    case 'Applied':
      return reportServerEvent(env, 'Agent', 'Applied', frontDoor);
    case 'Conflicted':
      return reportServerEvent(env, 'Agent', 'Conflicted', frontDoor);
    case 'Held':
      return reportServerEvent(env, 'Agent', 'Held', frontDoor);
    case 'Reverted':
      return reportServerEvent(env, 'Agent', 'Reverted', frontDoor);
  }
}

async function run(
  env: DocumentEnv,
  w: {
    document: DocumentDTO;
    author: Author;
    next: Tab;
    stored: Tab | null;
    agent: boolean;
    frontDoor: FrontDoor;
    action: 'Applied' | 'Reverted';
  },
): Promise<void> {
  // livehuddle has no comments (docs/specs/002-project-scope/not-in-livehuddle.md "Nothing is sent about them"): a
  // thread a changeset carries is stored as it is, and nobody is emailed or notified about it. The edit itself
  // reaches History from the canvas (document-room.ts records whoever wrote).
  const work: Promise<unknown>[] = [];
  if (w.agent) work.push(telemetry(env, w.action, w.frontDoor));
  const settled = await Promise.allSettled(work);
  for (const s of settled) {
    if (s.status === 'rejected') {
      console.warn('[changeset] after-work failed', {
        documentId: w.document.id,
        error: String(s.reason),
      });
    }
  }
}

export const afterChangeset = { run, telemetry };
