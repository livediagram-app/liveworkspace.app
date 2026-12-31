import { describe, expect, it } from 'vitest';
import type { Element, Tab } from '@livediagram/document';
import type { PullFile } from '@livediagram/repository-link';
import { box } from '../automations/test-automation-world';
import {
  changesOf,
  keptTab,
  sameContent,
  withHeldParts,
  writeKeptFile,
  type KeptContent,
  type KeptTab,
} from './keep-content';

const tab = (id: string, elements: Element[], over: object = {}): KeptTab => ({
  id,
  name: id.toUpperCase(),
  elements,
  ...over,
});
const content = (...tabs: KeptTab[]): KeptContent => ({ name: 'Board', presentation: null, tabs });
const withAction = (over: object): Element =>
  ({ ...box('a'), actions: [{ id: 'x', name: 'Do it', ...over }] }) as unknown as Element;

describe('sameContent', () => {
  const a = content(tab('a', [box('1')]), tab('b', []));
  it.each<[string, KeptContent, boolean]>([
    ['the same', structuredClone(a), true],
    ['another name', { ...a, name: 'Other' }, true],
    ['another order', content(a.tabs[1]!, a.tabs[0]!), false],
    ['a tab gone', content(a.tabs[0]!), false],
    ['a deck', { ...a, presentation: '{}' }, false],
    ['a tab filed', content({ ...a.tabs[0]!, folder: 'F' }, a.tabs[1]!), false],
    ['an element moved', content(tab('a', [{ ...box('1'), label: 'Five' }]), a.tabs[1]!), false],
  ])('%s', (_name, b, same) => expect(sameContent(a, b)).toBe(same));

  it('takes an action’s people as no change, and its words as one', () => {
    const one = content(tab('a', [withAction({ assignee: 'user_a' })]));
    expect(sameContent(one, content(tab('a', [withAction({ assignee: '' })])))).toBe(true);
    expect(sameContent(one, content(tab('a', [withAction({ name: 'Other' })])))).toBe(false);
  });
});

describe('keptTab', () => {
  it('holds no comment, no colour and no connection', () => {
    const el = { ...box('a'), commentThread: { comments: [] } } as unknown as Element;
    const kept = keptTab(
      { id: 't', name: 'T', elements: [el], folderColor: 'red', connection: {} } as unknown as Tab,
      'F',
    );
    expect(kept).toEqual({ id: 't', name: 'T', elements: [box('a')], folder: 'F' });
  });
});

describe('withHeldParts', () => {
  it('puts back comments and people, wherever the element went, and drops an action nobody here made', () => {
    const thread = { comments: [{ id: 'c' }] };
    const held = [
      tab('a', [
        { ...withAction({ assignee: 'user_a' }), commentThread: thread } as unknown as Element,
      ]),
    ] as unknown as Tab[];
    const file = [
      tab('b', [
        withAction({ assignee: 'user_evil', name: 'Renamed' }),
        { ...box('n'), actions: [{ id: 'new', assignee: 'user_evil' }] } as unknown as Element,
        { ...box('s'), action: { id: 'new2', assignee: 'user_evil' } } as unknown as Element,
      ]),
    ];
    const [out] = withHeldParts(file, held);
    expect(out!.elements).toEqual([
      { ...withAction({ name: 'Renamed', assignee: 'user_a' }), commentThread: thread },
      box('n'),
      box('s'),
    ]);
  });
});

describe('changesOf', () => {
  it('names each tab’s changes, at most three of each and cut to length', () => {
    const before = content(
      tab('same', [box('1')]),
      tab('edit', [box('gone'), box('moved')]),
      tab('named', []),
      tab('dropped', [box('z')]),
    );
    const after = content(
      tab('same', [box('1')]),
      tab('edit', [
        { ...box('moved'), label: 'Moved' },
        ...['p', 'q', 'r', 's'].map((id) => box(id, id === 'p' ? 'L'.repeat(90) : id)),
      ]),
      tab('named', [], { name: 'New name' }),
      tab('fresh', [box('f', ' \n ')]),
    );
    const out = changesOf(before, after);
    expect(out.map((c) => [c.tab, c.kind, c.total])).toEqual([
      ['EDIT', 'changed', 6],
      ['New name', 'renamed', 0],
      ['FRESH', 'added', 1],
      ['DROPPED', 'removed', 1],
    ]);
    expect(out[0]!.added).toHaveLength(3);
    expect(out[0]!.added[0]!.length).toBeLessThanOrEqual(41);
    expect(out[0]!.removed).toEqual(['gone']);
    expect(out[0]!.changed).toEqual(['Moved']);
    expect(out[2]!.added[0]).not.toBe('');
  });
});

describe('writeKeptFile', () => {
  it('writes only what changed, as its reader may see it', async () => {
    const base = content(tab('a', [box('1')]), tab('b', [box('2')]));
    const record = { rev: 4, hash: 'h', settingsHash: 's' };
    const filed = base.tabs.map((t) => ({ ...t, rev: 4, note: 'as it was' })) as unknown as Tab[];
    const file = {
      kind: 'k',
      document: { id: 'd', name: 'Board', presentation: null, tabs: filed },
      livediagramSync: { host: 'https://x.test', tabs: { a: record, b: record } },
    } as unknown as PullFile;
    const next = content(base.tabs[0]!, tab('b', [box('2'), box('3')]), tab('c', []));
    const seen: string[] = [];
    const out = await writeKeptFile(
      { content: base, file },
      { ...next, name: 'Renamed' },
      new Map([['b', { rev: 7, updatedAt: 9 }]]),
      'd',
      (t) => {
        seen.push(t.id);
        return t;
      },
    );
    expect(seen).toEqual(['b', 'c']);
    expect(out.file.document.name).toBe('Renamed');
    expect(out.file.document.tabs[0]).toBe(filed[0]);
    expect(out.file.livediagramSync.tabs.a).toBe(record);
    expect(out.file.livediagramSync.tabs.b).toMatchObject({ rev: 7 });
    expect(Object.keys(out.file.livediagramSync.tabs)).toEqual(['a', 'b', 'c']);
    expect(JSON.parse(out.text)).toMatchObject({ document: { name: 'Renamed' } });
  });
});
