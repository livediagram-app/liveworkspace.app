// A card ticket (liveworkspace/docs/specs/011-workbench/workbench.md "A card ticket"): the live embed ticket asked for
// one Plan card, for the Inbox's card in place (liveworkspace/docs/specs/004-index/inbox-reading.md "How the card gets
// here"). Asked with the reader's own token at the page's own address: `/api/workbench/embed-tickets` on an app's
// address (its router forwards it to accounts), `/api/account/workbench/embed-tickets` on liveworkspace.app. The answer
// in the words the frame needs: a ticket and liveplanner's card page, or why there is none.

export type CardTicket =
  | { ok: true; ticket: string; path: string; expiresAt: number }
  // Not the reader's to open (no access, no one to ask as), deleted (the plan in the Trash or gone), or no answer now.
  | { ok: false; reason: 'no-access' | 'deleted' | 'failed' };

/** How a host asks: its plan and card. */
export type RequestCardTicket = (planId: string, cardId: string) => Promise<CardTicket>;

const CARD_PATH = '/embed/card?';

/** Asks `url` for a card ticket with `bearer`'s token, bound to `origin` (this page's). */
export async function requestCardTicket({
  url,
  bearer,
  planId,
  cardId,
  origin = window.location.origin,
  doFetch = fetch,
}: {
  url: string;
  bearer: () => Promise<string | null>;
  planId: string;
  cardId: string;
  origin?: string;
  doFetch?: typeof fetch;
}): Promise<CardTicket> {
  let token: string | null;
  try {
    token = await bearer();
  } catch {
    return { ok: false, reason: 'failed' };
  }
  // No token now (a sign-in mid-refresh) is a passing failure, never a lost plan.
  if (!token) return { ok: false, reason: 'failed' };
  let res: Response;
  try {
    res = await doFetch(new URL(url, origin), {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ target: 'liveplanner', itemId: planId, card: cardId, origin }),
      cache: 'no-store',
      credentials: 'omit',
    });
  } catch {
    return { ok: false, reason: 'failed' };
  }
  // Only the server's own refusal of the plan says no access (403, or 404 for a plan the reader can't reach); an
  // expired token (401), an outage or a network failure is "Couldn't load this card", with Try Again.
  if (res.status === 403 || res.status === 404) return { ok: false, reason: 'no-access' };
  if (res.status === 410) return { ok: false, reason: 'deleted' };
  if (!res.ok) return { ok: false, reason: 'failed' };
  try {
    const body = (await res.json()) as { ticket?: unknown; path?: unknown; expiresAt?: unknown };
    if (
      typeof body.ticket !== 'string' ||
      typeof body.path !== 'string' ||
      !body.path.startsWith(CARD_PATH) ||
      typeof body.expiresAt !== 'number'
    )
      return { ok: false, reason: 'failed' };
    return { ok: true, ticket: body.ticket, path: body.path, expiresAt: body.expiresAt };
  } catch {
    return { ok: false, reason: 'failed' };
  }
}
