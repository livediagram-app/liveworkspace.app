import { describe, expect, it } from 'vitest';
import { contextOf, fakeApi } from '../testing/fake-api';
import { ICON_SEARCH_MAX_LIMIT, iconSearch, templateLs, templateView } from './catalogues';

describe('template ls and view', () => {
  it('lists kind, title and category, and shows one as the api outlines it', async () => {
    const api = fakeApi({
      '/templates': {
        categories: [],
        templates: [
          {
            kind: 'wireframe-portfolio',
            title: 'Portfolio',
            description: 'd',
            category: 'portfolio',
          },
        ],
      },
      '/templates/wireframe-portfolio': { text: 'tab wireframe-portfolio "Portfolio"' },
    });
    const ls = await templateLs.run!(contextOf(api), {});
    expect(templateLs.text!(ls)).toEqual(['wireframe-portfolio  "Portfolio"  portfolio']);
    expect(templateLs.quiet!(ls)).toEqual(['wireframe-portfolio']);
    const view = await templateView.run!(contextOf(api), { kind: 'wireframe-portfolio' });
    expect(templateView.text!(view)).toEqual(['tab wireframe-portfolio "Portfolio"']);
  });
});

describe('icon search', () => {
  it('asks with the query and limit, and says when more matched or none did', async () => {
    const api = fakeApi({
      '/icons?query=message+queue&limit=1': {
        icons: [{ id: 'queue', label: 'Queue', set: 'line' }],
        more: 3,
      },
      '/icons?query=zz&limit=20': { icons: [], more: 0 },
    });
    const hit = await iconSearch.run!(
      contextOf(api),
      iconSearch.input.parse({ text: 'message queue', limit: '1' }),
    );
    expect(iconSearch.text!(hit)).toEqual([
      'queue  "Queue"  line',
      '… 3 more; --limit 4, or narrow the words',
    ]);
    expect(iconSearch.quiet!(hit)).toEqual(['queue']);
    // Never a --limit past the flag's maximum, which the flag itself would refuse.
    expect(iconSearch.text!({ icons: [], more: 70 }).at(-1)).toBe(
      `… 70 more; narrow the words (--limit goes up to ${ICON_SEARCH_MAX_LIMIT})`,
    );
    const none = await iconSearch.run!(contextOf(api), iconSearch.input.parse({ text: 'zz' }));
    expect(iconSearch.text!(none)).toEqual(['no icons match']);
  });
});

describe('an unknown template', () => {
  it('is refused with the nearest names the api listed', async () => {
    const unknown = (kinds: string[]) => () =>
      Response.json({ error: 'unknown_template', kinds }, { status: 404 });
    const api = fakeApi({
      '/templates/bakey': unknown(['plumber', 'bakery', 'yoga']),
      '/templates/zzz': unknown(['plumber', 'bakery']),
      '/templates/x': () => Response.json({ error: 'not_found' }, { status: 404 }),
      '/templates/plain': () => new Response('gone', { status: 404 }),
      '/templates/boom': () => Response.json({ error: 'x' }, { status: 500 }),
    });
    const refused = (kind: string) =>
      templateView.run!(contextOf(api), { kind }).catch((e: unknown) => e);
    expect(await refused('bakey')).toMatchObject({
      status: 404,
      code: 'unknown_template',
      message: 'no template "bakey"; the nearest:',
      lines: ['bakery'],
      hint: 'livesites template ls',
    });
    expect(await refused('zzz')).toMatchObject({ lines: ['plumber', 'bakery'] });
    expect(await refused('x')).toMatchObject({ code: 'not_found', lines: [] });
    expect(await refused('plain')).toMatchObject({ code: 'not_found', lines: [] });
    expect(await refused('boom')).toMatchObject({ status: 500 });
  });
});
