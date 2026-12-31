import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Bound, TestEnv } from './bindings';

/** What a product binds of the shared person check: the paths of its items, and the tokens another path resolves. The
 *  test mocks `@liveworkspace/auth-client`'s verifier with `verifier`, which answers no token. */
export function describePersonIdentity(f: {
  getPersonIdentity: Bound<[env: TestEnv, request: Request], Promise<unknown>>;
  /** The mocked `createPersonVerifier`, and the check it returns. */
  verifier: { created: { audience: string | string[] }[]; verified: string[] };
  /** The product's domain and its items' path segment. */
  domain: string;
  items: string;
  /** Whether the product has workbench sessions, whose bearers its own path resolves. */
  workbenchSessions: boolean;
}): void {
  const { getPersonIdentity, verifier, domain, items } = f;
  const ENV = {
    ACCOUNTS_URL: 'https://accounts.example',
    API_RESOURCE: `https://${domain}/api`,
  };
  const ask = (bearer: string, path: string, method = 'GET') =>
    getPersonIdentity(
      ENV,
      new Request(`https://www.${domain}${path}`, {
        method,
        headers: { Authorization: `Bearer ${bearer}` },
      }),
    );
  const own = `https://${domain}/api`;

  describe('getPersonIdentity', () => {
    afterEach(() => {
      vi.restoreAllMocks();
      verifier.created.length = 0;
      verifier.verified.length = 0;
    });

    it('leaves an API token to its own path, and a workbench session where there are any', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const session = `lvw_${'w'.repeat(43)}.${'0f'.repeat(32)}`;
      expect(await ask(`lwt_${'a'.repeat(43)}`, '/api/other')).toBeNull();
      expect(verifier.verified).toEqual([]);
      expect(await ask(session, '/api/other')).toBeNull();
      expect(verifier.verified).toEqual(f.workbenchSessions ? [] : [session]);
      expect(warn).toHaveBeenCalledTimes(f.workbenchSessions ? 0 : 1);
    });

    it('takes any app’s token for its items’ tabs, and only its own for the rest', async () => {
      vi.spyOn(console, 'warn').mockImplementation(() => {});
      await ask('t', `/api/${items}/x1/tabs`);
      expect(verifier.created).toHaveLength(1);
      expect(verifier.created[0]!.audience).toContain(own);
      expect(verifier.created[0]!.audience.length).toBeGreaterThan(1);
      expect(Array.isArray(verifier.created[0]!.audience)).toBe(true);
      await ask('t', `/api/${items}/x1`);
      await ask('t', `/api/${items}/x1/tabs`, 'PUT');
      const last = verifier.created.slice(1).map((o) => o.audience);
      for (const audience of last) expect(audience).toBe(own);
      expect(verifier.verified).toEqual(['t', 't', 't']);
    });
  });
}
