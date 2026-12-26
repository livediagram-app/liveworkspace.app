// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { inboxCardKeyAction, takesTyping } from './inbox-card-keys';

// liveworkspace/docs/specs/004-index/inbox-reading.md "Keys": in the card page, the Inbox's keys go up to it while no
// field has the keyboard; R is the card's reply box; in a field every key is the field's but Escape.

const key = (k: string, extra: Partial<KeyboardEvent> = {}) => ({
  key: k,
  metaKey: false,
  ctrlKey: false,
  altKey: false,
  defaultPrevented: false,
  ...extra,
});
const el = (html: string) => {
  const host = document.createElement('div');
  host.innerHTML = html;
  return host.firstElementChild!;
};

describe('inboxCardKeyAction', () => {
  it('hands the Inbox’s keys up from the card, whatever their case', () => {
    const body = document.body;
    for (const k of ['j', 'k', 'e', 'h', 'u', 'J', 'E'])
      expect(inboxCardKeyAction(key(k), body, false)).toEqual({
        kind: 'inbox',
        key: k.toLowerCase(),
      });
    expect(inboxCardKeyAction(key('Escape'), body, false)).toEqual({
      kind: 'inbox',
      key: 'Escape',
    });
    expect(inboxCardKeyAction(key('Enter'), body, false)).toEqual({ kind: 'inbox', key: 'Enter' });
  });

  it('keeps R for the card’s reply box', () => {
    expect(inboxCardKeyAction(key('r'), document.body, false)).toEqual({ kind: 'reply' });
  });

  it('leaves every key to a field but Escape, which lets the field go', () => {
    for (const html of [
      '<textarea></textarea>',
      '<input type="text">',
      '<div contenteditable="true"></div>',
    ]) {
      const target = el(html);
      if (target instanceof HTMLElement && target.hasAttribute('contenteditable'))
        Object.defineProperty(target, 'isContentEditable', { value: true });
      expect(inboxCardKeyAction(key('e'), target, false)).toBeNull();
      expect(inboxCardKeyAction(key('Escape'), target, false)).toEqual({ kind: 'blur' });
      const composing = { ...key('Escape'), isComposing: true };
      expect(inboxCardKeyAction(composing, target, false)).toBeNull();
    }
  });

  it('leaves a chord, a pressed key already taken, an open menu and Enter on a control alone', () => {
    expect(inboxCardKeyAction(key('e', { metaKey: true }), document.body, false)).toBeNull();
    expect(
      inboxCardKeyAction(key('e', { defaultPrevented: true }), document.body, false),
    ).toBeNull();
    expect(inboxCardKeyAction(key('j'), document.body, true)).toBeNull();
    expect(inboxCardKeyAction(key('Enter'), el('<button>Go</button>'), false)).toBeNull();
    expect(inboxCardKeyAction(key('x'), document.body, false)).toBeNull();
  });
});

describe('takesTyping', () => {
  it('counts text fields and not buttons, boxes or nothing', () => {
    expect(takesTyping(el('<input type="search">'))).toBe(true);
    expect(takesTyping(el('<select></select>'))).toBe(true);
    expect(takesTyping(el('<input type="checkbox">'))).toBe(false);
    expect(takesTyping(el('<button></button>'))).toBe(false);
    expect(takesTyping(null)).toBe(false);
  });
});
