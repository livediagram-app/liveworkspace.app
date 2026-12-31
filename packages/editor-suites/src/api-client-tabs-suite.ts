import { afterEach, describe, expect, it, vi } from 'vitest';
import { index, stubFetch, type ApiClientBindings } from './api-client-kit';

/** The tab calls of a product's api client. */
export function describeApiClientTabs({
  noun,
  client,
  openHeader,
  squaresTables,
}: ApiClientBindings): void {
  const { apiSharedTabs, apiLoadTab, apiSaveTab } = client;

  describe('apiSharedTabs (docs/specs/006-document/tab-document-many-to-many.md)', () => {
    afterEach(() => vi.unstubAllGlobals());

    it('reads the counts for the delete confirmation', async () => {
      const fetchSpy = vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ sharedTabs: { tabs: 2, [`${noun}s`]: 3 } }), {
          status: 200,
        }),
      );
      vi.stubGlobal('fetch', fetchSpy);
      const signal = new AbortController().signal;

      const out = await apiSharedTabs('owner', 'd1', signal);

      const [url, init] = fetchSpy.mock.calls[0] as [string, RequestInit];
      expect(String(url)).toMatch(new RegExp(`/${noun}s/d1/shared-tabs$`));
      expect(init.signal).toBe(signal);
      expect(out).toEqual({ tabs: 2, [`${noun}s`]: 3 });
    });

    it('throws on a refused read, so the caller can open without the notice', async () => {
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{}', { status: 403 })));

      await expect(apiSharedTabs('owner', 'd1')).rejects.toThrow();
    });
  });

  describe('apiSaveTab persisted body + allow-empty (docs/specs/006-document/tab-folders.md)', () => {
    afterEach(() => vi.unstubAllGlobals());

    const stubOk = () => {
      const spy = vi
        .fn()
        .mockResolvedValue(
          new Response('{}', { status: 200, headers: { 'Content-Type': 'application/json' } }),
        );
      vi.stubGlobal('fetch', spy);
      return spy;
    };
    const tabWithUi = {
      id: 't1',
      name: 'Tab',
      elements: [],
      templateChosen: true,
      folder: 'f1',
    };

    it('PUTs to the tab path with UI-only fields stripped from the body', async () => {
      const spy = stubOk();
      await apiSaveTab('owner', 'd1', tabWithUi);
      const [url, init] = spy.mock.calls[0] as [string, RequestInit];
      expect(String(url)).toMatch(new RegExp(`/${noun}s/d1/tabs/t1$`));
      expect(init.method).toBe('PUT');
      const body = JSON.parse(init.body as string) as Record<string, unknown>;
      expect(body).not.toHaveProperty('templateChosen');
      expect(body).not.toHaveProperty('folder');
      expect(body).toMatchObject({ id: 't1', name: 'Tab' });
    });

    it('omits X-Allow-Empty by default and sets it to "1" when allowEmpty is passed', async () => {
      const noOpt = stubOk();
      await apiSaveTab('owner', 'd1', tabWithUi);
      const h1 = (noOpt.mock.calls[0]![1] as RequestInit).headers as Headers;
      expect(h1.get('X-Allow-Empty')).toBeNull();

      const withOpt = stubOk();
      await apiSaveTab('owner', 'd1', tabWithUi, null, { allowEmpty: true });
      const h2 = (withOpt.mock.calls[0]![1] as RequestInit).headers as Headers;
      expect(h2.get('X-Allow-Empty')).toBe('1');
    });
  });

  describe('apiLoadTab load boundary', () => {
    afterEach(() => vi.unstubAllGlobals());

    it('returns null on 404', async () => {
      stubFetch(404, {});
      expect(await apiLoadTab('owner', 'd1', 't-404', null)).toBeNull();
    });

    it('strips server-only fields (item id / orderIndex / updatedAt) from the tab', async () => {
      stubFetch(200, {
        tab: {
          id: 't1',
          name: 'T',
          elements: [],
          [`${noun}Id`]: 'd1',
          orderIndex: 3,
          updatedAt: 123,
        },
      });
      const tab = await apiLoadTab('owner', 'd1', 't-strip', null);
      expect(tab).not.toBeNull();
      expect(tab).not.toHaveProperty(`${noun}Id`);
      expect(tab).not.toHaveProperty('orderIndex');
      expect(tab).not.toHaveProperty('updatedAt');
      expect(tab).toMatchObject({ id: 't1', name: 'T' });
    });

    if (squaresTables)
      it('coerces a ragged table to a rectangle and leaves other elements untouched', async () => {
        const shape = { id: 's', type: 'shape', shape: 'square', x: 0, y: 0, width: 1, height: 1 };
        const ragged = {
          id: 'tbl',
          type: 'table',
          x: 0,
          y: 0,
          width: 10,
          height: 10,
          cells: [['a', 'b'], ['c']],
        };
        stubFetch(200, { tab: { id: 't1', name: 'T', elements: [shape, ragged] } });
        const tab = await apiLoadTab('owner', 'd1', 't-table', null);
        const table = tab!.elements.find((e) => e.type === 'table') as unknown as {
          cells: string[][];
        };
        expect(table.cells.map((r) => r.length)).toEqual([2, 2]); // padded to the widest row
        expect(table.cells[1]).toEqual(['c', '']);
        expect(tab!.elements.find((e) => e.id === 's')).toEqual(shape); // unchanged
      });

    // liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Opens": only a read the editor declares counts, at the index.
    if (!openHeader)
      it('records an open at the index only when asked to', async () => {
        stubFetch(200, { tab: { id: 't1', name: 'T', elements: [] } });
        await apiLoadTab('owner', 'd1', 't-open', null, { open: true });
        expect(index.recordOpen).toHaveBeenCalledWith('d1', null);
        index.recordOpen.mockClear();
        stubFetch(200, { tab: { id: 't1', name: 'T', elements: [] } });
        await apiLoadTab('owner', 'd1', 't-plain', null);
        expect(index.recordOpen).not.toHaveBeenCalled();
      });

    if (openHeader) {
      // docs/specs/013-workspace/explorer-home.md "Opens": only a read the editor declares counts.
      function sentHeaders(): Headers {
        const init = vi.mocked(fetch).mock.calls[0]![1] as RequestInit;
        return new Headers(init.headers);
      }

      it('declares an open only when asked to', async () => {
        stubFetch(200, { tab: { id: 't1', name: 'T', elements: [] } });
        await apiLoadTab('owner', 'd1', 't-open', null, { open: true });
        expect(sentHeaders().get(openHeader)).toBe('1');
      });

      it('sends no open marker on an ordinary load', async () => {
        stubFetch(200, { tab: { id: 't1', name: 'T', elements: [] } });
        await apiLoadTab('owner', 'd1', 't-plain', null);
        expect(sentHeaders().has(openHeader)).toBe(false);
      });
    }

    it('keeps a marked load apart from an unmarked one in flight', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn(async () => Response.json({ tab: { id: 't1', name: 'T', elements: [] } })),
      );
      await Promise.all([
        apiLoadTab('owner', 'd1', 't-both', null),
        apiLoadTab('owner', 'd1', 't-both', null, { open: true }),
      ]);
      expect(vi.mocked(fetch)).toHaveBeenCalledTimes(2);
    });
  });
}
