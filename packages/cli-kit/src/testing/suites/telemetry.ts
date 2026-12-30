// Every product CLI's usage count (each product's docs/specs/015-api/cli.md "Telemetry"), run by its telemetry.test.ts.
import { describe, expect, it } from 'vitest';
import { telemetryNotice, telemetryOffReason } from '../../app/telemetry';
import { NOW, TOKEN, type FakeIo, type Route } from '../fake-io';
import type { CliSuiteFacts } from './facts';

export function describeTelemetry<Io extends FakeIo>(
  f: Pick<CliSuiteFacts<Io>, 'product' | 'item' | 'fakeIo' | 'capabilities' | 'run'>,
): void {
  const { item, fakeIo, capabilities, run } = f;
  const items = `${item}s`;
  const product = f.product.name;
  const ENV = f.product.envPrefix;
  const VERB = `${item[0]!.toUpperCase()}${item.slice(1)}`;
  const CONFIG = '/home/agent/.config/liveworkspace/config.toml';
  const STATE = '/home/agent/.cache/liveworkspace/state.json';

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
      if (url.pathname === `/api/${items}`)
        return Response.json({ [items]: [{ id: 'd1', name: 'A', savedAt: NOW, ownerId: 'u' }] });
      if (url.pathname === '/api/teams') return Response.json({ teams: [] });
      return undefined;
    };
    return { events, route };
  }

  const on = (more: Record<string, string> = {}) => ({
    [`${ENV}_TOKEN`]: TOKEN,
    [`${ENV}_TELEMETRY`]: '1',
    ...more,
  });

  describe('the usage count', () => {
    it('counts a command that succeeded, by its verb, and says once what is counted', async () => {
      const { events, route } = host();
      const io = fakeIo({ env: on(), routes: [capabilities, route] });
      expect(await run([item, 'ls'], io)).toBe(0);
      expect(await run([item, 'ls', '-q'], io)).toBe(0);
      expect(events).toEqual([
        { category: 'Cli', action: 'Used', type: `${VERB}Ls` },
        { category: 'Cli', action: 'Used', type: `${VERB}Ls` },
      ]);
      expect(io.err()).toBe(`${telemetryNotice(`https://www.${product}.app`)}\n`);
      expect(io.fileMap.get(STATE)?.mode).toBe(0o600);
    });

    it('never fails a command whose cache cannot be written (CLI41)', async () => {
      const { events, route } = host();
      const io = fakeIo({ env: on(), routes: [capabilities, route] });
      io.files.write = async () => {
        throw new Error('EROFS');
      };
      expect(await run([item, 'ls'], io)).toBe(0);
      expect(events).toEqual([{ category: 'Cli', action: 'Used', type: `${VERB}Ls` }]);
    });

    it('counts nothing for help, a usage error, a refusal or a command with no host', async () => {
      const { events, route } = host((url) =>
        url.pathname === `/api/${items}/x`
          ? Response.json({ error: 'forbidden' }, { status: 403 })
          : undefined,
      );
      const io = fakeIo({ env: on(), routes: [capabilities, route] });
      await run(['--help'], io);
      await run(['tab', 'vew'], io);
      await run(['guide'], io);
      await run(['api', 'GET', `/${items}/x`], io);
      expect(events).toEqual([]);
    });

    it('reports a failing api by status, a network failure as Internal, and a 4xx never', async () => {
      const { events, route } = host((url) =>
        url.pathname === `/api/${items}` ? new Response('', { status: 503 }) : undefined,
      );
      const io = fakeIo({ env: on(), routes: [capabilities, route] });
      expect(await run([item, 'ls'], io)).toBe(7);
      const down: Route = (request, url) => {
        if (url.pathname === `/api/${items}`) throw new TypeError('fetch failed');
        return route(request, url);
      };
      expect(await run([item, 'ls'], fakeIo({ env: on(), routes: [capabilities, down] }))).toBe(7);
      const missing = host((url) =>
        url.pathname === `/api/${items}`
          ? Response.json({ error: 'x' }, { status: 404 })
          : undefined,
      );
      await run([item, 'ls'], fakeIo({ env: on(), routes: [capabilities, missing.route] }));
      const refused = new Error('no');
      const odd: Route = (request, url) => {
        if (url.pathname === `/api/${items}`) throw refused;
        return route(request, url);
      };
      await run([item, 'ls'], fakeIo({ env: on(), routes: [capabilities, odd] }));
      expect(events).toEqual([
        { category: 'Error', action: 'Api', type: `Http503.${VERB}Ls` },
        { category: 'Error', action: 'Api', type: `Internal.${VERB}Ls` },
      ]);
      expect(missing.events).toEqual([]);
    });

    it(`is off by ${ENV}_TELEMETRY=0, DO_NOT_TRACK, or the config`, async () => {
      const io = (env: Record<string, string>) =>
        fakeIo({ env: { [`${ENV}_TELEMETRY`]: '', ...env } });
      expect(
        telemetryOffReason(io({ [`${ENV}_TELEMETRY`]: '0' }), f.product, { profiles: {} }),
      ).toBe('env');
      expect(telemetryOffReason(io({ DO_NOT_TRACK: '1' }), f.product, { profiles: {} })).toBe(
        'do-not-track',
      );
      expect(telemetryOffReason(io({ DO_NOT_TRACK: '0' }), f.product, { profiles: {} })).toBeNull();
      expect(telemetryOffReason(io({ DO_NOT_TRACK: '' }), f.product, { profiles: {} })).toBeNull();
      expect(telemetryOffReason(io({}), f.product, { profiles: {}, telemetry: false })).toBe(
        'config',
      );
      const { events, route } = host((url) =>
        url.pathname === `/api/${items}` ? new Response('', { status: 500 }) : undefined,
      );
      const quiet = fakeIo({
        env: { [`${ENV}_TOKEN`]: TOKEN, DO_NOT_TRACK: '1' },
        routes: [capabilities, route],
      });
      await run([item, 'ls'], quiet);
      expect(events).toEqual([]);
    });

    it('turns off after telling the host, and on before telling it, neither counted as a command', async () => {
      const { events, route } = host();
      const io = fakeIo({
        env: { [`${ENV}_TELEMETRY`]: '' },
        routes: [capabilities, route],
        files: { [CONFIG]: '# mine\n[profiles.work]\nhost = "https://w.example"' },
      });
      expect(await run(['telemetry', 'off'], io)).toBe(0);
      expect(io.out()).toBe('telemetry off\n');
      expect(io.fileMap.get(CONFIG)?.data).toBe(
        'telemetry = false\n# mine\n[profiles.work]\nhost = "https://w.example"\n',
      );
      await run([item, 'ls'], io);
      expect(await run(['telemetry', 'on'], io)).toBe(0);
      expect(io.fileMap.get(CONFIG)?.data).toContain('telemetry = true\n');
      expect(events).toEqual([
        { category: 'UI', action: 'Toggled', type: 'TelemetryOff' },
        { category: 'UI', action: 'Toggled', type: 'TelemetryOn' },
      ]);
      const fresh = fakeIo({ env: { [`${ENV}_TELEMETRY`]: '' }, routes: [capabilities, route] });
      await run(['telemetry', 'off'], fresh);
      expect(fresh.fileMap.get(CONFIG)?.data).toBe('telemetry = false\n');
    });
  });
}
