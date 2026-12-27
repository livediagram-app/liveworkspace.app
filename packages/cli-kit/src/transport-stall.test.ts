// A request the host never answers ends at its timeout even while memory is being tidied (docs/specs/015-api/cli.md
// "Limits"): Node's Request follows its signal weakly, so one nothing else held was collected mid-wait, its timeout
// with it, and the command waited for ever. A real host and a real fetch, as a stand-in would hold the request itself.
import { postEvents } from '@liveworkspace/api-client';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { setFlagsFromString } from 'node:v8';
import { runInNewContext } from 'node:vm';
import { afterEach, expect, it, vi } from 'vitest';
import type { CliIo } from './io';
import { transport } from './transport';

let server: Server | undefined;
afterEach(() => {
  vi.restoreAllMocks();
  server?.closeAllConnections();
  server?.close();
});

// Runs `ask` against a host that never answers, collecting all the while; how it ended, or that it had not.
async function stalled(ask: (base: string) => Promise<unknown>): Promise<unknown> {
  setFlagsFromString('--expose-gc');
  const collect = runInNewContext('gc') as () => void;
  server = createServer(() => {});
  await new Promise<void>((resolve) => server!.listen(0, '127.0.0.1', resolve));
  const tidy = setInterval(collect, 20);
  try {
    const ended = ask(`http://127.0.0.1:${(server.address() as AddressInfo).port}/api`).then(
      () => 'done',
      (e: Error) => e.name,
    );
    const waited = new Promise((resolve) => setTimeout(resolve, 2_000, 'still waiting'));
    return await Promise.race([ended, waited]);
  } finally {
    clearInterval(tidy);
  }
}

it('times out a request the host never answers, whatever is collected meanwhile', async () => {
  const real = AbortSignal.timeout.bind(AbortSignal);
  vi.spyOn(AbortSignal, 'timeout').mockImplementation(() => real(300));
  const io = { fetch: (request: Request) => fetch(request), now: () => 0 } as unknown as CliIo;
  const product = { name: 'livediagram', version: '1.0.0' };
  const ended = await stalled((base) =>
    transport(io, base, () => {}, product)
      .forToken('t')
      .json('/items'),
  );
  expect(ended).toBe('TimeoutError');
});

it('gives up a usage count the host never answers, so the command can end', async () => {
  const events = [{ category: 'Command', action: 'Used', type: 'List' }];
  const ended = await stalled((base) =>
    postEvents(base, (request) => fetch(request), events, {}, AbortSignal.timeout(300)),
  );
  expect(ended).toBe('done');
});
