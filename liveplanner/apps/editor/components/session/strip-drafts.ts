// What is typed in a session's feedback or comment strip and not yet added, by card (docs/specs/026-plan/
// session-tabs.md "Sprint Review"): someone else moving the room on takes the strip to the next card, and the words
// are still there when this card is looked at again. Held for this page only.
const drafts = new Map<string, string>();

export const stripDraft = (key: string): string => drafts.get(key) ?? '';

export function keepStripDraft(key: string, text: string): void {
  if (text) drafts.set(key, text);
  else drafts.delete(key);
}
