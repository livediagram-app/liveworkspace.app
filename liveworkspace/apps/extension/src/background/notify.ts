// The toolbar badge and the browser notifications (extension.md "Toolbar popup", "Calls from any tab"), apart from
// the background's wiring so their rules can be tested.
import type { InboxRowView, LiveCall } from '../shared/types';

export const NOTIFY_KEY = 'inboxNotified';
const NOTIFIED_KEPT = 200;
const NOTIFY_AT_ONCE = 3;
export const BADGE_RED = '#dc2626';
export const BADGE_GREEN = '#059669';

/** The badge: the unread count (99+ past 99) in red, or green while a call window is open; a green dot alone when
 *  there is nothing unread in a call. */
export function badgeFace(count: number | null, inCall: boolean): { text: string; color: string } {
  const text = count && count > 0 ? (count > 99 ? '99+' : String(count)) : inCall ? ' ' : '';
  return { text, color: inCall ? BADGE_GREEN : BADGE_RED };
}

export async function paintBadge(count: number | null, inCall: boolean) {
  const face = badgeFace(count, inCall);
  await chrome.action.setBadgeBackgroundColor({ color: face.color });
  await chrome.action.setBadgeTextColor?.({ color: '#ffffff' });
  await chrome.action.setBadgeText({ text: face.text });
}

/** A row as it was notified: its key at its time, so a thread's next comment is news again (inbox-notices.md "What
 *  notifies"). */
const seenAs = (row: Pick<InboxRowView, 'key' | 'at'>) => `${row.key}@${row.at}`;

/** Notifies the unread rows not notified before, a few at a time. The first look after the browser starts only
 *  learns what is there, so no burst of old rows. */
export async function notifyInbox(rows: InboxRowView[]): Promise<InboxRowView[]> {
  // The person's own move (a card they assigned themselves) is never news (inbox-notices.md "What notifies").
  const unread = rows.filter((r) => r.unread && !r.own && r.kind !== 'call');
  const stored = (await chrome.storage.session.get(NOTIFY_KEY))[NOTIFY_KEY] as string[] | undefined;
  const seen = new Set(stored ?? []);
  // What is still unread goes last, so the cut never forgets one that would then be news again.
  const now = new Set(unread.map(seenAs));
  await chrome.storage.session.set({
    [NOTIFY_KEY]: [...[...seen].filter((k) => !now.has(k)), ...now].slice(-NOTIFIED_KEPT),
  });
  if (!stored) return [];
  const fresh = unread.filter((r) => !seen.has(seenAs(r))).slice(0, NOTIFY_AT_ONCE);
  for (const row of fresh) {
    void chrome.notifications.create(`open:${row.url}`, {
      type: 'basic',
      iconUrl: 'icons/icon-128.png',
      title: `${row.who} ${row.text} ${row.itemTitle}`,
      message: row.quote ?? '',
      buttons: [{ title: 'Open' }],
    });
  }
  return fresh;
}

export function notifyCall(call: LiveCall) {
  const names = call.names.slice(0, 3);
  void chrome.notifications.create(`join:${call.link}`, {
    type: 'basic',
    iconUrl: 'icons/icon-128.png',
    title: `A call started in ${call.title}`,
    message: names.length ? `${names.join(', ')} ${call.people === 1 ? 'is' : 'are'} in it` : '',
    buttons: [{ title: 'Join' }],
    requireInteraction: true,
  });
}

/** What a click on a notification (or its button) does: `join:<link>` joins the call, `open:<url>` opens the row. */
export function notificationAction(id: string): { join: string } | { open: string } | null {
  if (id.startsWith('join:')) return { join: id.slice(5) };
  if (id.startsWith('open:')) return { open: id.slice(5) };
  return null;
}
