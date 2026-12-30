import { describe, expect, it } from 'vitest';
import { parseWorkbenchMessage, WORKBENCH_MESSAGE_TYPES } from './workbench-messages';

const TICKET = 'A'.repeat(21) + '_.' + '0f'.repeat(32);

describe('WORKBENCH_MESSAGE_TYPES', () => {
  it('holds the twelve types of the spec', () => {
    expect(WORKBENCH_MESSAGE_TYPES).toEqual([
      'liveknowledge:hello',
      'liveknowledge:hello-ack',
      'liveknowledge:ready',
      'liveknowledge:tab',
      'liveknowledge:selection',
      'liveknowledge:renew',
      'liveknowledge:ticket',
      'liveknowledge:reveal',
      'liveknowledge:theme',
      'liveknowledge:ended',
      'liveknowledge:place',
      'liveknowledge:open',
    ]);
  });
});

// @liveworkspace/api-schema tests the parser itself (workbench-messages.test.ts); here, this product's own names, and
// the bounds its workbench binds.
describe('parseWorkbenchMessage', () => {
  it('reads this product’s item, and its bounds', () => {
    const selection = {
      type: 'liveknowledge:selection',
      v: 1,
      documentId: 'doc-1',
      documentName: 'Home screen',
      tabId: 't1',
      rev: 41,
      count: 0,
      reference: '[liveknowledge] "Home screen"',
    };
    expect(parseWorkbenchMessage(selection, 'to-workbench')).toEqual(selection);
    const place = {
      type: 'liveknowledge:place',
      v: 1,
      view: 'folder',
      folderId: 'f1',
      folderName: 'Minigames',
      documentCount: 0,
      documentId: null,
      documentName: null,
      tabId: null,
      tabName: null,
      role: 'edit',
    };
    expect(parseWorkbenchMessage(place, 'to-workbench')).toEqual(place);
    const open = { type: 'liveknowledge:open', v: 1, to: { documentId: 'doc-1', tabId: 't1' } };
    expect(parseWorkbenchMessage(open, 'to-page')).toEqual(open);
    const ticket = { type: 'liveknowledge:ticket', v: 1, ticket: TICKET };
    expect(parseWorkbenchMessage(ticket, 'to-page')).toEqual(ticket);
    expect(parseWorkbenchMessage({ ...ticket, ticket: 'short' }, 'to-page')).toEqual({
      invalid: ticket.type,
    });
    const refs = (n: number) => ({ type: 'liveknowledge:reveal', v: 1, refs: Array(n).fill('a') });
    expect(parseWorkbenchMessage(refs(20), 'to-page')).toEqual(refs(20));
    expect(parseWorkbenchMessage(refs(21), 'to-page')).toEqual({ invalid: 'liveknowledge:reveal' });
    const hello = (name: string) => ({ type: 'liveknowledge:hello-ack', v: 1, name });
    expect(parseWorkbenchMessage(hello('  Acme Editor '), 'to-page')).toEqual(hello('Acme Editor'));
    expect(parseWorkbenchMessage(hello('x'.repeat(41)), 'to-page')).toEqual({
      invalid: 'liveknowledge:hello-ack',
    });
  });
});
