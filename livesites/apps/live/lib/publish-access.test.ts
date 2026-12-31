import { describe, expect, it } from 'vitest';
import { liveStatus } from '@/components/publish/publish-testing';
import { publishAccess, publishMode, readerStatus } from './publish-access';

const session = (over: Partial<Parameters<typeof publishAccess>[0]> = {}) =>
  publishAccess({
    hydrated: true,
    siteId: 'd1',
    isOffline: false,
    level: 'edit',
    tabScope: null,
    ...over,
  });
const NONE = { open: false, publish: false, gated: false };

describe('publishAccess', () => {
  it('opens for an Editor to publish and for a Participant to read, and never for a Viewer', () => {
    expect(session()).toEqual({ open: true, publish: true, gated: false });
    expect(session({ level: 'participate' })).toEqual({ open: true, publish: false, gated: false });
    expect(session({ level: 'view' })).toEqual(NONE);
  });

  it("gates an Editor's Offline site, and offers nobody else anything there", () => {
    expect(session({ isOffline: true })).toEqual({ open: false, publish: false, gated: true });
    expect(session({ isOffline: true, level: 'participate' })).toEqual(NONE);
  });

  it('waits for the site, and leaves out a link to one tab', () => {
    expect(session({ hydrated: false })).toEqual(NONE);
    expect(session({ siteId: null })).toEqual(NONE);
    for (const level of ['edit', 'participate'] as const)
      expect(session({ level, tabScope: 't1' })).toEqual(NONE);
  });
});

describe('publishMode', () => {
  const can = (publish: boolean, signedIn: boolean) =>
    liveStatus({ can: { publish, manage: false, signedIn } });

  it('is to publish for an Editor, before and after the status is read', () => {
    expect(publishMode(null, true)).toBe('publish');
    expect(publishMode(can(true, true), true)).toBe('publish');
  });

  it("asks only a guest in an Editor's place to sign in", () => {
    expect(publishMode(can(false, false), true)).toBe('sign-in');
    expect(publishMode(can(false, false), false)).toBe('read');
  });

  it('is to read without the role, whichever of the session and the server says so', () => {
    expect(publishMode(null, false)).toBe('read');
    expect(publishMode(can(true, true), false)).toBe('read');
    expect(publishMode(can(false, true), true)).toBe('read');
  });
});

describe('readerStatus', () => {
  it('drops every permission, and a domain that is not Live', () => {
    const domain = {
      hostname: 'www.example.com',
      detail: null,
      records: [],
      checkedAt: null,
      releasesAt: null,
    };
    const pending = readerStatus(liveStatus({ domain: { ...domain, state: 'waiting_dns' } }));
    expect(pending.can).toEqual({ publish: false, manage: false, signedIn: true });
    expect(pending.domain).toBeNull();
    const live = readerStatus(liveStatus({ domain: { ...domain, state: 'live' } }));
    expect(live.domain?.hostname).toBe('www.example.com');
  });
});
