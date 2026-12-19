// The Files tab's count kept for the page (space.ts filesCountOf, moveFilesCount): one store per index client, as
// data/trash-count.ts keeps its counts, so two clients never share a count.
import { describe, expect, it } from 'vitest';
import { filesCountOf, moveFilesCount } from './space';

describe('the Files count kept for the page', () => {
  it('keeps each client’s counts apart', () => {
    const one = {};
    const two = {};
    expect(filesCountOf(one, { team: 't1' }, 4)).toBe(4);
    expect(filesCountOf(one, { team: 't1' }, null)).toBe(4);
    expect(filesCountOf(two, { team: 't1' }, null)).toBeNull();
    expect(filesCountOf(two, { team: null }, 9)).toBe(9);
    expect(filesCountOf(one, { team: null }, undefined)).toBeNull();
  });

  it('moves only the count its own client keeps, and takes the move back', () => {
    const one = {};
    const two = {};
    filesCountOf(one, { team: 't1' }, 2);
    filesCountOf(two, { team: 't1' }, 5);
    const undo = moveFilesCount(one, { teamId: 't1', folderId: null }, 1);
    expect(filesCountOf(one, { team: 't1' }, null)).toBe(3);
    expect(filesCountOf(two, { team: 't1' }, null)).toBe(5);
    undo();
    expect(filesCountOf(one, { team: 't1' }, null)).toBe(2);
    // A client that keeps no count for the space moves nothing.
    moveFilesCount({}, { teamId: 't1', folderId: null }, 1);
    expect(filesCountOf(two, { team: 't1' }, null)).toBe(5);
  });

  it('keeps that a root has no count to show, and moves nothing for it', () => {
    const one = {};
    expect(filesCountOf(one, { team: 't1' }, 'none')).toBe('none');
    expect(filesCountOf(one, { team: 't1' }, null)).toBe('none');
    const undo = moveFilesCount(one, { teamId: 't1', folderId: null }, 1);
    expect(filesCountOf(one, { team: 't1' }, undefined)).toBe('none');
    undo();
    expect(filesCountOf(one, { team: 't1' }, null)).toBe('none');
    // A count read later, below the cap, takes its place.
    expect(filesCountOf(one, { team: 't1' }, 7)).toBe(7);
  });
});
