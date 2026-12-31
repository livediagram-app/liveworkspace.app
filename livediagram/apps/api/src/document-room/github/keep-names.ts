// What the versions this feature leaves in History are called (docs/specs/027-repositories/github-diagrams.md "No lost
// work"). A row there shows about twenty characters beside its buttons, so each name is that short with the telling
// word first, and who and when are the row's second line. History is read by every Editor, a signed-out one too, so no
// name holds a repository, a branch, a file or a pull request's number.
export const KEPT_NAMES = {
  firstLock: 'Pre-GitHub version',
  mainChanged: 'Old GitHub version',
  merged: 'Pre-merge version',
  reviewMoved: 'Old review version',
  closed: 'Unmerged edits',
  gaveUp: 'Given up edits',
  idle: 'Left open edits',
  githubOff: 'GitHub-off edits',
  late: 'Unsaved edits',
} as const;
