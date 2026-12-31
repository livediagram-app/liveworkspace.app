// Which of a course's audiences an Editor may pick (docs/specs/030-knowledgebase/courses.md "Assigning"): Everyone
// in the Team only for a team's knowledgebase and an Editor who is an admin of that team (or of its organisation); The
// Whole Organisation only when that team is in an organisation and the Editor is one of its admins (owner, 2026-12-15),
// asked of accounts each time (liveworkspace/docs/specs/003-accounts/organisations.md
// "A team's organisation, for one person"). Without the accounts Worker, or when it can't be reached, neither is
// offered.
import { isGuestSpace } from '@liveworkspace/api-schema/own-space';
import { readTeamOrganisation } from '@liveworkspace/auth-client';
import type { CourseAudienceChoices } from '@liveknowledge/api-schema';
import { accountCredentials } from '../auth/accounts';
import type { DocumentDTO, Env } from '../types';

export async function audienceChoices(
  env: Env,
  document: Pick<DocumentDTO, 'teamId'>,
  person: string | null,
): Promise<CourseAudienceChoices> {
  const team = document.teamId ?? null;
  if (!team || isGuestSpace(team)) return { everyone: false, organisation: false };
  const credentials = accountCredentials(env);
  if (!person || !credentials) return { everyone: false, organisation: false, teamAdmin: false };
  try {
    const found = await readTeamOrganisation(credentials, team, person);
    const teamAdmin = !!found?.teamAdmin;
    return found?.organisation && found.admin
      ? {
          everyone: true,
          organisation: true,
          teamAdmin: true,
          organisationName: found.organisation.name,
        }
      : { everyone: teamAdmin, organisation: false, teamAdmin };
  } catch (error) {
    console.warn('[courses] team_organisation_failed', { error: String(error) });
    return { everyone: false, organisation: false, teamAdmin: false };
  }
}
