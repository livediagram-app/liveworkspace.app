import { describe, expect, it } from 'vitest';
import { FILE_NAME_MAX } from '@liveworkspace/files';
import { firstFieldIssue } from '@liveworkspace/model-core/validate-primitives';
import {
  isLinkedFile,
  isLinkedPicture,
  LINKED_FILE_CHECK,
  LINKED_FILE_NAME_MAX,
  linkedFileArticleSize,
  linkedFileFact,
  linkedFileHrefKey,
  linkedFileIn,
  linkedFileOf,
  linkedFilePageScale,
  linkedFilesIn,
  linkedFileSize,
  NO_LINKED_FILE,
  replaceLinkedFile,
  withLinkedFile,
  type LinkedFile,
} from './linked-file';

const photo: LinkedFile = {
  id: '5f0c6b1e-0000-4000-8000-000000000001',
  name: 'Roof Frame West.jpg',
  group: 'image',
  width: 4032,
  height: 3024,
  size: 3_400_000,
};
const contract: LinkedFile = { id: 'file_1', name: 'Contract.pdf', group: 'pdf', pages: 14 };
const image = {
  id: 'el',
  type: 'image' as const,
  x: 10,
  y: 20,
  width: 300,
  height: 200,
  imageId: null as string | null,
};

describe('a linked file as it is stored', () => {
  it('holds an id, a name, a group and whole numbers', () => {
    expect(isLinkedFile(photo)).toBe(true);
    expect(isLinkedFile(contract)).toBe(true);
    expect(isLinkedFile({ ...contract, size: 0 })).toBe(true);
    expect(isLinkedFile({ ...contract, id: NO_LINKED_FILE })).toBe(true);
    expect(LINKED_FILE_NAME_MAX).toBe(FILE_NAME_MAX);
  });

  it('takes a name for what it is, words', () => {
    expect(isLinkedFile({ ...contract, name: 'javascript:alert(1)' })).toBe(true);
    expect(isLinkedFile({ ...contract, name: '<img src=x onerror=alert(1)>' })).toBe(true);
  });

  it.each([
    ['nothing', null],
    ['a string', 'file_1'],
    ['a list', [contract]],
    ['an id with slashes', { ...contract, id: '../../secret' }],
    ['an address for an id', { ...contract, id: 'https://evil.example/x' }],
    ['an empty id', { ...contract, id: '' }],
    ['an endless id', { ...contract, id: 'a'.repeat(65) }],
    ['a number for an id', { ...contract, id: 7 }],
    ['an endless name', { ...contract, name: 'x'.repeat(201) }],
    ['an empty name', { ...contract, name: '' }],
    ['an object for a name', { ...contract, name: { toString: 'x' } }],
    ['a group of its own', { ...contract, group: 'script' }],
    ['a width in words', { ...photo, width: '4032' }],
    ['no width at all', { ...photo, width: Number.NaN }],
    ['an endless width', { ...photo, width: Number.POSITIVE_INFINITY }],
    ['a width below nothing', { ...photo, width: -1 }],
    ['half a page', { ...contract, pages: 1.5 }],
    ['an address beside it', { ...contract, url: 'https://media.example/signed' }],
    ['a borrowed key', { ...contract, toString: 4 }],
  ])('refuses %s', (_, value) => {
    expect(isLinkedFile(value)).toBe(false);
    expect(firstFieldIssue({ linkedFile: value }, [LINKED_FILE_CHECK])?.field).toBe('linkedFile');
  });

  it('is made from what the Explorer says, and nothing it could not store', () => {
    expect(linkedFileOf({ ...photo, width: 4032.4, height: Number.NaN })).toEqual({
      id: photo.id,
      name: photo.name,
      group: 'image',
      width: 4032,
      size: 3_400_000,
    });
    expect(linkedFileOf({ id: 'a', name: 'n'.repeat(400), group: 'other' })?.name).toHaveLength(
      200,
    );
    expect(linkedFileOf({ id: 'a', name: '', group: 'other' })?.name).toBe('File');
    expect(linkedFileOf({ id: 'a/b', name: 'x', group: 'other' })).toBeNull();
  });
});

describe('the files a tab shows', () => {
  it('reads an image element alone, and each file once', () => {
    const shown = { ...image, linkedFile: photo };
    expect(linkedFileIn(shown)).toBe(photo);
    expect(linkedFileIn(image)).toBeNull();
    expect(linkedFileIn({ ...shown, type: 'shape' })).toBeNull();
    expect(linkedFileIn({ ...shown, linkedFile: { id: 'x' } })).toBeNull();
    expect(
      linkedFilesIn([
        shown,
        shown,
        { ...image, linkedFile: contract },
        { ...image, linkedFile: { ...photo, id: NO_LINKED_FILE } },
      ]),
    ).toEqual([photo, contract]);
    expect(linkedFileHrefKey('a')).toBe('file:a');
    expect(isLinkedPicture(photo)).toBe(true);
    expect(isLinkedPicture(contract)).toBe(false);
  });
});

describe('the one fact', () => {
  it.each<[Omit<LinkedFile, 'id' | 'name'>, string]>([
    [{ group: 'pdf', pages: 14, size: 9 }, '14 pages'],
    [{ group: 'pdf', pages: 1 }, '1 page'],
    [{ group: 'pdf', pages: 1200 }, '1,200 pages'],
    [{ group: 'video', durationMs: 102_000, width: 4, height: 3 }, '1:42'],
    [{ group: 'image', width: 4032, height: 3024 }, '4032 × 3024'],
    [{ group: 'other', size: 88_064 }, '86 KB'],
    [{ group: 'other' }, ''],
  ])('of %j is %s', (file, said) => expect(linkedFileFact(file)).toBe(said));
});

describe('the size it lands at', () => {
  it('keeps a photo’s own shape, never enlarged', () => {
    expect(linkedFileSize(photo)).toEqual({ width: 320, height: 240 });
    expect(linkedFileSize({ group: 'image', width: 3000, height: 4000 })).toEqual({
      width: 300,
      height: 400,
    });
    expect(linkedFileSize({ group: 'image', width: 200, height: 100 })).toEqual({
      width: 200,
      height: 100,
    });
    expect(linkedFileSize({ group: 'image', width: 9000, height: 10 })).toEqual({
      width: 320,
      height: 48,
    });
    expect(linkedFileSize({ group: 'image' })).toEqual({ width: 320, height: 240 });
  });
  it('gives each other kind its frame', () => {
    expect(linkedFileSize(contract)).toEqual({ width: 300, height: 380 });
    expect(linkedFileSize({ group: 'video', width: 1920, height: 1080 })).toEqual({
      width: 320,
      height: 208,
    });
    expect(linkedFileSize({ group: 'video', width: 1080, height: 1920 }).width).toBe(225);
    expect(linkedFileSize({ group: 'other' })).toEqual({ width: 300, height: 220 });
    expect(linkedFileSize({ group: 'other' }, 2)).toEqual({ width: 600, height: 440 });
  });
  it('lands larger on a page that is read from further off', () => {
    expect(linkedFilePageScale(800)).toBe(1);
    expect(linkedFilePageScale(1600)).toBe(2);
    expect(linkedFilePageScale(90_000)).toBe(3);
    expect(linkedFilePageScale(10)).toBe(0.4);
  });
  it('fills an article’s column with a photo, and keeps a frame narrower', () => {
    expect(linkedFileArticleSize(photo, 600)).toEqual({ width: 600, height: 450 });
    expect(linkedFileArticleSize(contract, 600)).toEqual({ width: 420, height: 300 });
    expect(linkedFileArticleSize(contract, 300)).toEqual({ width: 300, height: 300 });
  });
});

describe('putting one on an element', () => {
  const dressed = {
    ...image,
    imageId: 'img_1',
    naturalWidth: 8,
    naturalHeight: 6,
    alt: 'A cat',
    credit: { creator: 'Someone' },
    crop: { x: 0, y: 0, w: 1, h: 1 },
    originalImageId: 'img_0',
    opacity: 0.5,
  };
  it('lets go of everything that described the old picture, and keeps the look', () => {
    expect(withLinkedFile(dressed, photo)).toEqual({
      ...image,
      imageId: null,
      opacity: 0.5,
      linkedFile: photo,
      aspectLocked: true,
      naturalWidth: 4032,
      naturalHeight: 3024,
    });
    expect(withLinkedFile(dressed, contract)).toMatchObject({ aspectLocked: false });
    expect(withLinkedFile(dressed, contract)).not.toHaveProperty('naturalWidth');
  });
  it('replaces at the same place and width', () => {
    expect(replaceLinkedFile(image, photo)).toMatchObject({
      x: 10,
      y: 20,
      width: 300,
      height: 225,
    });
    expect(replaceLinkedFile(image, contract)).toMatchObject({ width: 300, height: 200 });
    expect(replaceLinkedFile({ ...image, height: 20 }, contract).height).toBe(112);
  });
});
