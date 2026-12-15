// The card the Inbox's card page names in its address (`/embed/card?d=…&card=…`), or null.
export function cardOfAddress(search: string): string | null {
  const id = new URLSearchParams(search).get('card');
  return id && id.length <= 64 ? id : null;
}
