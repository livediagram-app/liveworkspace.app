// The public catalogue routes over a product's own templates and element format: the suite every product's api runs.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CATALOGUE_CACHE_CONTROL } from '../catalogues-route';
import { ICON_SEARCH_DEFAULT_LIMIT } from '../icon-search-route';

export function describeCatalogues<Ctx>(f: {
  handleCatalogues: (ctx: Ctx) => Response;
  makeTestRouteContext(method: string, path: string, opts: Record<string, unknown>): Ctx;
  /** One of its templates, and how that template's outline starts. */
  template: string;
  outline: RegExp;
  /** One of its element kinds, and how that kind's format starts. */
  kind: string;
  format: RegExp;
  /** Every kind an unknown one is answered with, and kinds it does not know. */
  kinds: readonly string[];
  unknownKinds: readonly string[];
  icons: boolean;
}): void {
  const get = (path: string, method = 'GET') =>
    f.handleCatalogues(f.makeTestRouteContext(method, path, { accountUserId: null, owner: null }));
  let logs: string[];

  beforeEach(() => {
    logs = [];
    vi.spyOn(console, 'info').mockImplementation((line: string) => void logs.push(line));
  });
  afterEach(() => vi.restoreAllMocks());

  describe('GET /api/templates', () => {
    it('lists the library with caching, no identity needed', async () => {
      const res = get('/api/templates');
      expect(res.status).toBe(200);
      expect(res.headers.get('Cache-Control')).toBe(CATALOGUE_CACHE_CONTROL);
      const body = await res.json<{ categories: unknown[]; templates: { kind: string }[] }>();
      expect(body.templates.some((t) => t.kind === f.template)).toBe(true);
      expect(logs).toEqual(['[catalogues] templates 200']);
    });

    it('shows one template as an outline, or its JSON', async () => {
      const text = await get(`/api/templates/${f.template}`).text();
      expect(text).toMatch(f.outline);
      const json = await get(`/api/templates/${f.template}?json=1`).json<{
        elements?: unknown[];
      }>();
      expect(json).toBeTypeOf('object');
    });

    it('refuses an unknown template naming the kinds, and a deeper path', async () => {
      const res = get('/api/templates/nope');
      expect(res.status).toBe(404);
      expect(await res.json()).toMatchObject({
        error: 'unknown_template',
        kinds: expect.arrayContaining([f.template]) as unknown,
      });
      expect(get(`/api/templates/${f.template}/x`).status).toBe(404);
    });

    it('answers a malformed percent-escape as an unknown template, never a 500', async () => {
      for (const path of ['/api/templates/%E0%A4%A', '/api/templates/%']) {
        const res = get(path);
        expect(res.status, path).toBe(404);
        expect(await res.json()).toMatchObject({ error: 'unknown_template' });
      }
    });
  });

  describe.runIf(f.icons)('GET /api/icons', () => {
    it('searches both catalogues, the default limit applying', async () => {
      const body = await get('/api/icons?query=database').json<{
        icons: unknown[];
        more: number;
      }>();
      expect(body.icons.length).toBeLessThanOrEqual(ICON_SEARCH_DEFAULT_LIMIT);
      expect(await get('/api/icons?query=database&limit=2').json<object>()).toMatchObject({
        icons: [{}, {}],
      });
    });

    it('refuses an empty or long query and a limit out of range', async () => {
      for (const path of [
        '/api/icons',
        `/api/icons?query=${'x'.repeat(61)}`,
        '/api/icons?query=db&limit=0',
        '/api/icons?query=db&limit=51',
        '/api/icons?query=db&limit=x',
      ]) {
        const res = get(path);
        expect(res.status, path).toBe(400);
        expect(await res.json(), path).toMatchObject({ error: 'invalid_value' });
      }
      expect(get('/api/icons/x').status).toBe(404);
    });
  });

  describe('GET /api/schema', () => {
    it("lists the kinds, and one kind's format", async () => {
      expect(await get('/api/schema').text()).toContain('Element kinds');
      const one = get(`/api/schema/${f.kind}`);
      expect(one.headers.get('Content-Type')).toContain('text/plain');
      expect(one.headers.get('Cache-Control')).toBe(CATALOGUE_CACHE_CONTROL);
      expect(await one.text()).toMatch(f.format);
    });

    it('refuses an unknown kind naming the kinds, and a deeper path', async () => {
      for (const kind of f.unknownKinds) {
        const res = get(`/api/schema/${kind}`);
        expect(res.status, kind).toBe(404);
        expect(await res.json(), kind).toEqual({ error: 'unknown_kind', kinds: f.kinds });
      }
      expect(get(`/api/schema/${f.kind}/x`).status).toBe(404);
    });

    it('answers a malformed percent-escape as an unknown kind, never a 500', async () => {
      for (const path of ['/api/schema/%', '/api/schema/%E0%A4%A']) {
        const res = get(path);
        expect(res.status, path).toBe(404);
        expect(await res.json()).toMatchObject({ error: 'unknown_kind' });
      }
    });
  });

  describe('the catalogue routes', () => {
    it('answer GET only', () => {
      expect(get('/api/schema', 'POST').status).toBe(405);
      expect(logs).toEqual(['[catalogues] schema 405']);
    });
  });
}
