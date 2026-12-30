import { describe, expect, it } from 'vitest';
import {
  capWorkbenchRole,
  pairingCoversScope,
  workbenchAmbientHeaders,
  isWorkbenchSessionFormat,
  normaliseWorkbenchName,
  parseWorkbenchOrigin,
  workbenchRouteVerdict,
  WORKBENCH_NAME_MAX_LENGTH,
  WORKBENCH_ORIGIN_MAX_LENGTH,
  WORKBENCH_SESSION_PREFIX,
} from './workbench';

describe('parseWorkbenchOrigin', () => {
  it.each([
    'https://example.com',
    'https://spinner.example.com:8443',
    'http://localhost:5175',
    'http://127.0.0.1:5175',
    'http://[::1]:5175',
    'https://127.0.0.1:5175',
    'https://192.168.1.20:5175',
  ])('accepts %s', (input) => {
    const parsed = parseWorkbenchOrigin(input);
    expect(parsed).toEqual({ ok: true, origin: input });
  });

  it.each([
    ['a wildcard', '*'],
    ['the null origin', 'null'],
    ['an empty string', ''],
    ['a path', 'https://example.com/app'],
    ['a trailing slash', 'https://example.com/'],
    ['a query', 'https://example.com?x=1'],
    ['a fragment', 'https://example.com#x'],
    ['credentials', 'https://user:pw@example.com'],
    ['http on a public host', 'http://example.com'],
    ['http on a LAN address', 'http://192.168.1.20:5175'],
    ['a default port written out', 'https://example.com:443'],
    ['upper case the browser would lower', 'https://Example.com'],
    ['another scheme', 'vscode-webview://abc'],
    ['a file URL', 'file:///tmp/x'],
    ['no scheme', 'example.com'],
    ['surrounding space', ' https://example.com'],
  ])('refuses %s', (_why, input) => {
    expect(parseWorkbenchOrigin(input)).toEqual({ ok: false });
  });

  it('refuses an origin longer than the cap', () => {
    const host = `${'a'.repeat(WORKBENCH_ORIGIN_MAX_LENGTH)}.com`;
    expect(parseWorkbenchOrigin(`https://${host}`)).toEqual({ ok: false });
  });
});

describe('isWorkbenchSessionFormat', () => {
  it('tells an lvw_ session from a token and from a malformed one', () => {
    const store = `.${'0f'.repeat(32)}`;
    expect(isWorkbenchSessionFormat(`${WORKBENCH_SESSION_PREFIX}${'a'.repeat(43)}${store}`)).toBe(
      true,
    );
    expect(isWorkbenchSessionFormat(`${WORKBENCH_SESSION_PREFIX}${'a'.repeat(43)}`)).toBe(false);
    expect(isWorkbenchSessionFormat(`lwt_${'a'.repeat(43)}${store}`)).toBe(false);
    expect(isWorkbenchSessionFormat(`${WORKBENCH_SESSION_PREFIX}${'a'.repeat(42)}${store}`)).toBe(
      false,
    );
    expect(isWorkbenchSessionFormat(`${WORKBENCH_SESSION_PREFIX}${'a'.repeat(42)}!${store}`)).toBe(
      false,
    );
  });
});

describe('capWorkbenchRole', () => {
  it('takes the lower of the two on the ladder', () => {
    expect(capWorkbenchRole('edit', 'view')).toBe('view');
    expect(capWorkbenchRole('view', 'edit')).toBe('view');
    expect(capWorkbenchRole('edit', 'participate')).toBe('participate');
    expect(capWorkbenchRole('edit', 'edit')).toBe('edit');
  });

  it('gives the role itself without a ceiling', () => {
    expect(capWorkbenchRole('edit')).toBe('edit');
    expect(capWorkbenchRole('view', undefined)).toBe('view');
  });
});

describe('workbenchRouteVerdict', () => {
  const session = { scope: 'site' as const, siteId: 'doc1', ownerId: 'user_1' };
  const verdict = (method: string, path: string) =>
    workbenchRouteVerdict(method, ['api', ...path.split('/')], session);

  it.each([
    ['GET', 'capabilities'],
    ['GET', 'openapi.json'],
    ['GET', 'templates'],
    ['GET', 'templates/kanban'],
    ['GET', 'icons'],
    ['GET', 'schema'],
    ['GET', 'schema/square'],
    ['GET', 'participants/user_1'],
    ['GET', 'preferences'],
    ['POST', 'images'],
    ['GET', 'images/img1'],
    ['GET', 'sites/doc1'],
    ['PUT', 'sites/doc1'],
    ['GET', 'sites/doc1/tabs/t1'],
    ['PUT', 'sites/doc1/tabs/t1'],
    ['DELETE', 'sites/doc1/tabs/t1'],
    ['PUT', 'sites/doc1/tabs/t1/name'],
    ['POST', 'sites/doc1/tabs/t1/changesets'],
    ['POST', 'sites/doc1/changesets/cs_1/revert'],
    ['GET', 'sites/doc1/changesets'],
    ['GET', 'sites/doc1/changesets/cs_1'],
    ['GET', 'sites/doc1/comments'],
    ['GET', 'sites/doc1/tabs/t1/render.svg'],
    ['POST', 'sites/doc1/tabs/t1/comments'],
    ['POST', 'sites/doc1/tabs/t1/comments/c1/reply'],
    ['POST', 'sites/doc1/tabs/t1/comments/c1/resolve'],
    ['POST', 'sites/doc1/tabs/t1/comments/c1/reopen'],
    ['DELETE', 'sites/doc1/tabs/t1/comments/c1'],
    ['POST', 'sites/doc1/room-ticket'],
    ['DELETE', 'workbench/sessions/current'],
  ])('allows %s %s', (method, path) => {
    expect(verdict(method, path)).toBe('allow');
  });

  it.each([
    ['DELETE', 'sites/doc1'],
    ['POST', 'sites/doc1/copy'],
    ['PUT', 'sites/doc1/folder'],
    ['GET', 'sites/doc1/shared-tabs'],
    ['GET', 'sites/doc1/share'],
    ['POST', 'sites/doc1/share'],
    ['PUT', 'sites/doc1/share-password'],
    ['DELETE', 'sites/doc1/share/abc'],
    ['PUT', 'sites/doc1/thumbnail'],
    ['POST', 'sites/doc1/tabs/t1/link'],
    ['PUT', 'sites/doc1/tabs/t1/presence'],
    ['GET', 'sites'],
    ['POST', 'sites'],
    ['GET', 'folders'],
    ['GET', 'shared'],
    ['GET', 'home'],
    ['GET', 'timeline'],
    ['GET', 'activity'],
    ['GET', 'trash'],
    ['GET', 'placement-defaults'],
    ['GET', 'tokens'],
    ['GET', 'teams'],
    ['DELETE', 'account'],
    ['POST', 'migrate'],
    ['POST', 'guest-id'],
    ['POST', 'oauth'],
    ['PUT', 'preferences'],
    ['PUT', 'participants/user_1'],
    ['GET', 'participants/user_2'],
    ['DELETE', 'images/img1'],
    ['GET', 'images/usage'],
    ['GET', 'images/unused'],
    ['GET', 'images'],
    ['POST', 'workbench/tickets'],
    ['POST', 'workbench/sessions'],
    ['GET', 'workbench/pairings'],
    ['PATCH', 'sites/doc1'],
  ])('confines %s %s', (method, path) => {
    expect(verdict(method, path)).toBe('confined');
  });

  it.each([
    ['GET', 'sites/doc2'],
    ['PUT', 'sites/doc2/tabs/t1'],
    ['GET', 'sites/doc2/share'],
    ['DELETE', 'sites/doc2'],
  ])('answers %s %s as another site', (method, path) => {
    expect(verdict(method, path)).toBe('other-site');
  });
});

describe('normaliseWorkbenchName', () => {
  it('trims a name and keeps it within the cap', () => {
    expect(normaliseWorkbenchName('  Acme Editor ')).toBe('Acme Editor');
    expect(normaliseWorkbenchName('x'.repeat(WORKBENCH_NAME_MAX_LENGTH))).toHaveLength(40);
  });

  it('refuses an empty, overlong or non-string name', () => {
    expect(normaliseWorkbenchName('   ')).toBeNull();
    expect(normaliseWorkbenchName('x'.repeat(WORKBENCH_NAME_MAX_LENGTH + 1))).toBeNull();
    expect(normaliseWorkbenchName(42)).toBeNull();
    expect(normaliseWorkbenchName(undefined)).toBeNull();
  });
});

describe('pairingCoversScope', () => {
  it('lets a workspace pairing through for both scopes, a site pairing for its own only', () => {
    expect(pairingCoversScope('workspace', 'workspace')).toBe(true);
    expect(pairingCoversScope('workspace', 'site')).toBe(true);
    expect(pairingCoversScope('site', 'site')).toBe(true);
    expect(pairingCoversScope('site', 'workspace')).toBe(false);
  });
});

describe('workbenchAmbientHeaders', () => {
  it('refuses every borrowed credential in the site scope, only the guest header in the workspace', () => {
    expect(workbenchAmbientHeaders('site')).toEqual([
      'X-Share-Code',
      'X-Owner-Id',
      'X-Share-Password',
    ]);
    expect(workbenchAmbientHeaders('workspace')).toEqual(['X-Owner-Id']);
  });
});

describe('workbenchRouteVerdict, workspace scope', () => {
  const session = { scope: 'workspace' as const, siteId: null, ownerId: 'user_1' };
  const verdict = (method: string, path: string) =>
    workbenchRouteVerdict(method, ['api', ...path.split('/')], session);

  it.each([
    ['GET', 'capabilities'],
    ['GET', 'openapi.json'],
    ['GET', 'templates/kanban'],
    ['GET', 'icons'],
    ['GET', 'schema/square'],
    ['GET', 'preferences'],
    ['GET', 'participants/user_1'],
    ['GET', 'share/abc123'],
    ['GET', 'sites'],
    ['POST', 'sites'],
    ['GET', 'sites/any-doc'],
    ['PUT', 'sites/any-doc/tabs/t1'],
    ['DELETE', 'sites/any-doc'],
    ['POST', 'sites/any-doc/copy'],
    ['PUT', 'sites/any-doc/folder'],
    ['GET', 'sites/any-doc/share'],
    ['POST', 'sites/any-doc/share'],
    ['PUT', 'sites/any-doc/share-password'],
    ['POST', 'sites/any-doc/room-ticket'],
    ['POST', 'sites/any-doc/tabs/t1/link'],
    ['GET', 'folders'],
    ['POST', 'folders'],
    ['PUT', 'folders/f1'],
    ['DELETE', 'folders/f1'],
    ['GET', 'trash'],
    ['POST', 'trash/doc1/restore'],
    ['GET', 'images'],
    ['GET', 'images/usage'],
    ['DELETE', 'images/img1'],
    ['GET', 'teams'],
    ['GET', 'teams/team1/library'],
    ['DELETE', 'workbench/sessions/current'],
  ])('allows %s %s', (method, path) => {
    expect(verdict(method, path)).toBe('allow');
  });

  it.each([
    ['DELETE', 'account'],
    ['GET', 'account'],
    ['POST', 'migrate'],
    ['POST', 'guest-id'],
    ['GET', 'tokens'],
    ['DELETE', 'tokens/current'],
    ['GET', 'workbench/pairings'],
    ['DELETE', 'workbench/pairings/p1'],
    ['POST', 'workbench/tickets'],
    ['POST', 'workbench/sessions'],
    ['PUT', 'preferences'],
    ['PUT', 'participants/user_1'],
    ['GET', 'participants/user_2'],
    ['POST', 'oauth'],
    ['POST', 'teams'],
    ['PUT', 'teams/team1'],
    ['GET', 'teams/invites'],
    ['POST', 'teams/team1/members'],
    ['GET', 'teams/team1/invite-link'],
    ['GET', 'teams/invite-link/tok'],
    ['PUT', 'sites/any-doc/tabs/t1/presence'],
    ['GET', 'telemetry'],
    ['PATCH', 'sites/any-doc'],
  ])('confines %s %s', (method, path) => {
    expect(verdict(method, path)).toBe('confined');
  });
});
