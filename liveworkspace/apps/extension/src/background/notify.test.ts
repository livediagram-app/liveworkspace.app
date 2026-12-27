import { beforeEach, describe, expect, it } from 'vitest';
import { resetChrome } from '../test/setup';
import type { InboxRowView } from '../shared/types';
import {
  BADGE_GREEN,
  BADGE_RED,
  badgeFace,
  notificationAction,
  notifyCall,
  notifyInbox,
  paintBadge,
} from './notify';

const row = (key: string, over: Partial<InboxRowView> = {}): InboxRowView => ({
  key,
  kind: 'thread',
  app: 'livediagram',
  itemId: 'd1',
  itemTitle: 'Checkout',
  tabId: 't',
  elementId: 'e',
  who: 'Priya',
  colour: null,
  text: 'commented on',
  quote: 'Hi',
  at: 1,
  unread: true,
  url: `https://x/${key}`,
  canReply: true,
  live: false,
  ...over,
});

let chromeStub: ReturnType<typeof resetChrome>;
beforeEach(() => {
  chromeStub = resetChrome();
});

describe('badge', () => {
  it('shows the count in red, 99+ past 99, and green while in a call', () => {
    expect(badgeFace(3, false)).toEqual({ text: '3', color: BADGE_RED });
    expect(badgeFace(120, false).text).toBe('99+');
    expect(badgeFace(0, false).text).toBe('');
    expect(badgeFace(null, true)).toEqual({ text: ' ', color: BADGE_GREEN });
    expect(badgeFace(2, true)).toEqual({ text: '2', color: BADGE_GREEN });
  });

  it('paints the toolbar button', async () => {
    await paintBadge(4, false);
    expect(chromeStub.action.setBadgeText).toHaveBeenCalledWith({ text: '4' });
    expect(chromeStub.action.setBadgeBackgroundColor).toHaveBeenCalledWith({ color: BADGE_RED });
  });
});

describe('notifyInbox', () => {
  it('never notifies an unread row again, however many came after it', async () => {
    await notifyInbox([row('old')]);
    const told: string[] = [];
    // Newest first, as the Inbox lists them, with the old one still unread at the end.
    for (let i = 0; i < 12; i++) {
      const newer = Array.from({ length: 20 }, (_, n) => row(`r${i}-${n}`));
      told.push(...(await notifyInbox([row('old')])).map((r) => r.key));
      await notifyInbox([...newer, row('old')]);
    }
    expect(told).toEqual([]);
  });

  it('learns what is there on the first look, then notifies only new unread rows, three at most', async () => {
    expect(await notifyInbox([row('a')])).toEqual([]);
    expect(chromeStub.notifications.create).not.toHaveBeenCalled();
    const fresh = await notifyInbox([
      row('a'),
      row('b'),
      row('c'),
      row('d'),
      row('e'),
      row('f', { unread: false }),
      row('g', { kind: 'call' }),
    ]);
    expect(fresh.map((r) => r.key)).toEqual(['b', 'c', 'd']);
    expect(chromeStub.notifications.create).toHaveBeenCalledWith(
      'open:https://x/b',
      expect.objectContaining({ title: 'Priya commented on Checkout', message: 'Hi' }),
    );
    expect(await notifyInbox([row('b'), row('c'), row('d'), row('e', { quote: null })])).toEqual(
      [],
    );
  });

  it('notifies a thread again when someone writes in it again', async () => {
    await notifyInbox([row('t', { at: 1 })]);
    expect(await notifyInbox([row('t', { at: 1 })])).toEqual([]);
    expect((await notifyInbox([row('t', { at: 2 })])).map((r) => r.at)).toEqual([2]);
    expect(await notifyInbox([row('t', { at: 2 })])).toEqual([]);
  });

  it('never notifies the person’s own move, such as a card they assigned themselves (inbox-notices.md)', async () => {
    await notifyInbox([]);
    expect(await notifyInbox([row('mine', { kind: 'action', own: true })])).toEqual([]);
    expect(chromeStub.notifications.create).not.toHaveBeenCalled();
  });
});

describe('notifyCall and actions', () => {
  it('asks to join a new call, naming who is in it', () => {
    notifyCall({
      itemId: 'h',
      app: 'livehuddle',
      title: 'Studio',
      people: 1,
      names: ['Lee'],
      link: 'https://c',
    });
    expect(chromeStub.notifications.create).toHaveBeenCalledWith(
      'join:https://c',
      expect.objectContaining({
        title: 'A call started in Studio',
        message: 'Lee is in it',
        requireInteraction: true,
      }),
    );
    notifyCall({
      itemId: 'h',
      app: 'livehuddle',
      title: 'Studio',
      people: 2,
      names: [],
      link: 'https://d',
    });
    expect(chromeStub.notifications.create).toHaveBeenLastCalledWith(
      'join:https://d',
      expect.objectContaining({ message: '' }),
    );
    notifyCall({
      itemId: 'h',
      app: 'livehuddle',
      title: 'S',
      people: 2,
      names: ['A', 'B'],
      link: 'e',
    });
    expect(chromeStub.notifications.create).toHaveBeenLastCalledWith(
      'join:e',
      expect.objectContaining({ message: 'A, B are in it' }),
    );
  });

  it('reads a notification’s id back to what it does', () => {
    expect(notificationAction('join:https://c')).toEqual({ join: 'https://c' });
    expect(notificationAction('open:https://o')).toEqual({ open: 'https://o' });
    expect(notificationAction('other')).toBeNull();
  });
});
