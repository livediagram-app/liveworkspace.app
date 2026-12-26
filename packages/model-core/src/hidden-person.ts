// What a hidden person's id reads as in a Viewer's copy (each product's docs/specs/013-workspace/share-roles.md "Ids a
// Viewer sees"). The rule itself is @liveworkspace/api-kit/hidden-people; the mark lives here so whatever cleans what a
// client sends (comment-mentions.ts) knows it too, and never stores it.

/** What a hidden person field reads. Not an id's shape, so it never matches anyone. */
export const HIDDEN_PERSON = 'hidden';
/** What a hidden entry starts with, when two hidden people have to stay two. */
export const HIDDEN_ENTRY = 'hidden-';

/** Whether a value stands for a person whose id is hidden. */
export function isHiddenPerson(value: unknown): value is string {
  return typeof value === 'string' && (value === HIDDEN_PERSON || value.startsWith(HIDDEN_ENTRY));
}
