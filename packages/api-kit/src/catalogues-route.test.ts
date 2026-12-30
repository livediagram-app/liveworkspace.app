import { expect, it, vi } from 'vitest';
import { createCataloguesRoute } from './catalogues-route';
import { createIconSearch } from './icon-search-route';
import { describeCatalogues } from './testing/catalogues-suite';

// The suite every product's api runs, over a product of two templates and one kind.
const json = (body: unknown, init?: ResponseInit) => Response.json(body, init);
const textPlain = (body: string, init?: ResponseInit) =>
  new Response(body, { ...init, headers: { ...init?.headers, 'Content-Type': 'text/plain' } });
const notFound = () => new Response(null, { status: 404 });
const KINDS = ['blank', 'broken'] as const;
const binding = {
  templateCatalogue: () => ({
    categories: [{ id: 'all', label: 'All', description: '' }],
    templates: [{ kind: 'blank', title: 'Blank Page', description: '', category: 'all' }],
  }),
  templateKindOf: (segment: string) => KINDS.find((k) => k === segment),
  buildTemplateTab: (tabId: string, name: string, kind: string) => ({ tabId, name, kind }),
  renderOutline: (tab: { tabId: string; name: string; kind: string }) =>
    tab.kind === 'broken'
      ? { ok: false as const }
      : { ok: true as const, text: `tab ${tab.tabId} "${tab.name}"`, json: tab },
  elementKindsText: () => 'Element kinds: box',
  elementFormatText: (kind: string) => (kind === 'box' ? 'box: a box' : null),
  elementKinds: () => ['box'],
  json,
  textPlain,
  notFound,
  methodNotAllowed: () => new Response(null, { status: 405 }),
};
const context = (method: string, path: string) => {
  const url = new URL(path, 'https://api.test');
  const segments = url.pathname.split('/').filter(Boolean);
  return { request: new Request(url, { method }), url, segments };
};

describeCatalogues({
  handleCatalogues: createCataloguesRoute({
    ...binding,
    icons: createIconSearch({ json, notFound }),
  }),
  makeTestRouteContext: context,
  template: 'blank',
  outline: /^tab blank "Blank Page"/,
  kind: 'box',
  format: /^box: a box/,
  kinds: ['box'],
  unknownKinds: ['circle'],
  icons: true,
});

it('answers a template whose outline fails with a 500, by its kind where the library has no title', () => {
  vi.spyOn(console, 'info').mockImplementation(() => {});
  const handle = createCataloguesRoute(binding);
  expect(handle(context('GET', '/api/templates/broken')).status).toBe(500);
  vi.restoreAllMocks();
});
