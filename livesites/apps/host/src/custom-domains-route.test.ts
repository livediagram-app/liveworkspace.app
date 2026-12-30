import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { unstable_readConfig as readConfig } from 'wrangler';

// Custom domains' route and their switch are one change (docs/specs/040-publishing/custom-domains.md "Setting it up"):
// `*/*` on this Worker and CUSTOM_DOMAINS on the api. Cloudflare refuses a wildcard host on a zone without Cloudflare
// for SaaS and fails the whole deploy (code 10022, Work Tracker 2085); without the route, connected domains reach
// nothing. turbo.json names the api's wrangler.toml as this suite's input, so a change to either file runs it.

type Route = string | { pattern: string };

const patternOf = (route: Route) => (typeof route === 'string' ? route : route.pattern);
/** A route whose host is `*` alone, which only a Cloudflare for SaaS zone takes. `*.example.com/*` is any zone's. */
const isWildcardHost = (route: Route) =>
  patternOf(route)
    .replace(/^https?:\/\//, '')
    .split('/')[0] === '*';

/** What is wrong between production's switch and the host's routes, or null. */
function mismatch(customDomains: unknown, routes: Route[]): string | null {
  // Only these two spellings, so this and the api (which also takes "1", "on" and "yes") can't read it differently.
  if (customDomains !== 'true' && customDomains !== 'false')
    return 'CUSTOM_DOMAINS must be "true" or "false"';
  const wildcard = routes.some(isWildcardHost);
  if (customDomains === 'false' && wildcard)
    return 'a wildcard host route while CUSTOM_DOMAINS is "false": Cloudflare refuses it and the deploy fails';
  if (customDomains === 'true' && !routes.some((route) => patternOf(route) === '*/*'))
    return 'CUSTOM_DOMAINS is "true" with no */* route: customers\' domains reach nothing';
  return null;
}

/** An app's wrangler.toml as wrangler resolves it for an environment, inherited keys included. */
const configOf = (app: 'api' | 'host', env?: string) =>
  readConfig(
    { config: fileURLToPath(new URL(`../../${app}/wrangler.toml`, import.meta.url).href), env },
    { hideWarnings: true },
  );
const routesOf = (env?: string): Route[] => configOf('host', env).routes ?? [];

const WILDCARD = { pattern: '*/*', zone_name: 'livesites.app' };

describe('the custom domains route', () => {
  it('is on the host exactly while CUSTOM_DOMAINS is on, in production', () => {
    expect(mismatch(configOf('api').vars.CUSTOM_DOMAINS, routesOf())).toBeNull();
  });

  // Staging shares the zone, and a pattern belongs to one Worker. It would inherit production's routes, so its
  // wrangler.toml block keeps `routes = []`.
  it('is never on staging, whatever production has', () => {
    expect(routesOf('staging')).toEqual([]);
    expect(configOf('host', 'staging').name).toBe('livesites-host-staging');
  });
});

describe('mismatch', () => {
  it('refuses a wildcard host while custom domains are off, however it is spelled', () => {
    for (const route of [WILDCARD, '*/*', '*', 'http://*/*', 'https://*/live/*'])
      expect(mismatch('false', [route])).toMatch(/wildcard host route/);
    expect(mismatch('false', [])).toBeNull();
    expect(mismatch('false', ['*.livesites.app/*', 'www.livesites.app/*'])).toBeNull();
  });

  it('refuses custom domains on without the route', () => {
    expect(mismatch('true', [])).toMatch(/no \*\/\* route/);
    expect(mismatch('true', ['*.livesites.app/*'])).toMatch(/no \*\/\* route/);
    expect(mismatch('true', [WILDCARD])).toBeNull();
  });

  it('refuses any other spelling of the switch', () => {
    for (const value of [undefined, true, '1', 'on', 'TRUE'])
      expect(mismatch(value, [WILDCARD])).toMatch(/must be "true" or "false"/);
  });
});
