// An item's latest change in words (extension.md "Live links" hover card, the command bar's preview, the side panel):
// "Sam edited it", "You commented on it", or "Edited it" when the index names no one.
export type Latest = { who: string | null; what: string; at: number };

export function changeWords(latest: Pick<Latest, 'who' | 'what'>): string {
  if (latest.who) return `${latest.who} ${latest.what}`;
  return latest.what.charAt(0).toUpperCase() + latest.what.slice(1);
}
