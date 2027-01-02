// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { itemHref } from './explorer-host';

describe('where an item opens from livemanage', () => {
  it('opens a person here and another app’s item on its own site', () => {
    expect(itemHref({ id: 'p1', app: 'livemanage', kind: 'person', sharedVia: null })).toBe(
      '/person/p1',
    );
    expect(
      itemHref({ id: 'd1', app: 'livedocuments', kind: 'document', sharedVia: 'CODE' }),
    ).toMatch(/^https?:\/\/.+\/d1\?s=CODE$/);
  });

  it('opens an uploaded file at its own address on liveworkspace.app, never as a person', () => {
    const file = { id: 'f1', app: 'liveworkspace', kind: 'file' } as const;
    expect(itemHref({ ...file, sharedVia: null })).toMatch(/\/file\/f1$/);
    expect(itemHref({ ...file, sharedVia: 'CODE' })).toMatch(/\/file\/share\/CODE$/);
    expect(itemHref({ ...file, sharedVia: null })).not.toContain('/person/');
  });
});
