// The new tab's words (extension.md "New tab"): the greeting by time of day, the person's first name, the day, and a
// typed web address read as one.

import { dateFormat } from '@liveworkspace/ui/date-format';

export function greeting(hour: number): string {
  if (hour < 5) return 'Good evening';
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

/** A first name from an email's local part ("ada.lovelace@…" → "Ada"); null when it doesn't read as a name. */
/** Who to greet: the first word of the account's name, else a guess from the address. */
export function greetName(name: string | null | undefined, email: string | null | undefined) {
  const first = name?.trim().split(/\s+/)[0];
  return first || firstName(email);
}

export function firstName(email: string | null | undefined): string | null {
  const local = email?.split('@')[0] ?? '';
  const word = local.split(/[._+-]/)[0] ?? '';
  if (!/^[a-zÀ-ɏ]{2,}$/i.test(word)) return null;
  return word[0]!.toUpperCase() + word.slice(1).toLowerCase();
}

const DAY = dateFormat({ weekday: 'long', day: 'numeric', month: 'long' });
export const dayLine = (now: number, locale?: string) => DAY.format(now, locale).replace(',', '');

/** A typed web address as a URL to go to ("example.com/x", "https://…", "localhost:3000"), else null. */
export function addressOf(text: string): string | null {
  const t = text.trim();
  if (!t || /\s/.test(t)) return null;
  if (/^https?:\/\//i.test(t)) {
    try {
      return new URL(t).toString();
    } catch {
      return null;
    }
  }
  if (!/^(?:localhost(?::\d+)?|[\w-]+(?:\.[\w-]+)*\.[a-z]{2,})(?::\d+)?(?:[/?#].*)?$/i.test(t))
    return null;
  try {
    return new URL(`${/^localhost\b/i.test(t) ? 'http' : 'https'}://${t}`).toString();
  } catch {
    return null;
  }
}

/** Whether the new tab is on, as last seen here: read before the synced settings answer, so the first paint is right. */
export const HINT_KEY = 'lw-newtab-on';
export const hintedOn = () => {
  try {
    return globalThis.localStorage?.getItem(HINT_KEY) === '1';
  } catch {
    return false;
  }
};
export const rememberOn = (on: boolean) => {
  try {
    globalThis.localStorage?.setItem(HINT_KEY, on ? '1' : '0');
  } catch {
    // A blocked store only costs the first paint's guess.
  }
};
