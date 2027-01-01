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

/** What to know before deleting `mine` files for good when `n` of them may be other people's, or null for none. */
export function unknownWords(n: number, mine: number): string | null {
  if (n === 0) return null;
  const which =
    mine === 1
      ? 'Somebody else may have made this file.'
      : n === mine
        ? `Other people may have made any of these ${files(n)}.`
        : n === 1
          ? 'Somebody else may have made 1 of these files.'
          : `Other people may have made ${n.toLocaleString('en-GB')} of these files.`;
  return `${which} ${n === 1 ? 'It’s' : 'They’re'} from before we kept who made each file, when others could add files here. Move ${mine === 1 ? 'it' : 'them'} instead if you’re not sure.`;
}

/** The same in the tick: what they say they know. */
export const andPerhaps = (n: number, mine: number): string =>
  mine === 1
    ? ', and that somebody else may have made it'
    : `, and that ${n === 1 && mine > 1 ? 'somebody else' : 'other people'} may have made ${
        n === mine ? 'any' : n.toLocaleString('en-GB')
      } of them`;

export const LAST_SPACE = 'It’s the only space you have. Make or join another first.';
export const ALREADY_DELETED = 'This space has already been deleted.';
export const PLAN_ENDS = 'Any paid plan of its own ends straight away.';
