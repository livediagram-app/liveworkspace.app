import { describe, expect, it } from 'vitest';
import { createApiClient } from '@liveworkspace/api-client';
import { firstTabTheme, strayTabKey } from './tab-theme';

const api = (answer: (url: string) => Response, seen: string[] = []) =>
  createApiClient({
    baseUrl: 'https://host.test/api',
    headers: () => ({}),
    fetch: async (input) => {
      const url = String(input instanceof Request ? input.url : input);
      seen.push(url);
      return answer(url);
    },
  });

describe('firstTabTheme', () => {
  it('reads the first tab the caller reaches, skipping one out of scope', async () => {
    const seen: string[] = [];
    const theme = await firstTabTheme(
      api(() => Response.json({ tab: { theme: 'forest' } }), seen),
      '/documents/d1',
      [{ id: 'a', outOfScope: true }, { id: 'b' }],
    );
    expect(theme).toBe('forest');
    expect(seen).toEqual(['https://host.test/api/documents/d1/tabs/b']);
  });

  // A connected tab first in the bar has no theme of its own, so the new tab landed in the default.
  it('reads past a connected tab to the first of the file’s own', async () => {
    const seen: string[] = [];
    await firstTabTheme(
      api(() => Response.json({ tab: { theme: 'forest' } }), seen),
      '/documents/d1',
      [{ id: 'a', connection: { id: 'c1' } }, { id: 'b' }],
    );
    expect(seen).toEqual(['https://host.test/api/documents/d1/tabs/b']);
  });

  it('is undefined with no tab it reaches, a tab without a theme, or a refusal', async () => {
    const never = api(() => {
      throw new Error('not read');
    });
    expect(await firstTabTheme(never, '/designs/d', [])).toBeUndefined();
    expect(
      await firstTabTheme(never, '/designs/d', [{ id: 'a', outOfScope: true }]),
    ).toBeUndefined();
    expect(
      await firstTabTheme(
        api(() => Response.json({ tab: { theme: null } })),
        '/projects/p',
        [{ id: 'a' }],
      ),
    ).toBeUndefined();
    expect(
      await firstTabTheme(
        api(() => new Response('no', { status: 500 })),
        '/projects/p',
        [{ id: 'a' }],
      ),
    ).toBeUndefined();
  });
});

describe('strayTabKey', () => {
  it('names the first key a tab does not take, and passes anything else to the schema', () => {
    expect(
      strayTabKey([{ name: 'A' }, 3, null, { name: 'B', tempalte: 'x' }], ['name', 'template']),
    ).toBe('tab 4: unknown key "tempalte"; a tab takes name, template');
    expect(strayTabKey([{ name: 'A' }], ['name'])).toBeNull();
    expect(strayTabKey({ name: 'A' }, ['name'])).toBeNull();
  });
});
