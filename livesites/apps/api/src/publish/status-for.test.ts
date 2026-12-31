import { describe, expect, it } from 'vitest';
import type { DomainState, PublishStatus } from '@livesites/api-schema/publish';
import { statusFor } from './status-for';

const status = (state: DomainState): PublishStatus => ({
  state: 'live',
  address: null,
  liveBuild: null,
  changes: 2,
  history: [],
  domain: {
    hostname: 'www.example.com',
    state,
    detail: 'The record points to another service.',
    records: [{ type: 'CNAME', name: 'www', value: 'sites.livesites.app' }],
    checkedAt: 5,
    releasesAt: 9,
  },
  customDomains: { available: true, included: false },
  can: { publish: false, manage: false, signedIn: true },
  badge: { shown: true, canHide: true },
  suggestion: 'bakery',
  sitesDomain: 'livesites.app',
  freeAddressBase: 'https://www.livesites.app/live/',
  skipped: [],
});

describe('statusFor', () => {
  it('sends the owner everything', () => {
    const all = status('dns_error');
    expect(statusFor(all, { edit: true, manage: true })).toBe(all);
  });

  it("keeps domain set-up and the owner's plan from an Editor through a link", () => {
    const got = statusFor(status('dns_error'), { edit: true, manage: false });
    expect(got.domain).toEqual({
      hostname: 'www.example.com',
      state: 'dns_error',
      detail: null,
      records: [],
      checkedAt: 5,
      releasesAt: null,
    });
    expect(got.customDomains).toEqual({ available: true, included: null });
    expect(got.badge).toEqual({ shown: true, canHide: false });
    expect(got.changes).toBe(2);
  });

  it('names a domain to a Participant only once it is Live', () => {
    const reader = { edit: false, manage: false };
    for (const state of ['waiting_dns', 'issuing', 'dns_error', 'certificate_error'] as const)
      expect(statusFor(status(state), reader).domain).toBeNull();
    expect(statusFor(status('live'), reader).domain).toMatchObject({
      hostname: 'www.example.com',
      state: 'live',
      records: [],
    });
    expect(statusFor(status('live'), { edit: false, manage: false }).domain?.detail).toBeNull();
  });
});
