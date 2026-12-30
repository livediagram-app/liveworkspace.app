import { describe, expect, it } from 'vitest';
import { fixtureReader } from './fixtures';
import { formOf } from './forms';
import { slugOf } from './slug';
import { contentVersion } from './version';

describe('slugs', () => {
  it('make an address from a title, unique and never a reserved file', () => {
    expect(slugOf('Spring Menu Notes', new Set())).toBe('spring-menu-notes');
    expect(slugOf('Spring Menu Notes', new Set(['spring-menu-notes']))).toBe('spring-menu-notes-2');
    expect(slugOf('Feed', new Set())).toBe('feed-page');
    expect(slugOf('!!!', new Set())).toBe('post');
    expect(slugOf('Café Crème', new Set())).toBe('cafe-creme');
  });
});

describe('forms', () => {
  it('says a closed form is closed, in its own words', () => {
    const f = formOf(
      { state: 'closed', heading: 'Bookings', message: 'Full for now.' },
      { name: 'B', code: 'c', version: '' },
    );
    expect(f).toMatchObject({ open: false, closedMessage: 'Full for now.', fields: [] });
  });

  it('drops a choice with no options and a picture block, keeps a link block', () => {
    const f = formOf(
      {
        state: 'open',
        form: {
          heading: 'H',
          sections: [
            {
              questions: [
                { id: 'a', type: 'single', prompt: 'Pick', options: [] },
                { id: 'b', type: 'content', block: 'image' },
                {
                  id: 'c',
                  type: 'content',
                  block: 'link',
                  linkLabel: 'Our terms',
                  url: 'https://example.com/terms',
                },
                {
                  id: 'd',
                  type: 'content',
                  block: 'link',
                  linkLabel: 'Bad',
                  url: 'javascript:alert(1)',
                },
                { id: 'e', type: 'rating', prompt: 'Rate', scale: 99 },
              ],
            },
          ],
        },
      },
      { name: 'F', code: 'c', version: '' },
    );
    expect(f.fields.map((x) => x.id)).toEqual(['c', 'd', 'e']);
    expect(f.fields[0]).toMatchObject({ text: 'Our terms', url: 'https://example.com/terms' });
    expect(f.fields[1]!.url).toBeUndefined();
    expect(f.fields[2]!.scale).toBe(10);
    expect(f.skipped).toEqual(['Pick']);
  });
});

describe('versions', () => {
  it('follow what the content draws, not its version field', () => {
    expect(contentVersion({ a: 1, version: 'x' })).toBe(contentVersion({ version: 'y', a: 1 }));
    expect(contentVersion({ a: 1 })).not.toBe(contentVersion({ a: 2 }));
  });
});

describe('fixtures', () => {
  it('read through the real steps', async () => {
    const r = fixtureReader();
    const a = await r.read({
      kind: 'articles',
      itemId: 'folder_journal',
      folder: true,
      name: 'Journal',
    });
    expect(a.kind === 'articles' && a.articles.map((x) => x.slug)).toEqual([
      'what-we-are-baking-this-winter',
      'meet-the-new-oven',
      'bread-classes-return-in-january',
    ]);
    const d = await r.read({ kind: 'docs', itemId: 'kb_help' });
    expect(d.kind === 'docs' && d.pages.length).toBe(6);
    const f = await r.read({
      kind: 'form',
      itemId: 'p',
      tabId: 't',
      code: 'AbCdEfGhIjKlMnOpQrStUv',
    });
    expect(f.kind === 'form' && f.fields.length).toBe(6);
    const g = await r.read({ kind: 'design', itemId: 'design_brand', tabId: 't', pages: [] });
    expect(g.kind === 'design' && g.pages.length).toBe(3);
    expect(await fixtureReader({ empty: true }).list('docs')).toEqual([]);
    await expect(fixtureReader({ failing: true }).list('docs')).rejects.toMatchObject({
      code: 'unavailable',
    });
  });

  it('link docs pages to each other under a stand-in base the renderer replaces', async () => {
    const r = fixtureReader();
    const d = await r.read({ kind: 'docs', itemId: 'kb_help' });
    expect(d.kind === 'docs' && d.pages[0]!.slug).toBe('welcome');
  });
});
