// The page a visit is counted as (livemanage/docs/specs/017-telemetry/telemetry.md). Every person is the one page
// `/person`, and a path that can't be said safely is lost rather than sent.
export type PageViewApp = 'Marketing' | 'Live' | 'Help' | 'Dashboard' | 'Community';

const SEGMENT = /^[a-z0-9._-]{1,60}$/;
const PATH = /^\/$|^(?:\/[a-z0-9._-]{1,60}){1,6}$/;
const MAX_LENGTH = 120;
const MAX_SEGMENTS = 6;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export const isValidPageViewPath = (value: string): boolean =>
  value.length <= MAX_LENGTH && PATH.test(value);

const looksLikeId = (segment: string): boolean =>
  UUID.test(segment) || (segment.length >= 16 && /\d/.test(segment));

export function pageViewPath(pathname: string): string | null {
  let raw: string;
  try {
    raw = decodeURIComponent(pathname);
  } catch {
    return null;
  }
  const segments = raw.toLowerCase().split('/').filter(Boolean);
  // Whatever follows is a person: an id, or a name someone typed into the address.
  if (segments[0] === 'person') return '/person';
  if (segments.at(-1) === 'index.html') segments.pop();
  const named = segments.map((segment) => segment.replace(/\.html$/, ''));
  if (named.length > MAX_SEGMENTS || !named.every((segment) => SEGMENT.test(segment))) return null;
  const id = named.findIndex(looksLikeId);
  if (id === 0) return null;
  const path = `/${(id < 0 ? named : named.slice(0, id)).join('/')}`;
  return isValidPageViewPath(path) ? path : null;
}

/** First path segments the editor serves. */
export const LIVE_ROUTE_SEGMENTS: ReadonlySet<string> = new Set([
  'person',
  'new',
  'explorer',
  'sign-in',
  'get-started',
  'auth',
  'join',
  'offline',
  'offline-action',
  'email-optout',
  'actions',
]);

const APPS: ReadonlyMap<string, PageViewApp> = new Map<string, PageViewApp>([
  ['help', 'Help'],
  ['telemetry', 'Dashboard'],
  ['community', 'Community'],
  ...[...LIVE_ROUTE_SEGMENTS].map((segment): [string, PageViewApp] => [segment, 'Live']),
]);

/** First path segments served by an app other than marketing. */
export const NON_MARKETING_SEGMENTS: readonly string[] = [...APPS.keys()];

export const pageViewApp = (path: string): PageViewApp =>
  APPS.get(path.split('/')[1]!) ?? 'Marketing';
