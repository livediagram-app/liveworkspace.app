import { describe, expect, it } from 'vitest';
import { parsePictureAddress, pictureItemParam, picturePath } from './picture-address';

// liveworkspace/docs/specs/006-media/media.md "The picture read is one contract in every app".
describe('parsePictureAddress', () => {
  it('reads a bare id', () => {
    expect(parsePictureAddress(' 3f9c2a1e-77ab ')).toEqual({
      imageId: '3f9c2a1e-77ab',
      itemId: null,
      origin: null,
    });
  });

  it('reads a link a read tool lists, with its item and host', () => {
    expect(parsePictureAddress('https://www.liveplanner.app/api/images/img-1?p=plan-a')).toEqual({
      imageId: 'img-1',
      itemId: 'plan-a',
      origin: 'https://www.liveplanner.app',
    });
    expect(parsePictureAddress('http://localhost:3201/api/images/img%2D2?d=doc-1')).toEqual({
      imageId: 'img-2',
      itemId: 'doc-1',
      origin: 'http://localhost:3201',
    });
  });

  it('reads a path alone, and a link without an item', () => {
    expect(parsePictureAddress('/api/images/img-1?d=doc-9')).toEqual({
      imageId: 'img-1',
      itemId: 'doc-9',
      origin: null,
    });
    expect(parsePictureAddress('https://www.livediagram.app/api/images/img-1')).toEqual({
      imageId: 'img-1',
      itemId: null,
      origin: 'https://www.livediagram.app',
    });
  });

  it('leaves out an item id past the routes’ cap', () => {
    expect(parsePictureAddress(`/api/images/img-1?p=${'x'.repeat(201)}`)?.itemId).toBeNull();
  });

  it('refuses anything that is not a picture’s address', () => {
    for (const input of [
      '',
      'two words',
      'x'.repeat(129),
      'https://www.liveplanner.app/plan/abc',
      'https://www.liveplanner.app/api/images/',
      'https://www.liveplanner.app/api/images/a/b',
      'https://www.liveplanner.app/api/images/%E0',
      'ftp://host/api/images/img-1',
      'http://[bad',
    ])
      expect(parsePictureAddress(input), input).toBeNull();
  });
});

describe('the picture route’s item', () => {
  it('is p on liveplanner and d on every other app', () => {
    expect(pictureItemParam('liveplanner.app')).toBe('p');
    expect(pictureItemParam('livediagram.app')).toBe('d');
    expect(pictureItemParam('liveknowledge.app')).toBe('d');
  });

  it('builds the route’s path, with the item or for the owner’s own picture', () => {
    expect(picturePath('img 1', 'p', 'plan/a')).toBe('/images/img%201?p=plan%2Fa');
    expect(picturePath('img-1', 'd', null)).toBe('/images/img-1');
  });
});
