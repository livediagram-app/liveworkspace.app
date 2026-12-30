import { describe, expect, it } from 'vitest';
import { parseWorkbenchMessage, WORKBENCH_MESSAGE_TYPES } from './workbench-messages';

const TICKET = 'A'.repeat(21) + '_.' + '0f'.repeat(32);

describe('WORKBENCH_MESSAGE_TYPES', () => {
  it('holds the seventeen types of the spec', () => {
    expect(WORKBENCH_MESSAGE_TYPES).toEqual([
      'liveplanner:hello',
      'liveplanner:hello-ack',
      'liveplanner:ready',
      'liveplanner:tab',
      'liveplanner:selection',
      'liveplanner:renew',
      'liveplanner:ticket',
      'liveplanner:reveal',
      'liveplanner:theme',
      'liveplanner:ended',
      'liveplanner:place',
      'liveplanner:open',
      'liveplanner:inbox-focus',
      'liveplanner:inbox-reply',
      'liveplanner:card-ready',
      'liveplanner:card-gone',
      'liveplanner:card-acted',
      'liveplanner:card-keys',
    ]);
  });
});

// @liveworkspace/api-schema tests the parser itself (workbench-messages.test.ts); here, this product's own names, and
// the bounds its workbench binds.
describe('parseWorkbenchMessage', () => {
  it('reads this product’s item, and its bounds', () => {
    const selection = {
      type: 'liveplanner:selection',
      v: 1,
      projectId: 'doc-1',
      projectName: 'Home screen',
      tabId: 't1',
      rev: 41,
      count: 0,
      reference: '[liveplanner] "Home screen"',
    };
    expect(parseWorkbenchMessage(selection, 'to-workbench')).toEqual(selection);
    const place = {
      type: 'liveplanner:place',
      v: 1,
      view: 'folder',
      folderId: 'f1',
      folderName: 'Minigames',
      projectCount: 0,
      projectId: null,
      projectName: null,
      tabId: null,
      tabName: null,
      role: 'edit',
    };
    expect(parseWorkbenchMessage(place, 'to-workbench')).toEqual(place);
    const open = { type: 'liveplanner:open', v: 1, to: { projectId: 'doc-1', tabId: 't1' } };
    expect(parseWorkbenchMessage(open, 'to-page')).toEqual(open);
    const ticket = { type: 'liveplanner:ticket', v: 1, ticket: TICKET };
    expect(parseWorkbenchMessage(ticket, 'to-page')).toEqual(ticket);
    expect(parseWorkbenchMessage({ ...ticket, ticket: 'short' }, 'to-page')).toEqual({
      invalid: ticket.type,
    });
    const refs = (n: number) => ({ type: 'liveplanner:reveal', v: 1, refs: Array(n).fill('a') });
    expect(parseWorkbenchMessage(refs(20), 'to-page')).toEqual(refs(20));
    expect(parseWorkbenchMessage(refs(21), 'to-page')).toEqual({ invalid: 'liveplanner:reveal' });
    const hello = (name: string) => ({ type: 'liveplanner:hello-ack', v: 1, name });
    expect(parseWorkbenchMessage(hello('  Acme Editor '), 'to-page')).toEqual(hello('Acme Editor'));
    expect(parseWorkbenchMessage(hello('x'.repeat(41)), 'to-page')).toEqual({
      invalid: 'liveplanner:hello-ack',
    });
  });
});

describe('parseWorkbenchMessage, the Inbox card page', () => {
  it('reads the Inbox’s reply key at the page alone', () => {
    expect(parseWorkbenchMessage({ type: 'liveplanner:inbox-reply', v: 1 }, 'to-page')).toEqual({
      type: 'liveplanner:inbox-reply',
      v: 1,
    });
    expect(
      parseWorkbenchMessage({ type: 'liveplanner:inbox-reply', v: 1 }, 'to-workbench'),
    ).not.toEqual({ type: 'liveplanner:inbox-reply', v: 1 });
  });

  const focus = (f: unknown) =>
    parseWorkbenchMessage(
      { type: 'liveplanner:inbox-focus', v: 1, cardId: 'card1', focus: f },
      'to-page',
    );

  it('reads each focus the Inbox names', () => {
    for (const f of [
      { kind: 'card' },
      { kind: 'thread', threadId: 't1' },
      { kind: 'field', field: 'due' },
      { kind: 'due' },
      { kind: 'status', from: 'todo', to: 'doing', by: 'Priya', at: 5 },
      { kind: 'status', from: null, to: 'doing', by: null, at: 0 },
    ])
      expect(focus(f)).toEqual({
        type: 'liveplanner:inbox-focus',
        v: 1,
        cardId: 'card1',
        focus: f,
      });
  });

  it('drops what a focus carries beyond its kind', () => {
    expect(focus({ kind: 'card', extra: 1 })).toEqual({
      type: 'liveplanner:inbox-focus',
      v: 1,
      cardId: 'card1',
      focus: { kind: 'card' },
    });
  });

  it('refuses a focus it does not know, or out of bounds', () => {
    for (const f of [
      null,
      'thread',
      { kind: 'nope' },
      { kind: 'thread' },
      { kind: 'thread', threadId: 'x'.repeat(65) },
      { kind: 'field', field: '' },
      { kind: 'status', from: 'a', to: '', by: null, at: 1 },
      { kind: 'status', from: 'a', to: 'b', by: 'x'.repeat(201), at: 1 },
      { kind: 'status', from: 'a', to: 'b', by: null, at: -1 },
    ])
      expect(focus(f)).toEqual({ invalid: 'liveplanner:inbox-focus' });
  });

  it('reads the page’s answers on the workbench side only', () => {
    const ready = { type: 'liveplanner:card-ready', v: 1, cardId: 'c', role: 'participate' };
    expect(parseWorkbenchMessage(ready, 'to-workbench')).toEqual(ready);
    expect(parseWorkbenchMessage(ready, 'to-page')).toEqual({ ignored: 'liveplanner:card-ready' });
    const gone = { type: 'liveplanner:card-gone', v: 1, cardId: 'c', reason: 'no-access' };
    expect(parseWorkbenchMessage(gone, 'to-workbench')).toEqual(gone);
    const acted = { type: 'liveplanner:card-acted', v: 1, cardId: 'c', verb: 'resolve' };
    expect(parseWorkbenchMessage(acted, 'to-workbench')).toEqual(acted);
    const keys = { type: 'liveplanner:card-keys', v: 1, key: 'Enter' };
    expect(parseWorkbenchMessage(keys, 'to-workbench')).toEqual(keys);
    expect(
      parseWorkbenchMessage(
        { type: 'liveplanner:inbox-focus', v: 1, cardId: 'c', focus: { kind: 'card' } },
        'to-workbench',
      ),
    ).toEqual({ ignored: 'liveplanner:inbox-focus' });
  });

  it('refuses an answer with a value it does not know', () => {
    const bad: Record<string, unknown>[] = [
      { type: 'liveplanner:card-ready', v: 1, cardId: 'c', role: 'owner' },
      { type: 'liveplanner:card-gone', v: 1, cardId: 'c', reason: 'gone' },
      { type: 'liveplanner:card-acted', v: 1, cardId: '', verb: 'reply' },
      { type: 'liveplanner:card-acted', v: 1, cardId: 'c', verb: 'delete' },
      // R is the card's own key, never handed up.
      { type: 'liveplanner:card-keys', v: 1, key: 'r' },
    ];
    for (const m of bad)
      expect(parseWorkbenchMessage(m, 'to-workbench')).toEqual({ invalid: m['type'] });
  });
});
