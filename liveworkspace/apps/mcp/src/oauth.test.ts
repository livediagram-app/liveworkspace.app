// The one MCP's built-in clients are the one CLI (liveworkspace/docs/specs/023-cli/cli.md "Sign-in") and the apps' old
// CLIs (liveworkspace/docs/specs/021-mcp/mcp.md "The app MCPs retire"), each as its own api-schema names it, so an old
// install signing in here is the client it always was.
import * as livedesign from '@livedesign/api-schema';
import * as livediagram from '@livediagram/api-schema';
import * as livedocuments from '@livedocuments/api-schema';
import * as liveknowledge from '@liveknowledge/api-schema';
import * as liveplanner from '@liveplanner/api-schema';
import * as livesites from '@livesites/api-schema';
import * as livemanage from '@livemanage/api-schema';
import { SUITE } from '@liveworkspace/cli-kit/suite';
import { describe, expect, it, vi } from 'vitest';
import { CLI_CLIENTS, grantOwner } from './oauth';

describe('CLI clients', () => {
  it('names the one CLI as the kit does, and every app CLI as its api-schema does', () => {
    const products = [
      livediagram,
      livedocuments,
      liveplanner,
      livedesign,
      liveknowledge,
      livesites,
      livemanage,
    ];
    expect(Object.keys(CLI_CLIENTS).toSorted()).toEqual(
      [SUITE.clientId, ...products.map((p) => p.CLI_CLIENT_ID)].toSorted(),
    );
    expect(CLI_CLIENTS[SUITE.clientId]!.clientName).toBe('liveworkspace CLI');
    for (const p of products)
      expect(CLI_CLIENTS[p.CLI_CLIENT_ID]!.clientName).toBe(p.CLI_CLIENT_NAME);
  });
});

describe('grantOwner', () => {
  const env = (fetch: (request: Request) => Promise<Response>) =>
    ({
      TOKEN_API: { fetch: (url: string, init?: RequestInit) => fetch(new Request(url, init)) },
    }) as never;

  it('names the account the token belongs to, as liveworkspace answers it', async () => {
    const seen: string[] = [];
    const owner = await grantOwner(
      env(async (request) => {
        seen.push(`${new URL(request.url).pathname} ${request.headers.get('Authorization')}`);
        return Response.json({ accountId: 'user_ana', tokenId: 't1' });
      }),
      'lwt_minted',
    );
    expect(owner).toBe('user_ana');
    expect(seen).toEqual(['/api/tokens/current Bearer lwt_minted']);
  });

  it('is null when the token is refused, the answer names no account, or the api is out of reach', async () => {
    expect(
      await grantOwner(
        env(async () => Response.json({ error: 'invalid_token' }, { status: 401 })),
        'x',
      ),
    ).toBeNull();
    expect(
      await grantOwner(
        env(async () => Response.json({ tokenId: 't1' })),
        'x',
      ),
    ).toBeNull();
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    expect(
      await grantOwner(
        env(async () => {
          throw new Error('down');
        }),
        'x',
      ),
    ).toBeNull();
    expect(await grantOwner({} as never, 'x')).toBeNull();
  });
});
