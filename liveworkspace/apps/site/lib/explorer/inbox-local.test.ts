// @vitest-environment jsdom
// The Inbox for the reader (inbox.tsx `inboxHostFor`): an account's Plan card rows drawn whole; a guest, who has no
// account to ask a card ticket with, keeps the Inbox as it was. Offline's rows live in the app's own storage, which
// liveworkspace.app can't read, so none are added here.
import { describe, expect, it } from 'vitest';
import { cardInboxView, inboxHost, inboxHostFor } from './inbox';

describe('the Inbox for the reader', () => {
  it('draws an account’s card rows whole, and adds no Offline rows', () => {
    const host = inboxHostFor(inboxHost, 'user_me');
    expect(host.localRows).toBeUndefined();
    expect(host.itemView).toBe(cardInboxView);
    expect(host.actionsHelpHref).toBe(inboxHost.actionsHelpHref);
  });

  it('keeps the Inbox as it was for a guest or no one', () => {
    expect(inboxHostFor(inboxHost, 'guest_1')).toBe(inboxHost);
    expect(inboxHostFor(inboxHost, null)).toBe(inboxHost);
  });
});
