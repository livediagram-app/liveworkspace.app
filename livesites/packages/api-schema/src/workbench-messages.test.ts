import { describe, expect, it } from 'vitest';
import { parseWorkbenchMessage, WORKBENCH_MESSAGE_TYPES } from './workbench-messages';

const TICKET = 'A'.repeat(21) + '_.' + '0f'.repeat(32);

describe('WORKBENCH_MESSAGE_TYPES', () => {
  it('holds the twelve types of the spec', () => {
    expect(WORKBENCH_MESSAGE_TYPES).toEqual([
      'livesites:hello',
      'livesites:hello-ack',
      'livesites:ready',
      'livesites:tab',
      'livesites:selection',
      'livesites:renew',
      'livesites:ticket',
      'livesites:reveal',
      'livesites:theme',
      'livesites:ended',
      'livesites:place',
      'livesites:open',
    ]);
  });
});

// @liveworkspace/api-schema tests the parser itself (workbench-messages.test.ts); here, this product's own names, and
// the bounds its workbench binds.
describe('parseWorkbenchMessage', () => {
  it('reads this product’s item, and its bounds', () => {
    const selection = {
      type: 'livesites:selection',
      v: 1,
      siteId: 'doc-1',
      siteName: 'Home screen',
      tabId: 't1',
      rev: 41,
      count: 0,
      reference: '[livesites] "Home screen"',
    };
    expect(parseWorkbenchMessage(selection, 'to-workbench')).toEqual(selection);
    const place = {
      type: 'livesites:place',
      v: 1,
      view: 'folder',
      folderId: 'f1',
      folderName: 'Minigames',
      siteCount: 0,
      siteId: null,
      siteName: null,
      tabId: null,
      tabName: null,
      role: 'edit',
    };
    expect(parseWorkbenchMessage(place, 'to-workbench')).toEqual(place);
    const open = { type: 'livesites:open', v: 1, to: { siteId: 'doc-1', tabId: 't1' } };
    expect(parseWorkbenchMessage(open, 'to-page')).toEqual(open);
    const ticket = { type: 'livesites:ticket', v: 1, ticket: TICKET };
    expect(parseWorkbenchMessage(ticket, 'to-page')).toEqual(ticket);
    expect(parseWorkbenchMessage({ ...ticket, ticket: 'short' }, 'to-page')).toEqual({
      invalid: ticket.type,
    });
    const refs = (n: number) => ({ type: 'livesites:reveal', v: 1, refs: Array(n).fill('a') });
    expect(parseWorkbenchMessage(refs(20), 'to-page')).toEqual(refs(20));
    expect(parseWorkbenchMessage(refs(21), 'to-page')).toEqual({ invalid: 'livesites:reveal' });
    const hello = (name: string) => ({ type: 'livesites:hello-ack', v: 1, name });
    expect(parseWorkbenchMessage(hello('  Acme Editor '), 'to-page')).toEqual(hello('Acme Editor'));
    expect(parseWorkbenchMessage(hello('x'.repeat(41)), 'to-page')).toEqual({
      invalid: 'livesites:hello-ack',
    });
  });
});
