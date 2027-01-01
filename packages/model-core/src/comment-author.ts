// The name and colour a comment is stored under, the same wherever one is written: the comment routes, a tab's save,
// an agent's changeset and the live room (each product's docs/specs/024-agents/agent-presence.md "Comments").

/** Whom a comment is by when nothing says so. */
export const UNKNOWN_AUTHOR_NAME = 'Anonymous';
export const UNKNOWN_AUTHOR_COLOR = '#94a3b8';

type SignedBy = { name?: string | null; color?: string | null };

const firstNamed = (values: (string | null | undefined)[], last: string): string =>
  values.find((value) => value?.trim()) ?? last;

/** The name someone is shown under: theirs, or the unknown author's when it is missing or blank. */
export const shownName = (name: string | null | undefined): string =>
  firstNamed([name], UNKNOWN_AUTHOR_NAME);

/** A comment's author fields: the writer's own name and colour, each taken from `otherwise` and then from the unknown
 *  author when it is missing or blank (a name of only spaces is blank), so no comment is stored under no name. */
export function commentAuthor(
  writer: SignedBy | null | undefined,
  otherwise?: SignedBy,
): { authorName: string; authorColor: string } {
  return {
    authorName: firstNamed([writer?.name, otherwise?.name], UNKNOWN_AUTHOR_NAME),
    authorColor: firstNamed([writer?.color, otherwise?.color], UNKNOWN_AUTHOR_COLOR),
  };
}
