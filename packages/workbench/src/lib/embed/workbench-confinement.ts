// Client confinement for a workbench session (each product's docs/specs/013-workspace/blueprints/workbench-embeds.md
// "The editor in a workbench", WB16): the editor in a workbench frame refuses, before sending, every
// request the api's allow-list would refuse (`workbenchRouteVerdict`, the same function the api runs),
// so a gate the editor missed costs nothing on the wire and never reads as a network error. Only a
// request presenting the session (`Authorization: Bearer lvw_...`) is judged.
import { readErrorCode } from '@liveworkspace/api-schema/http-errors';

export class WorkbenchConfinedError extends Error {
  readonly route: string;
  constructor(route: string) {
    super(`workbench confined: ${route}`);
    this.name = 'WorkbenchConfinedError';
    this.route = route;
  }
}

// `['api', ...]` as the api splits the path, whatever origin or prefix the api base carries.
function segmentsOf(url: string): string[] {
  const parts = new URL(url, 'http://route.invalid').pathname.split('/').filter(Boolean);
  const at = parts.indexOf('api');
  return at === -1 ? parts : parts.slice(at);
}

export function createWorkbenchConfinement<Session>({
  apiRouteLabel,
  isWorkbenchSessionFormat,
  workbenchRouteVerdict,
}: {
  apiRouteLabel: (method: string, url: string) => string;
  isWorkbenchSessionFormat: (value: string) => boolean;
  workbenchRouteVerdict: (
    method: string,
    segments: readonly string[],
    session: Session,
  ) => 'allow' | (string & {});
}) {
  let confinement: Session | null = null;
  let logged = new Set<string>();

  // Set when the editor mounts in a workbench and on every renewal; never cleared when the session
  // ends, so a dead bearer keeps refusing locally.
  function setWorkbenchConfinement(next: Session | null): void {
    confinement = next;
    logged = new Set();
  }

  function getWorkbenchConfinement(): Session | null {
    return confinement;
  }

  // Whether this page is a workbench frame (a live embed's read-only frame among them). Its requests present the
  // session, which only the api knows: the index refuses it (401), so the frame asks the index nothing (no grant, no
  // share links, no open recorded) and reaches its item through the session alone.
  function isWorkbenchConfined(): boolean {
    return confinement !== null;
  }

  function presentsSession(headers: HeadersInit | undefined): boolean {
    const auth = new Headers(headers).get('Authorization');
    return auth !== null && isWorkbenchSessionFormat(auth.replace(/^Bearer /, ''));
  }

  // Whether the session may make this request, asked quietly (no log, no refusal): for a read the editor can do
  // without, so a frame whose session can't read it skips it rather than logging a confined request. True outside a
  // workbench.
  function workbenchAllows(url: string, method = 'GET'): boolean {
    if (!confinement) return true;
    return workbenchRouteVerdict(method.toUpperCase(), segmentsOf(url), confinement) === 'allow';
  }

  // The refusal for a request the session may not make, or null to send it.
  function confinementRefusal(
    url: string,
    init: RequestInit | undefined,
  ): WorkbenchConfinedError | null {
    if (!confinement || !presentsSession(init?.headers)) return null;
    const method = (init?.method ?? 'GET').toUpperCase();
    if (workbenchRouteVerdict(method, segmentsOf(url), confinement) === 'allow') return null;
    const route = apiRouteLabel(method, url);
    if (!logged.has(route)) {
      logged.add(route);
      console.warn('[workbench] request-confined', { method, route });
    }
    return new WorkbenchConfinedError(route);
  }

  // The api refused the session itself (`401 invalid_session`: revoked, unpaired, purged, expired): the
  // workbench page ends (blueprint "The workbench page" step 6). Every response to a request presenting
  // the session passes here; listeners hear each refusal.
  const refusedListeners = new Set<() => void>();

  function subscribeWorkbenchSessionRefused(listener: () => void): () => void {
    refusedListeners.add(listener);
    return () => refusedListeners.delete(listener);
  }

  async function noteWorkbenchResponse(
    init: RequestInit | undefined,
    res: Response,
  ): Promise<void> {
    if (res.status !== 401 || !presentsSession(init?.headers)) return;
    if ((await readErrorCode(res)) !== 'invalid_session') return;
    refusedListeners.forEach((l) => l());
  }

  return {
    setWorkbenchConfinement,
    getWorkbenchConfinement,
    isWorkbenchConfined,
    workbenchAllows,
    confinementRefusal,
    subscribeWorkbenchSessionRefused,
    noteWorkbenchResponse,
  };
}
