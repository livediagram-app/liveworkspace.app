import { describe, expect, it } from 'vitest';
import { describeTelemetry } from '@liveworkspace/cli-kit/testing/suites/telemetry';
import { run } from './main';
import { PRODUCT } from './product';
import { capabilities, fakeIo, NOW, TOKEN, type Route } from './testing/fake-io';

// The usage count (docs/specs/015-api/cli.md "Telemetry"): the suite every product CLI runs, over this CLI.
describeTelemetry({ product: PRODUCT, item: 'document', fakeIo, capabilities, run });

// A host with one document; `/api/events` records what is counted.
function host(answer: (url: URL) => Response | undefined = () => undefined) {
  const events: unknown[] = [];
  const route: Route = async (request, url) => {
    if (url.pathname === '/api/events') {
      events.push(...((await request.json()) as { events: unknown[] }).events);
      expect(request.headers.get('Authorization')).toBeNull();
      return new Response(null, { status: 204 });
    }
    const custom = answer(url);
    if (custom) return custom;
    if (url.pathname === '/api/documents')
      return Response.json({ documents: [{ id: 'd1', name: 'A', savedAt: NOW, ownerId: 'u' }] });
    if (url.pathname === '/api/teams') return Response.json({ teams: [] });
    return undefined;
  };
  return { events, route };
}

const on = (more: Record<string, string> = {}) => ({
  LIVEDIAGRAM_TOKEN: TOKEN,
  LIVEDIAGRAM_TELEMETRY: '1',
  ...more,
});

describe('the usage count of the repository link', () => {
  it('counts link init, link status, link ls and sync, and sync --watch as SyncWatch', async () => {
    const { linkHost, hostDoc } = await import('./testing/link-host');
    const { events, route } = host();
    const library = linkHost(
      [hostDoc('d-home', 'Home', { folderId: 'f1' })],
      [{ id: 'f1', name: 'Games', parentId: null, teamId: null }],
    );
    const io = fakeIo({ env: on(), routes: [route, library.route] });
    expect(await run(['link', 'init', '--folder', 'f1'], io)).toBe(0);
    expect(await run(['link', 'status'], io)).toBe(0);
    expect(await run(['link', 'ls'], io)).toBe(0);
    expect(await run(['sync'], io)).toBe(0);
    const watching = run(['sync', '--watch'], io);
    for (let i = 0; i < 100 && io.sockets.length === 0; i++)
      await new Promise((resolve) => setTimeout(resolve, 0));
    io.interrupt();
    expect(await watching).toBe(0);
    expect(events.map((e) => (e as { type: string }).type)).toEqual([
      'LinkInit',
      'LinkStatus',
      'LinkLs',
      'Sync',
      'SyncWatch',
    ]);
  });
});
