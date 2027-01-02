// The viewer's lists, a file's address, and which place a drag from the computer is over.
import { describe, expect, it, vi } from 'vitest';
import { makeItem } from '../test/fakeItems';
import { createFileDropStore } from './drop-store';
import { asAppItem, fileHref, fileShareHref, filesOfSpaceView, hrefOf, linkHref } from './href';
import { createShownLists } from './shown-lists';

const file = makeItem(1, { app: 'liveworkspace', kind: 'file', title: 'Plan.pdf' });
const plan = makeItem(2);

describe('the lists on screen', () => {
  it('walks the list drawn in order first, else the one noted last', () => {
    const lists = createShownLists();
    const heard = vi.fn();
    lists.subscribe(heard);
    const early = [file];
    const late = [file, makeItem(3)];
    const ranked = [makeItem(3), file];
    lists.note(early, false);
    lists.note(late, false);
    expect(lists.holding(file.id)).toBe(late);
    const forget = lists.note(ranked, true);
    lists.note([file], false);
    expect(lists.holding(file.id)).toBe(ranked);
    forget();
    expect(lists.holding(file.id)).not.toBe(ranked);
    expect(lists.holding('nobody')).toBeNull();
    expect(heard).toHaveBeenCalledTimes(5);
    expect(lists.version()).toBe(5);
  });
});

describe('the place files are over', () => {
  it('tells its listeners only when it changes', () => {
    const store = createFileDropStore();
    const heard = vi.fn();
    const off = store.subscribe(heard);
    store.set('a');
    store.set('a');
    expect(store.over()).toBe('a');
    off();
    store.set(null);
    expect(heard).toHaveBeenCalledTimes(1);
  });
});

describe('a file’s address', () => {
  const itemHref = vi.fn(() => '/app');
  const shareUrl = vi.fn(() => '/app-share');
  const link = { code: 'abc' } as never;

  it('is liveworkspace.app’s, by its link for somebody who came through one', () => {
    expect(new URL(fileHref(file)).pathname).toBe(`/file/${file.id}`);
    expect(new URL(fileHref({ ...file, sharedVia: 'xyz' })).pathname).toBe('/file/share/xyz');
    expect(new URL(fileShareHref('abc')).pathname).toBe('/file/share/abc');
  });

  it('never asks the app for a file, and always asks it for its own items', () => {
    expect(asAppItem(file)).toBeNull();
    expect(asAppItem(plan)).toMatchObject({ app: 'liveplanner' });
    expect(new URL(hrefOf(file, itemHref)).pathname).toBe(`/file/${file.id}`);
    expect(new URL(linkHref(link, file, shareUrl)).pathname).toBe('/file/share/abc');
    expect(itemHref).not.toHaveBeenCalled();
    expect(shareUrl).not.toHaveBeenCalled();
    expect(hrefOf(plan, itemHref)).toBe('/app');
    expect(linkHref(link, plan, shareUrl)).toBe('/app-share');
  });

  it('finds a space’s files: the team’s own list, or everything of the person’s', () => {
    expect(filesOfSpaceView('t1')).toMatchObject({ kind: 'team', id: 't1', tab: 'files' });
    expect(filesOfSpaceView(null)).toMatchObject({ kind: 'all' });
  });
});
