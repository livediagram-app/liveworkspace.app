import { describe, expect, it } from 'vitest';
import { DRIVE_FOLDER_MIME } from '../constants';
import type { DriveFile } from '../server/drive-client';
import { planAdoption } from './adoption';
import { buildSnapshot } from './snapshot';
import type { DriveRow, MirrorFolder, MirrorItem, MirrorTrashed } from './types';

// The files an earlier connection made, recorded instead of made again (liveworkspace/docs/specs/005-drive/drive.md
// "Folders").

const ORIGIN = 'https://liveworkspace.test';
const T = Date.parse('2026-09-28T12:00:00Z');

function itemRow(over: Partial<DriveRow> = {}): DriveRow {
  return {
    kind: 'item',
    id: 'i1',
    app: 'livediagram',
    driveFileId: 'file-i1',
    name: 'Plan.livediagram',
    localName: 'Plan',
    parentId: 'root',
    trashed: false,
    md5: 'm1',
    headRevisionId: 'r1',
    mirroredUpdatedAt: T - 1000,
    contentWrittenAt: T - 1000,
    ...over,
  };
}

function folderRow(over: Partial<DriveRow> = {}): DriveRow {
  return itemRow({
    kind: 'folder',
    id: 'f1',
    app: null,
    driveFileId: 'file-f1',
    name: 'Work',
    localName: 'Work',
    md5: null,
    headRevisionId: null,
    mirroredUpdatedAt: null,
    contentWrittenAt: null,
    ...over,
  });
}

function file(over: Partial<DriveFile> = {}): DriveFile {
  return {
    id: 'file-i1',
    name: 'Plan.livediagram',
    mimeType: 'application/vnd.livediagram+json',
    parents: ['root'],
    trashed: false,
    appProperties: { lwItemId: 'i1', lwApp: 'livediagram', lwOrigin: ORIGIN },
    md5Checksum: 'm1',
    headRevisionId: 'r1',
    ownedByMe: true,
    ...over,
  };
}

function folderFile(over: Partial<DriveFile> = {}): DriveFile {
  return file({
    id: 'file-f1',
    name: 'Work',
    mimeType: DRIVE_FOLDER_MIME,
    appProperties: { lwFolderId: 'f1', lwOrigin: ORIGIN },
    md5Checksum: null,
    headRevisionId: null,
    ...over,
  });
}

const liveItem = (over: Partial<MirrorItem> = {}): MirrorItem => ({
  id: 'i1',
  app: 'livediagram',
  name: 'Plan',
  folderId: null,
  updatedAt: T - 60_000,
  createdAt: 0,
  ...over,
});

const WORK: MirrorFolder = { id: 'f1', name: 'Work', parentId: null, updatedAt: T - 60_000 };

function snap(
  opts: {
    items?: MirrorItem[];
    trash?: MirrorTrashed[];
    folders?: MirrorFolder[];
    rows?: DriveRow[];
  } = {},
) {
  return buildSnapshot({
    origin: ORIGIN,
    rootFolderId: 'root',
    items: opts.items ?? [liveItem()],
    folders: opts.folders ?? [WORK],
    trash: opts.trash ?? [],
    rows: opts.rows ?? [itemRow(), folderRow()],
  });
}

const inTrash = (): MirrorTrashed => ({
  id: 'i1',
  app: 'livediagram',
  name: 'Plan',
  trashedAt: T - 5000,
});

describe('planAdoption (a reconnect)', () => {
  it('adopts the one file of a known item, and known folders', () => {
    const { adopt, ambiguous } = planAdoption(
      [file({ id: 'other-file' }), folderFile()],
      snap({ rows: [] }),
    );
    expect(adopt.map((r) => [r.kind, r.id, r.app, r.driveFileId, r.localName])).toEqual([
      ['folder', 'f1', null, 'file-f1', 'Work'],
      ['item', 'i1', 'livediagram', 'other-file', 'Plan'],
    ]);
    expect(adopt[1]).toMatchObject({
      mirroredUpdatedAt: null,
      contentWrittenAt: null,
      md5: 'm1',
      parentId: 'root',
    });
    expect(ambiguous).toEqual([]);
  });

  it('adopts the file of an item in the Trash, under the item’s app', () => {
    const { adopt } = planAdoption(
      [file({ name: '.livediagram', trashed: true })],
      snap({ items: [], trash: [{ ...inTrash(), app: 'liveplanner', name: 'Kept' }], rows: [] }),
    );
    expect(adopt).toEqual([
      expect.objectContaining({
        kind: 'item',
        id: 'i1',
        app: 'liveplanner',
        localName: 'Kept',
        trashed: true,
      }),
    ]);
  });

  it('adopts neither of two files claiming one item: a copy is never the original', () => {
    const { adopt, ambiguous } = planAdoption(
      [file(), file({ id: 'file-copy', name: 'Copy of Plan.livediagram' })],
      snap({ rows: [] }),
    );
    expect(adopt).toEqual([]);
    expect(ambiguous).toEqual(['i1']);
  });

  it('skips files of items already recorded, unknown items, other environments and unknown folders', () => {
    expect(
      planAdoption(
        [
          file({ id: 'file-copy' }),
          file({ id: 'x', appProperties: { lwItemId: 'gone', lwOrigin: ORIGIN } }),
          file({ id: 'y', appProperties: { lwItemId: 'i1', lwOrigin: 'https://other.test' } }),
          file({ id: 'z', appProperties: { lwOrigin: ORIGIN } }),
          folderFile({
            id: 'file-f9',
            appProperties: { lwFolderId: 'f9', lwOrigin: ORIGIN },
            trashed: true,
          }),
          folderFile({ id: 'file-f1-copy' }),
        ],
        snap(),
      ),
    ).toEqual({ adopt: [], ambiguous: [] });
  });
});
