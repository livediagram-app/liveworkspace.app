import type { Participant } from '@/lib/identity';
import { collaboratorRowDetail as sharedRowDetail } from '@liveworkspace/workbench/lib/collaborator-roster';

// The roster and its badges are the workbench's, one copy for every editor
// (liveworkspace/docs/specs/011-workbench/peer-activity.md "One presence code"); an agent here works on a page,
// not a tab, so its row says so.
export {
  buildCollaboratorRoster,
  participantBadges,
  rosterSummary,
} from '@liveworkspace/workbench/lib/collaborator-roster';

/** An agent row's second line when it said nothing of its own. */
export const AGENT_AT_WORK = 'Working on this page';

export function collaboratorRowDetail(p: Participant, isSelf: boolean, now: number): string {
  return sharedRowDetail(p, isSelf, now, AGENT_AT_WORK);
}
