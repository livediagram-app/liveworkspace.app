// A team or organisation change's refusals, in words. Read through ./teams.ts, which sends the changes but uses none of
// them, so they load with the dialogs and pages that say one, never with the Explorer's first load.

import { ownErrorWords } from '@liveworkspace/ui/error-words';

const MESSAGES: Record<string, string> = {
  name_required: 'Give the team a name.',
  email_invalid: 'That doesn’t look like an email address.',
  already_invited: 'That address is already in the team, or invited.',
  member_limit_reached:
    'A free space holds up to 5 people, invitations included. Pro has no limit.',
  plan_unavailable: 'Couldn’t check this space’s plan just now. Try again in a moment.',
  my_work_not_shared: 'My Work isn’t shared yet. Accept what sharing it means first.',
  warning_not_accepted: 'My Work isn’t shared yet. Accept what sharing it means first.',
  owner_of_my_work: 'This is their My Work, so they’re always in it, as its admin.',
  last_space: 'It’s the only space you have. Make or join another first.',
  delete_instead:
    'You’re the only one in it. Delete it instead, and say what happens to its files.',
  own_space_not_ready: 'This space is still being set up. Try again later.',
  files_choice_required: 'Choose what happens to the files you made. Reload the page if you can’t.',
  files_changed: 'The number of files changed, so nothing was deleted. Check it and try again.',
  files_unavailable:
    'Couldn’t check the files just now, so nothing was deleted. Try again in a moment.',
  files_moving: 'Files you moved are still on their way. Try again in a few minutes.',
  space_invalid: 'You’re not in that space any more. Choose another.',
  no_own_space: 'You have no space of your own now. Choose another.',
  made_for_person: 'This space was made for somebody, so it can’t be put in an organisation.',
  my_work_fixed: 'That can’t be changed for someone’s My Work.',
  team_limit_reached: 'You can be in up to 50 teams.',
  last_admin: 'A team needs an admin. Make someone else an admin first.',
  admin_only: 'Only the team’s admins can do that.',
  logo_invalid:
    'That logo isn’t a picture we can keep. Choose a PNG, JPEG, WebP or SVG picture and crop it again.',
  logo_too_large:
    'That logo is too detailed to keep. Try a simpler picture, or zoom in on part of it.',
  not_in_organisation: 'The team isn’t in an organisation now.',
  email_domain_restricted:
    'That address isn’t on one of this organisation’s email domains, so it can’t join its teams.',
  domain_invalid: 'That isn’t an email domain. Use one like example.com.',
  domains_invalid: 'Those domains couldn’t be read. Try again.',
  too_many_domains: 'An organisation keeps 20 domains at most.',
  drive_unavailable:
    'Couldn’t stop Google Drive sync just now, so nobody was removed. Try again in a moment.',
  own_space_unavailable:
    'Couldn’t get their space ready just now, so nobody was removed. Try again in a moment.',
  role_invalid: 'Choose Member or Admin.',
  email_unverified: 'Sign in with the invited address to answer this.',
  not_found: 'That’s no longer there. It may have changed elsewhere.',
  resend_too_soon: 'This invitation was just sent. Try again in a few minutes.',
  invite_limit_reached:
    'That’s more invitation emails than one person can send in a day (1,000). Try again tomorrow, or import with Send Email Invitations off.',
  invite_not_found: 'That invitation is no longer open. Invite the address again.',
  rate_limited: 'Too many tries just now. Wait a minute and try again.',
  signed_out: 'You’ve been signed out. Sign in again to carry on.',
  offline: 'Couldn’t reach liveworkspace. Check your connection and try again.',
  // New Team got no answer in time (accounts.md "When the accounts site doesn't answer"): it may exist, so never
  // "try again", which could make a second one. RefreshTeamsButton sits beside it.
  team_create_unconfirmed: 'The team may have been made. Refresh to check.',
  team_not_made: 'No team was made. You can create it now.',
  not_member: 'Only someone in the organisation can be one of its admins.',
  organisation_team_limit: 'An organisation can have up to 200 teams.',
  organisation_not_empty:
    'An organisation with a team in it can’t be deleted. Move or delete its teams first.',
  already_requested: 'That’s already been asked. An admin will answer it.',
  already_in_organisation: 'That team is already in this organisation.',
  already_member: 'You’re already in that team.',
  both_subscribed: 'Both organisations pay for Pro. Cancel one first, so nobody pays twice.',
  organisation_name_taken:
    'An organisation with this name already exists. Ask its admins to add this team.',
  organisation_invalid: 'That organisation can’t be found. Search for it again.',
  too_many_rows: 'Import up to 1,000 people at a time. Split the file and import each part.',
  rows_invalid: 'That file couldn’t be read. Start from the template and try again.',
};

/** A change's refusal, in words. */
export function teamErrorMessage(error: string): string {
  return ownErrorWords(MESSAGES, error);
}

/** What an admin is told when answering someone's request to join a team: the 50 teams a person may be in are the
 *  requester's, never the admin's (accounts refuses `team_limit_reached` for the person being added). */
export function joinRequestErrorMessage(error: string, who: string | null): string {
  if (error !== 'team_limit_reached') return teamErrorMessage(error);
  return who
    ? `${who} is in 50 teams already, the most anyone can be in.`
    : 'They are in 50 teams already, the most anyone can be in.';
}
