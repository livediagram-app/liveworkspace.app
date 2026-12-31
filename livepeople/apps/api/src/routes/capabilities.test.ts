import { expect, it } from 'vitest';
import type { RouteContext } from './context';
import { handleCapabilities } from './workspace';

const offered = async (OAUTH_ISSUER?: string) => {
  const url = new URL('https://livepeople.app/api/capabilities');
  const response = handleCapabilities({
    env: { OAUTH_ISSUER },
    request: new Request(url),
    segments: ['api', 'capabilities'],
    url,
  } as unknown as RouteContext);
  return response.json<Record<string, unknown>>();
};

it('names where a command line signs in, only where that is safe', async () => {
  expect(await offered('https://mcp.liveworkspace.app/anything')).toMatchObject({
    apiBase: 'https://livepeople.app/api',
    oauthIssuer: 'https://mcp.liveworkspace.app',
  });
  for (const unsafe of [undefined, 'http://mcp.liveworkspace.app'])
    expect(await offered(unsafe)).not.toHaveProperty('oauthIssuer');
});
