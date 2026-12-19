// The merge view's words (docs/specs/026-plan/items.md "The merge view"): its title, its summary, and the Moves over
// lines for comment threads and links. Pure, so the copy is tested apart from the dialog.
import type { MergeLink } from '@liveplanner/items';

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export const mergeTitle = (fromRef: string, keepRef: string) => `Merge ${fromRef} into ${keepRef}`;

export const mergeSubtitle = (keepRef: string) => `Pick what ${keepRef} keeps from each side.`;

/** The footer's count: "5 differences", or "Nothing to choose". */
export const differencesText = (n: number) =>
  n === 0 ? 'Nothing to choose' : plural(n, 'difference', 'differences');

/** "3 comment threads end up on TSK-8: 2 from TSK-12, 1 already there." Threads on both count once. */
export function threadsLine(
  fromOnly: number,
  onKeep: number,
  fromRef: string,
  keepRef: string,
): string {
  const total = fromOnly + onKeep;
  if (total === 0) return 'Neither card has comment threads yet.';
  if (fromOnly === 0)
    return `${plural(onKeep, 'comment thread stays', 'comment threads stay')} on ${keepRef}; ${fromRef} has none to add.`;
  if (onKeep === 0)
    return `${plural(fromOnly, 'comment thread moves', 'comment threads move')} from ${fromRef} to ${keepRef}.`;
  return `${plural(total, 'comment thread ends', 'comment threads end')} up on ${keepRef}: ${fromOnly} from ${fromRef}, ${onKeep} already there.`;
}

/** The links that move ("3 cards link to TSK-12 (TSK-3, TSK-14, TSK-19): they will link to TSK-8 instead."), and one
 *  line per link that cannot ("TSK-5's Parent links to Projects only, so it stays on TSK-12."). */
export function linksLines(
  links: readonly MergeLink[],
  refOf: (id: string) => string,
  fromRef: string,
  keepRef: string,
  typeLabelsOf: (link: MergeLink) => string,
): string[] {
  const movable = links.filter((l) => l.movable);
  const cards = [...new Set(movable.map((l) => l.card.id))];
  const out: string[] = [];
  if (links.length === 0) out.push(`No card links to ${fromRef}.`);
  // Links that cannot move say so on their own lines, below.
  else if (cards.length) {
    const shown = cards.slice(0, 5).map(refOf);
    const more = cards.length > 5 ? ` and ${cards.length - 5} more` : '';
    out.push(
      `${plural(cards.length, 'card links', 'cards link')} to ${fromRef} (${shown.join(', ')}${more}): ${
        cards.length === 1 ? 'it' : 'they'
      } will link to ${keepRef} instead.`,
    );
  }
  for (const l of links)
    if (!l.movable)
      out.push(
        `${refOf(l.card.id)}’s ${l.label} links to ${typeLabelsOf(l)} only, so it stays on ${fromRef}.`,
      );
  return out;
}

/** "Severity and Steps to Reproduce are Bug fields. Task cards don’t have them, so they stay on BUG-31 in the Trash." */
export function notCarriedLine(
  labels: readonly string[],
  fromType: string,
  keepType: string,
  fromRef: string,
): string | null {
  if (labels.length === 0) return null;
  const list =
    labels.length === 1
      ? labels[0]!
      : `${labels.slice(0, -1).join(', ')} and ${labels[labels.length - 1]}`;
  const one = labels.length === 1;
  return `${list} ${one ? 'is a' : 'are'} ${fromType} field${one ? '' : 's'}. ${keepType} cards don’t have ${
    one ? 'it' : 'them'
  }, so ${one ? 'it stays' : 'they stay'} on ${fromRef} in the Trash.`;
}

/** A sentence cut into text and card numbers ("US-15", "T-8"), so each number can be kept whole on one line. A
 *  number is a run of characters other than space and ( ) , : ; ending in "-" and digits. One pass left to right,
 *  no regular expression, so a long run of any character costs a single scan. Odd entries are the numbers. */
export function refParts(text: string): string[] {
  const parts: string[] = [];
  const stop = (c: string) =>
    c === '(' || c === ')' || c === ',' || c === ':' || c === ';' || /\s/.test(c);
  let plain = '';
  let i = 0;
  while (i < text.length) {
    if (stop(text[i]!)) {
      plain += text[i];
      i += 1;
      continue;
    }
    let end = i;
    while (end < text.length && !stop(text[end]!)) end += 1;
    const word = text.slice(i, end);
    const dash = word.lastIndexOf('-');
    let digits = dash + 1;
    while (digits < word.length && word[digits]! >= '0' && word[digits]! <= '9') digits += 1;
    if (dash > 0 && digits > dash + 1) {
      // The number runs to its last digit; a trailing "." or "?" stays outside it.
      parts.push(plain, word.slice(0, digits));
      plain = word.slice(digits);
    } else {
      plain += word;
    }
    i = end;
  }
  parts.push(plain);
  return parts;
}
