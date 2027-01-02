import {
  buildParticipantsByTab as participantsByTab,
  type ParticipantsByTabInput,
} from '@liveworkspace/workbench/lib/presence-rows';
import {
  participantKey,
  statusFromIdleMs,
  type Participant,
} from '@liveworkspace/workbench/lib/identity';

// Who shows where in this site: the shared rows (@liveworkspace/workbench/lib/presence-rows), over this editor's
// participants.
export { buildRemoteCursorRows } from '@liveworkspace/workbench/lib/presence-rows';

/** The people on each tab. Shown where others can be: a shared site, a team's, or one an agent is in. */
export const buildParticipantsByTab = ({
  siteShareable,
  siteTeamId,
  ...input
}: Omit<ParticipantsByTabInput<Participant>, 'shareable' | 'teamId'> & {
  siteShareable: boolean;
  siteTeamId: string | null;
}): Map<string, Participant[]> =>
  participantsByTab(
    { ...input, shareable: siteShareable, teamId: siteTeamId },
    { keyOf: participantKey, statusOf: statusFromIdleMs },
  );
