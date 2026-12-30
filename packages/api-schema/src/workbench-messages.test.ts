import { describe, expect, it } from 'vitest';
import {
  createWorkbenchMessageParser,
  isWorkbenchId,
  workbenchMessageTypes,
  type WorkbenchMessageDirection,
} from './workbench-messages';

const TICKET = 'A'.repeat(21) + '_.' + '0f'.repeat(32);

const parseWorkbenchMessage = createWorkbenchMessageParser({
  app: 'livetest',
  item: 'item',
  ticketPattern: /^[A-Za-z0-9_-]{22}\.[0-9a-f]{64}$/,
  maxRefs: 20,
  normaliseName: (name) => {
    const kept = typeof name === 'string' ? name.trim() : '';
    return kept && kept.length <= 40 ? kept : null;
  },
});

describe('workbenchMessageTypes', () => {
  it('holds the twelve types of the spec', () => {
    expect(workbenchMessageTypes('livetest')).toEqual([
      'livetest:hello',
      'livetest:hello-ack',
      'livetest:ready',
      'livetest:tab',
      'livetest:selection',
      'livetest:renew',
      'livetest:ticket',
      'livetest:reveal',
      'livetest:theme',
      'livetest:ended',
      'livetest:place',
      'livetest:open',
    ]);
  });
});

describe('parseWorkbenchMessage', () => {
  const valid: [WorkbenchMessageDirection, Record<string, unknown>][] = [
    ['to-workbench', { type: 'livetest:hello', v: 1 }],
    [
      'to-workbench',
      {
        type: 'livetest:ready',
        v: 1,
        itemId: 'doc-1',
        itemName: 'Home screen',
        tabId: 't1',
        tabName: 'Overview',
        role: 'edit',
      },
    ],
    ['to-workbench', { type: 'livetest:tab', v: 1, tabId: 't1', tabName: 'Overview' }],
    [
      'to-workbench',
      {
        type: 'livetest:selection',
        v: 1,
        itemId: 'doc-1',
        itemName: 'Home screen',
        tabId: 't1',
        rev: 41,
        count: 0,
        reference: '[livetest] "Home screen"',
      },
    ],
    ['to-workbench', { type: 'livetest:renew', v: 1 }],
    ['to-workbench', { type: 'livetest:ended', v: 1, reason: 'revoked' }],
    ['to-page', { type: 'livetest:ticket', v: 1, ticket: TICKET }],
    ['to-page', { type: 'livetest:reveal', v: 1, refs: ['146b', 'e4a8'] }],
    ['to-page', { type: 'livetest:theme', v: 1, colourScheme: 'dark' }],
  ];

  it.each(valid)('accepts a valid message travelling %s: %o', (direction, data) => {
    expect(parseWorkbenchMessage(data, direction)).toEqual(data);
  });

  it('accepts a hello-ack and trims its name', () => {
    expect(
      parseWorkbenchMessage(
        { type: 'livetest:hello-ack', v: 1, name: '  Acme Editor ' },
        'to-page',
      ),
    ).toEqual({ type: 'livetest:hello-ack', v: 1, name: 'Acme Editor' });
  });

  it.each([
    ['an unknown type', { type: 'livetest:dance', v: 1 }, 'livetest:dance'],
    ['another version', { type: 'livetest:theme', v: 2, colourScheme: 'dark' }, 'livetest:theme'],
    ['a page message sent to the page', { type: 'livetest:renew', v: 1 }, 'livetest:renew'],
    ['a message with no type', { v: 1 }, 'undefined'],
    ['a string', 'hello', 'undefined'],
    ['null', null, 'undefined'],
  ])('ignores %s', (_label, data, type) => {
    expect(parseWorkbenchMessage(data, 'to-page')).toEqual({ ignored: type });
  });

  it('bounds the logged type of an ignored message', () => {
    const parsed = parseWorkbenchMessage({ type: 'x'.repeat(200), v: 1 }, 'to-page');
    expect(parsed).toEqual({ ignored: 'x'.repeat(64) });
  });

  it.each([
    ['a hello-ack with no name', { type: 'livetest:hello-ack', v: 1 }],
    ['a hello-ack with a blank name', { type: 'livetest:hello-ack', v: 1, name: '   ' }],
    [
      'a hello-ack with an overlong name',
      { type: 'livetest:hello-ack', v: 1, name: 'x'.repeat(41) },
    ],
    ['a ticket of the wrong shape', { type: 'livetest:ticket', v: 1, ticket: 'short' }],
    ['a ticket that is not a string', { type: 'livetest:ticket', v: 1, ticket: 42 }],
    ['a reveal with no refs', { type: 'livetest:reveal', v: 1, refs: [] }],
    ['a reveal with too many refs', { type: 'livetest:reveal', v: 1, refs: Array(21).fill('a') }],
    ['a reveal with an empty ref', { type: 'livetest:reveal', v: 1, refs: [''] }],
    ['a reveal with an overlong ref', { type: 'livetest:reveal', v: 1, refs: ['x'.repeat(65)] }],
    ['a reveal whose refs are not a list', { type: 'livetest:reveal', v: 1, refs: 'a' }],
    ['a reveal with a ref that is not a string', { type: 'livetest:reveal', v: 1, refs: [1] }],
    ['a theme of another scheme', { type: 'livetest:theme', v: 1, colourScheme: 'sepia' }],
  ])('names %s invalid', (_label, data) => {
    expect(parseWorkbenchMessage(data, 'to-page')).toEqual({ invalid: data.type });
  });

  it.each([
    [
      'a ready with an unknown role',
      {
        type: 'livetest:ready',
        v: 1,
        itemId: 'd',
        itemName: 'n',
        tabId: 't',
        tabName: 'n',
        role: 'admin',
      },
    ],
    [
      'a ready missing its tab',
      { type: 'livetest:ready', v: 1, itemId: 'd', itemName: 'n', role: 'view' },
    ],
    ['a tab missing its name', { type: 'livetest:tab', v: 1, tabId: 't' }],
    [
      'a selection with a fractional rev',
      {
        type: 'livetest:selection',
        v: 1,
        itemId: 'd',
        itemName: 'n',
        tabId: 't',
        rev: 1.5,
        count: 0,
        reference: 'r',
      },
    ],
    [
      'a selection with a negative count',
      {
        type: 'livetest:selection',
        v: 1,
        itemId: 'd',
        itemName: 'n',
        tabId: 't',
        rev: 1,
        count: -1,
        reference: 'r',
      },
    ],
    [
      'a selection with no reference',
      {
        type: 'livetest:selection',
        v: 1,
        itemId: 'd',
        itemName: 'n',
        tabId: 't',
        rev: 1,
        count: 0,
      },
    ],
    ['an ended with another reason', { type: 'livetest:ended', v: 1, reason: 'bored' }],
  ])('names %s invalid at the workbench', (_label, data) => {
    expect(parseWorkbenchMessage(data, 'to-workbench')).toEqual({ invalid: data.type });
  });
});

describe('parseWorkbenchMessage, workspace scope', () => {
  const place = {
    type: 'livetest:place',
    v: 1,
    view: 'folder',
    folderId: 'f1',
    folderName: 'Minigames',
    itemCount: 0,
    itemId: null,
    itemName: null,
    tabId: null,
    tabName: null,
    role: 'edit',
  };

  it.each([
    ['to-workbench', { type: 'livetest:ready', v: 1, scope: 'workspace', role: 'view' }],
    ['to-workbench', place],
    [
      'to-workbench',
      {
        ...place,
        view: 'item',
        itemCount: null,
        itemId: 'doc-1',
        itemName: 'Home screen',
        tabId: 't1',
        tabName: 'Overview',
      },
    ],
    ['to-page', { type: 'livetest:open', v: 1, to: { view: 'home' } }],
    ['to-page', { type: 'livetest:open', v: 1, to: { folderId: 'f1' } }],
    ['to-page', { type: 'livetest:open', v: 1, to: { itemId: 'doc-1' } }],
    ['to-page', { type: 'livetest:open', v: 1, to: { itemId: 'doc-1', tabId: 't1' } }],
  ] as const)('accepts a valid message travelling %s: %o', (direction, data) => {
    expect(parseWorkbenchMessage(data, direction)).toEqual(data);
  });

  it.each([
    [
      'a workspace ready with an unknown role',
      { type: 'livetest:ready', v: 1, scope: 'workspace', role: 'admin' },
    ],
    ['a ready of another scope', { type: 'livetest:ready', v: 1, scope: 'galaxy', role: 'edit' }],
    ['a place with no view', { ...place, view: '' }],
    ['a place with a fractional count', { ...place, itemCount: 1.5 }],
    ['a place with a numeric folder', { ...place, folderId: 7 }],
    ['a place missing its role', { ...place, role: undefined }],
  ])('names %s invalid at the workbench', (_label, data) => {
    expect(parseWorkbenchMessage(data, 'to-workbench')).toEqual({ invalid: data.type });
  });

  it.each([
    ['an open with no target', { type: 'livetest:open', v: 1 }],
    ['an open to another view', { type: 'livetest:open', v: 1, to: { view: 'recent' } }],
    ['an open to an empty folder id', { type: 'livetest:open', v: 1, to: { folderId: '' } }],
    [
      'an open to an overlong item id',
      { type: 'livetest:open', v: 1, to: { itemId: 'x'.repeat(65) } },
    ],
    [
      'an open to a tab that is not a string',
      { type: 'livetest:open', v: 1, to: { itemId: 'd', tabId: 4 } },
    ],
  ])('names %s invalid at the page', (_label, data) => {
    expect(parseWorkbenchMessage(data, 'to-page')).toEqual({ invalid: data.type });
  });
});

describe('the messages only one product has', () => {
  const parse = createWorkbenchMessageParser({
    app: 'livetest',
    item: 'item',
    ticketPattern: /^$/,
    maxRefs: 1,
    normaliseName: () => null,
    toPage: { poke: (m) => (isWorkbenchId(m.at) ? { at: m.at } : null) },
    toWorkbench: { poked: () => ({}) },
  });

  it('are read on their own side, with only the fields they keep', () => {
    expect(parse({ type: 'livetest:poke', v: 1, at: 'a', extra: 1 }, 'to-page')).toEqual({
      type: 'livetest:poke',
      v: 1,
      at: 'a',
    });
    expect(parse({ type: 'livetest:poke', v: 1, at: '' }, 'to-page')).toEqual({
      invalid: 'livetest:poke',
    });
    expect(parse({ type: 'livetest:poked', v: 1 }, 'to-page')).toEqual({
      ignored: 'livetest:poked',
    });
    expect(parse({ type: 'livetest:poked', v: 1 }, 'to-workbench')).toEqual({
      type: 'livetest:poked',
      v: 1,
    });
  });

  it('ignores another product’s message, and an inherited name', () => {
    expect(parse({ type: 'othertest:hello', v: 1 }, 'to-workbench')).toEqual({
      ignored: 'othertest:hello',
    });
    expect(parse({ type: 'livetest:constructor', v: 1 }, 'to-page')).toEqual({
      ignored: 'livetest:constructor',
    });
  });
});
