import { statusLabel, type Participant } from '@/lib/identity';
import { relativeSince } from '@/lib/relative-time';
import { agentRowDetail } from '@/lib/agent-presence-rows';

// The roster's groups, counts and badges are the workbench's, one copy for every editor
// (liveworkspace/docs/specs/011-workbench/peer-activity.md "One presence code"); the row's second line is this
// editor's, over its own identity and agent rows.
export {
  buildCollaboratorRoster,
  participantBadges,
  rosterSummary,
} from '@liveworkspace/workbench/lib/collaborator-roster';

// A Collaborators row's second line: an agent row says what it is doing (or that it is at work on the tab); a
// person's row says their status and, for anyone but you, how long ago they were active
// (docs/specs/024-agents/blueprints/agent-presence.md "Presentation and UX").
export function collaboratorRowDetail(p: Participant, isSelf: boolean, now: number): string {
  if (p.agent) return agentRowDetail(p);
  const active =
    p.lastActiveAt !== undefined && !isSelf
      ? ` · Active ${relativeSince(p.lastActiveAt, now)}`
      : '';
  return `${statusLabel(p.status)}${active}`;
}
