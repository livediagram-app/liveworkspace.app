import type { Participant } from '@/lib/identity';
import { AGENT_AT_WORK } from '@/lib/agent-presence-rows';
import { collaboratorRowDetail as sharedRowDetail } from '@liveworkspace/workbench/lib/collaborator-roster';

// The roster and its badges are the workbench's, one copy for every editor
// (liveworkspace/docs/specs/011-workbench/peer-activity.md "One presence code"); an agent here works on a page,
// not a tab, so its row says so.
export {
  buildCollaboratorRoster,
  participantBadges,
  rosterSummary,
} from '@liveworkspace/workbench/lib/collaborator-roster';

export function collaboratorRowDetail(p: Participant, isSelf: boolean, now: number): string {
  return sharedRowDetail(p, isSelf, now, AGENT_AT_WORK);
}
