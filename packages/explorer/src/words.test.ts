import { APPS } from '@liveworkspace/index-client';
import { describe, expect, it } from 'vitest';
import { APP_LINES, createPlace, newFolderLine, newItemLine, scopeWords } from './words';

describe('scopeWords', () => {
  it('says pages for a knowledgebase and tabs everywhere else', () => {
    expect(scopeWords('liveknowledge').all).toBe('All Pages');
    expect(scopeWords('liveknowledge').many).toBe('Pages');
    expect(scopeWords('livediagram').all).toBe('All tabs');
    expect(scopeWords().many).toBe('Tabs');
  });
});

// Work Tracker 1678: the New menu's lines, by app and by place.
describe('the New menu’s lines', () => {
  it('gives every app a line', () => {
    for (const app of APPS) expect(APP_LINES[app]).toBeTruthy();
  });

  it('reads the place from the view', () => {
    expect(createPlace({ kind: 'all' })).toEqual({ shared: false, inFolder: false, folders: true });
    expect(createPlace({ kind: 'folder', id: 'f' })).toEqual({
      shared: false,
      inFolder: true,
      folders: true,
    });
    expect(createPlace({ kind: 'team', id: 't' })).toEqual({
      shared: true,
      inFolder: false,
      folders: true,
    });
    expect(createPlace({ kind: 'team', id: 't', folderId: 'f' }).inFolder).toBe(true);
    expect(createPlace({ kind: 'recent' }).folders).toBe(false);
    expect(createPlace({ kind: 'home' }).folders).toBe(false);
  });

  it('says what an app makes, or where it lands where that says more', () => {
    const mine = createPlace({ kind: 'all' });
    const team = createPlace({ kind: 'team', id: 't' });
    const recent = createPlace({ kind: 'recent' });
    expect(newItemLine('livedocuments', mine, false)).toBe('Decks, articles and infographics');
    expect(newItemLine('livedocuments', team, false)).toBe('Shared with everyone in the space');
    expect(newItemLine('livedesign', recent, false)).toBe('Saved to My Work');
    // One of every app's: its own line in every place, so the rows stay apart.
    expect(newItemLine('livedesign', team, true)).toBe('Graphics, photos and 3D');
    expect(newItemLine('livedesign', recent, true)).toBe('Graphics, photos and 3D');
  });

  it('says where a folder goes', () => {
    expect(newFolderLine(createPlace({ kind: 'folder', id: 'f' }))).toBe('Inside this folder');
    expect(newFolderLine(createPlace({ kind: 'team', id: 't', folderId: 'f' }))).toBe(
      'Inside this folder',
    );
    expect(newFolderLine(createPlace({ kind: 'team', id: 't' }))).toBe(
      'A folder everyone in the space sees',
    );
    expect(newFolderLine(createPlace({ kind: 'all' }))).toBe('Keep files together');
  });
});
