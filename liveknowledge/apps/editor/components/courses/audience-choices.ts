// Which of Who It's For's choices an Editor may pick, and the one line under them saying why one is greyed
// (docs/specs/030-knowledgebase/courses.md "Assigning"). The api says which (`audiences`) and checks again on save;
// with no answer (an older api) both are offered and the api has the last word.
import type { CourseAudience, CourseAudienceChoices } from '@liveknowledge/api-schema';

export const canPick = (
  choices: CourseAudienceChoices | undefined,
  value: Exclude<CourseAudience, 'people'>,
): boolean => !choices || (value === 'everyone' ? choices.everyone : choices.organisation);

/** A team's knowledgebase: the api says `teamAdmin` there (false or true); a personal one leaves it out. */
const hasTeam = (choices: CourseAudienceChoices): boolean => choices.teamAdmin !== undefined;

export function audienceNote(choices: CourseAudienceChoices | undefined): string | null {
  if (!choices) return null;
  if (!choices.everyone)
    return choices.teamAdmin === false && choices.organisation === false && hasTeam(choices)
      ? 'Everyone in the Team is for an admin of this team. The Whole Organisation is for an admin of its organisation.'
      : 'This knowledgebase isn’t a team’s, so a course here is for people you choose.';
  if (!choices.organisation)
    return 'The Whole Organisation is for an admin of the organisation this team is in.';
  return null;
}
