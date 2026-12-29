// The email addresses in a piece of text (describe-site.ts: the contact details a description gives, and the
// template's own the guard replaces), found by a tokenizer rather than `/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi`,
// which retried a long run of name characters from each one. The addresses are the ones it found: a name of
// letters, digits and `._%+-` before an @, then a host of letters, digits, dots and hyphens up to its last dot
// followed by two letters or more, and those letters.

const isLetter = (c: string | undefined) => c !== undefined && /[a-z]/i.test(c);
const isNameChar = (c: string | undefined) => c !== undefined && /[a-z0-9._%+-]/i.test(c);
const isHostChar = (c: string | undefined) => c !== undefined && /[a-z0-9.-]/i.test(c);

/** Where the address whose host starts at `from` ends: after the letters that follow the host's last dot with two
 *  letters after it (one host character at least before that dot); else -1. */
function hostEnd(text: string, from: number): number {
  let end = from;
  while (isHostChar(text[end])) end++;
  for (let dot = end - 3; dot > from; dot--) {
    if (text[dot] !== '.' || !isLetter(text[dot + 1]) || !isLetter(text[dot + 2])) continue;
    let last = dot + 3;
    while (isLetter(text[last])) last++;
    return last;
  }
  return -1;
}

/** Each email address in `text`, as `[start, end)` spans in order. */
export function emailSpans(text: string): [number, number][] {
  const out: [number, number][] = [];
  let pos = 0;
  for (let at = text.indexOf('@'); at !== -1; at = text.indexOf('@', at + 1)) {
    let start = at;
    while (start > pos && isNameChar(text[start - 1])) start--;
    if (start === at) continue;
    const end = hostEnd(text, at + 1);
    if (end === -1) continue;
    out.push([start, end]);
    pos = end;
    at = end - 1;
  }
  return out;
}

/** The email addresses in `text`, in order. */
export function emailsIn(text: string): string[] {
  return emailSpans(text).map(([start, end]) => text.slice(start, end));
}

/** `text` with each email address in it replaced by what `replace` gives for it. */
export function replaceEmails(text: string, replace: (email: string) => string): string {
  let out = '';
  let at = 0;
  for (const [start, end] of emailSpans(text)) {
    out += text.slice(at, start) + replace(text.slice(start, end));
    at = end;
  }
  return out + text.slice(at);
}
