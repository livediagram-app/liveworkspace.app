import { describe, expect, it, vi } from 'vitest';
import {
  createCustomHostname,
  deleteCustomHostname,
  dnsRecordsOf,
  domainStateOf,
  DUPLICATE_HOSTNAME,
  refreshCustomHostname,
  SaasError,
} from './cloudflare-saas';

const ok = (result: unknown) =>
  new Response(JSON.stringify({ success: true, result }), { status: 200 });

describe('Cloudflare for SaaS', () => {
  it('creates a hostname with HTTP validation and TLS 1.2, on the zone, with the token', async () => {
    const fetch = vi.fn(async (_url: string, _init?: RequestInit) =>
      ok({ id: 'cf1', hostname: 'www.example.com', status: 'pending' }),
    );
    const h = await createCustomHostname(
      { zoneId: 'z1', token: 't0k', fetch: fetch as unknown as typeof globalThis.fetch },
      'www.example.com',
    );
    expect(h.id).toBe('cf1');
    const [url, init] = fetch.mock.calls[0]!;
    expect(url).toBe('https://api.cloudflare.com/client/v4/zones/z1/custom_hostnames');
    expect(init!.method).toBe('POST');
    expect((init!.headers as Record<string, string>).Authorization).toBe('Bearer t0k');
    expect(JSON.parse(init!.body as string)).toEqual({
      hostname: 'www.example.com',
      ssl: { method: 'http', type: 'dv', settings: { min_tls_version: '1.2' } },
    });
  });

  it("raises Cloudflare's own code, and treats a missing hostname's delete as done", async () => {
    const dup = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            success: false,
            errors: [{ code: DUPLICATE_HOSTNAME, message: 'Duplicate' }],
          }),
          { status: 409 },
        ),
    );
    await expect(
      createCustomHostname({ zoneId: 'z', token: 't', fetch: dup }, 'a.b.com'),
    ).rejects.toMatchObject({
      code: DUPLICATE_HOSTNAME,
      status: 409,
    });
    const gone = vi.fn(
      async () => new Response(JSON.stringify({ success: false, errors: [] }), { status: 404 }),
    );
    await expect(
      deleteCustomHostname({ zoneId: 'z', token: 't', fetch: gone }, 'cf1'),
    ).resolves.toBeUndefined();
    const down = vi.fn(async () => {
      throw new Error('offline');
    });
    await expect(
      refreshCustomHostname({ zoneId: 'z', token: 't', fetch: down }, 'cf1'),
    ).rejects.toBeInstanceOf(SaasError);
  });

  it('maps Cloudflare states to the panel states', () => {
    const h = (status: string, ssl: string, extra = {}) => ({
      id: 'x',
      hostname: 'www.example.com',
      status,
      ssl: { status: ssl },
      ...extra,
    });
    expect(domainStateOf(h('pending', 'initializing')).state).toBe('waiting_dns');
    expect(
      domainStateOf(h('pending', 'pending_validation', { verification_errors: ['no CNAME'] })),
    ).toEqual({
      state: 'dns_error',
      detail: 'Can’t see the DNS record yet. It can take a few minutes after you add it.',
    });
    expect(domainStateOf(h('active', 'pending_validation')).state).toBe('issuing');
    expect(domainStateOf(h('active', 'pending_deployment')).state).toBe('issuing');
    expect(domainStateOf(h('active', 'active'))).toEqual({ state: 'live', detail: null });
    expect(domainStateOf(h('active', 'validation_timed_out')).state).toBe('certificate_error');
    expect(domainStateOf(h('moved', 'active')).state).toBe('dns_error');
  });

  it('names the CNAME, and the TXT when ownership must be proved', () => {
    expect(dnsRecordsOf({ hostname: 'www.example.co.uk' }, 'sites.livesites.app')).toEqual([
      { type: 'CNAME', name: 'www', value: 'sites.livesites.app' },
    ]);
    expect(
      dnsRecordsOf(
        {
          hostname: 'shop.example.com',
          ownership_verification: {
            type: 'txt',
            name: '_cf-custom-hostname.shop.example.com',
            value: 'abc-123',
          },
        },
        'sites.livesites.app',
      ),
    ).toEqual([
      { type: 'CNAME', name: 'shop', value: 'sites.livesites.app' },
      { type: 'TXT', name: '_cf-custom-hostname.shop', value: 'abc-123' },
    ]);
  });
});
