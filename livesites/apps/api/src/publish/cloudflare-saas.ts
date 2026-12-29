// Cloudflare for SaaS custom hostnames (docs/specs/040-publishing/custom-domains.md, blueprint publish-api.md "Custom
// domains"): create, read, refresh and delete a hostname on the livesites.app zone, and what its state means in the
// Publish panel's words. Only called with CUSTOM_DOMAINS on and its token and zone set (publish-env.ts
// customDomainsOn); tests replace `fetch`.

import type { DnsRecord, DomainState } from '@livesites/api-schema/publish';
import { recordNameOf, registrableOf } from '@livesites/site-build';

const API = 'https://api.cloudflare.com/client/v4';

export type SaasConfig = { zoneId: string; token: string; fetch?: typeof fetch };

/** What Cloudflare answers for a custom hostname, the parts read here. */
export type CustomHostname = {
  id: string;
  hostname: string;
  status?: string;
  verification_errors?: string[];
  ownership_verification?: { type?: string; name?: string; value?: string };
  ssl?: {
    status?: string;
    validation_errors?: { message?: string }[];
    validation_records?: {
      txt_name?: string;
      txt_value?: string;
      http_url?: string;
      http_body?: string;
    }[];
  };
};

export class SaasError extends Error {
  readonly status: number;
  readonly code: number | null;
  constructor(message: string, status: number, code: number | null) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

/** Cloudflare's code for a hostname that already exists on the zone. */
export const DUPLICATE_HOSTNAME = 1406;

async function call<T>(config: SaasConfig, path: string, init: RequestInit = {}): Promise<T> {
  const doFetch = config.fetch ?? fetch;
  let res: Response;
  try {
    res = await doFetch(`${API}/zones/${config.zoneId}/custom_hostnames${path}`, {
      ...init,
      headers: { Authorization: `Bearer ${config.token}`, 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(10_000),
    });
  } catch (err) {
    throw new SaasError(`Cloudflare unreachable: ${String(err)}`, 0, null);
  }
  const body = (await res.json().catch(() => null)) as {
    success?: boolean;
    result?: T;
    errors?: { code?: number; message?: string }[];
  } | null;
  if (!res.ok || !body?.success) {
    const first = body?.errors?.[0];
    throw new SaasError(
      first?.message ?? `Cloudflare answered ${res.status}`,
      res.status,
      first?.code ?? null,
    );
  }
  return body.result as T;
}

const SSL = { method: 'http', type: 'dv', settings: { min_tls_version: '1.2' } } as const;

export function createCustomHostname(
  config: SaasConfig,
  hostname: string,
): Promise<CustomHostname> {
  return call(config, '', { method: 'POST', body: JSON.stringify({ hostname, ssl: SSL }) });
}

export function getCustomHostname(config: SaasConfig, id: string): Promise<CustomHostname> {
  return call(config, `/${encodeURIComponent(id)}`);
}

/** Asks Cloudflare to look again now (a PATCH with the same `ssl`), for Check Again. */
export function refreshCustomHostname(config: SaasConfig, id: string): Promise<CustomHostname> {
  return call(config, `/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify({ ssl: SSL }),
  });
}

export async function deleteCustomHostname(config: SaasConfig, id: string): Promise<void> {
  try {
    await call(config, `/${encodeURIComponent(id)}`, { method: 'DELETE' });
  } catch (err) {
    // Gone already is what was asked for.
    if (err instanceof SaasError && err.status === 404) return;
    throw err;
  }
}

/** The hostname with this name on the zone, if any (to adopt one a failed earlier attempt left behind). */
export async function findCustomHostname(
  config: SaasConfig,
  hostname: string,
): Promise<CustomHostname | null> {
  const list = await call<CustomHostname[]>(config, `?hostname=${encodeURIComponent(hostname)}`);
  return list.find((h) => h.hostname === hostname) ?? null;
}

const DNS_PENDING = new Set([
  'pending',
  'pending_validation',
  'pending_blocked',
  'pending_migration',
  'pending_provisioned',
]);
const ISSUING = new Set([
  'initializing',
  'pending_validation',
  'pending_issuance',
  'pending_deployment',
]);

/** The panel's state for a hostname, and the sentence for an error. */
export function domainStateOf(h: CustomHostname): { state: DomainState; detail: string | null } {
  const status = h.status ?? 'pending';
  const ssl = h.ssl?.status ?? 'initializing';
  if (status === 'active' && ssl === 'active') return { state: 'live', detail: null };
  if (status === 'blocked' || status === 'moved' || status === 'deleted') {
    return {
      state: 'dns_error',
      detail:
        status === 'moved'
          ? "The domain's record no longer points at livesites. Add it again."
          : "Cloudflare can't serve this domain. Check it isn't already used on another service.",
    };
  }
  if (h.verification_errors?.length) {
    return {
      state: 'dns_error',
      detail: "Can't see the DNS record yet. It can take a few minutes after you add it.",
    };
  }
  if (DNS_PENDING.has(status) && status !== 'active') {
    return { state: 'waiting_dns', detail: null };
  }
  if (
    ssl === 'validation_timed_out' ||
    ssl === 'issuance_timed_out' ||
    ssl === 'expired' ||
    ssl === 'deleted'
  ) {
    return {
      state: 'certificate_error',
      detail:
        "The certificate couldn't be issued. Check Again, and make sure no CAA record blocks it.",
    };
  }
  if (h.ssl?.validation_errors?.length) {
    return {
      state: 'certificate_error',
      detail: "The certificate couldn't be issued yet. Check Again in a few minutes.",
    };
  }
  if (ISSUING.has(ssl) || status === 'active') return { state: 'issuing', detail: null };
  return { state: 'waiting_dns', detail: null };
}

/** The records to add: the CNAME, and the TXT Cloudflare asks for when it wants ownership proof first. */
export function dnsRecordsOf(
  h: Pick<CustomHostname, 'hostname' | 'ownership_verification'>,
  target: string,
): DnsRecord[] {
  const records: DnsRecord[] = [{ type: 'CNAME', name: recordNameOf(h.hostname), value: target }];
  const ov = h.ownership_verification;
  if (ov?.type === 'txt' && ov.name && ov.value) {
    const suffix = `.${registrableOf(h.hostname)}`;
    const name = ov.name.endsWith(suffix) ? ov.name.slice(0, -suffix.length) : ov.name;
    records.push({ type: 'TXT', name, value: ov.value });
  }
  return records;
}
