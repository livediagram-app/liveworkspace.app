import type { SettingsRequest } from '../request';
import type { AccountSecurity, AccountSession } from './SecurityRows';

// Where You're Signed In over the account API's `/sessions` (liveworkspace/docs/specs/010-site/site.md "Settings",
// "Profile"): liveworkspace.app with its session cookie, an editor and an app's Explorer with the person's token. A
// session is known and ended by its id: its token never reaches a page. Its own entry, so the site's welcome, which
// shares the module that asks, loads none of the Settings panel.

type WireSession = {
  id?: unknown;
  current?: unknown;
  userAgent?: unknown;
  createdAt?: unknown;
  updatedAt?: unknown;
};

// A time as ISO text, whether the door answers ISO text or epoch milliseconds.
const iso = (value: unknown): string =>
  typeof value === 'number'
    ? new Date(value).toISOString()
    : typeof value === 'string'
      ? value
      : '';

const toSession = (s: WireSession): AccountSession => {
  const createdAt = iso(s.createdAt);
  return {
    id: typeof s.id === 'string' ? s.id : '',
    current: s.current === true,
    userAgent: typeof s.userAgent === 'string' ? s.userAgent : null,
    createdAt,
    updatedAt: iso(s.updatedAt) || createdAt,
  };
};

// The row says only that it failed: the status and the API's code say why. Never the answer itself or an id.
const failed = (what: string, status: number, error: string) =>
  console.warn(`[settings] ${what} failed`, { status, error });

export function sessionDoor(
  request: SettingsRequest,
): Required<Pick<AccountSecurity, 'sessions' | 'revokeSession' | 'revokeOtherSessions'>> {
  const end = async (path: string, method: 'POST' | 'DELETE', body?: unknown) => {
    const result = await request(path, method, body);
    if (!result.ok) failed('signing a session out', result.status, result.error);
    return result.ok;
  };
  return {
    sessions: async () => {
      const result = await request<{ sessions?: WireSession[] }>('/sessions');
      if (result.ok && Array.isArray(result.data.sessions)) {
        return result.data.sessions.map(toSession);
      }
      if (result.ok) failed('listing sessions', 200, 'malformed');
      else failed('listing sessions', result.status, result.error);
      return null;
    },
    revokeSession: (id) => end(`/sessions/${encodeURIComponent(id)}`, 'DELETE'),
    revokeOtherSessions: () => end('/sessions/revoke-others', 'POST', {}),
  };
}
