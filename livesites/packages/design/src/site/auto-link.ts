// Where a link with no address of its own goes (docs/specs/030-site/site-model.md, a link with no `link`): its words,
// when they are an email address or a phone number, so a footer's Contact line ("hello@fieldwork.studio",
// "0113 496 0213") links with nothing set. Any other words go nowhere and are drawn as words.
import type { SiteLink } from './types';

const EMAIL = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/;
// A phone number as people write one: digits with spaces, dots, dashes and brackets, an optional leading +.
const PHONE = /^\+?[\d\s().-]+$/;
// Years, not a number to ring: "1988-2026".
const YEARS = /^\d{4}\s*-\s*\d{4}$/;
/** The fewest and most digits a phone number has (a short local number to an international one, E.164's 15). */
const PHONE_DIGITS = { min: 7, max: 15 } as const;

/** Where words that are an address go: an email's `mailto:` or a phone number's `tel:`, else null. */
export function autoLink(words: string | undefined): SiteLink | null {
  const w = (words ?? '').trim();
  if (!w || w.includes('\n')) return null;
  if (EMAIL.test(w)) return { kind: 'email', email: w };
  if (PHONE.test(w) && !YEARS.test(w)) {
    const digits = w.replace(/\D/g, '');
    if (digits.length < PHONE_DIGITS.min || digits.length > PHONE_DIGITS.max) return null;
    return { kind: 'url', url: `tel:${w.startsWith('+') ? '+' : ''}${digits}` };
  }
  return null;
}
