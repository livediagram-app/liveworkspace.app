// What the dialogs say as a space is deleted or left (liveworkspace/docs/specs/003-accounts/ending-a-space.md): what
// happens to the files and to the other people, before anything is pressed.

export const files = (n: number): string =>
  `${n.toLocaleString('en-GB')} ${n === 1 ? 'file' : 'files'}`;

/** What happens to files other people made, or null for none. */
export function othersWords(n: number): string | null {
  if (n === 0) return null;
  return n === 1
    ? '1 file somebody else made goes back to them, in their own space.'
    : `${files(n)} other people made go back to them, in their own spaces.`;
}

export const LAST_SPACE = 'It’s the only space you have. Make or join another first.';
export const ALREADY_DELETED = 'This space has already been deleted.';
export const PLAN_ENDS = 'Any paid plan of its own ends straight away.';
