// One socket that says when something changed, kept open while the page is looked at (livemanage/docs/specs/015-api/api.md
// "Live updates"). It carries no content, so whoever listens reads again through the ordinary, checked routes.
import { ROOM_PING, ROOM_PONG } from '@liveworkspace/api-schema/room-wire';

/** Where to listen, `refused` to whoever may not, or null when that couldn't be asked. */
export type Ticket = { url: string; lastsMs: number } | 'refused' | null;
type Heard = {
  /** Something changed. `version`: the file's save time, or null when it isn't said or something may have been missed. */
  changed: (version: number | null) => void;
  /** Whether changes are being heard now. */
  hearing: (now: boolean) => void;
};

/** A fresh socket is opened this long before the one in use goes quiet, so nothing falls between them. */
const RENEW_EARLY_MS = 60_000;
const PING_MS = 30_000;
/** No answer to a ping for this long is a connection that died without saying so. */
const PONG_MS = 10_000;
const RETRY_FROM_MS = 1_000;
const RETRY_MOST_MS = 60_000;
/** Someone who may not listen is asked about again this seldom: they may be let back in. */
const REFUSED_MS = 5 * 60_000;
/** Closed by the server over who may listen, or what became of it: 4000 to 4999 are an app's own codes. */
const isAccessClose = (code: number) => code >= 4000 && code < 5000;

const changedIn = (data: unknown): { version: number | null } | null => {
  const [, version] = typeof data === 'string' ? (/^changed(?::(\d+))?$/.exec(data) ?? []) : [];
  return version || data === 'changed' ? { version: version ? Number(version) : null } : null;
};

export function listen(ticket: () => Promise<Ticket>, { changed, hearing }: Heard): () => void {
  let stopped = false;
  let asking = false;
  let socket: WebSocket | null = null;
  /** When the socket in use goes quiet. */
  let quietAt = 0;
  let tries = 0;
  const timers: Partial<Record<'open' | 'ping' | 'pong', ReturnType<typeof setTimeout>>> = {};
  const later = (name: keyof typeof timers, ms: number, run: () => void) => {
    clearTimeout(timers[name]);
    timers[name] = setTimeout(run, ms);
  };
  const away = () => document.visibilityState === 'hidden' || !navigator.onLine;

  const drop = () => {
    const was = socket;
    if (!was) return;
    socket = null;
    clearTimeout(timers.ping);
    clearTimeout(timers.pong);
    hearing(false);
    was.close();
  };
  const openIn = (ms: number) => later('open', ms, () => void open());
  const retry = () => {
    const most = Math.min(RETRY_FROM_MS * 2 ** tries++, RETRY_MOST_MS);
    // A deploy drops every page at once, and they don't come back at once.
    openIn(most / 2 + Math.random() * most);
  };
  const ping = () => {
    if (socket?.readyState !== WebSocket.OPEN) return;
    socket.send(ROOM_PING);
    later('pong', PONG_MS, () => {
      drop();
      retry();
    });
  };
  const beat = () =>
    later('ping', PING_MS, () => {
      if (!away()) ping();
      beat();
    });

  async function open() {
    // Out of sight or offline nothing is opened: `back` opens it.
    if (stopped || asking || away()) return;
    asking = true;
    const given = await ticket().catch(() => null);
    asking = false;
    if (stopped) return;
    if (given === 'refused') {
      // What is on screen is asked for again, and refused the same way.
      if (socket) changed(null);
      drop();
      return openIn(REFUSED_MS);
    }
    if (given === null) return retry();
    const next = new WebSocket(given.url);
    let opened = false;
    next.onopen = () => {
      if (stopped) return next.close();
      opened = true;
      drop();
      socket = next;
      quietAt = Date.now() + given.lastsMs;
      tries = 0;
      openIn(given.lastsMs - RENEW_EARLY_MS);
      beat();
      hearing(true);
    };
    // The server says `changed` as the socket opens, which is how what was missed is caught up with.
    next.onmessage = ({ data }) => {
      if (stopped) return;
      if (data === ROOM_PONG) return clearTimeout(timers.pong);
      const heard = changedIn(data);
      if (heard) changed(heard.version);
    };
    next.onclose = ({ code }) => {
      // One this page closed itself has been replaced, or given up on, already.
      if (stopped || (opened && socket !== next)) return;
      if (opened) drop();
      if (isAccessClose(code)) changed(null);
      retry();
    };
  }

  /** Looked at again, or online again. A socket that slept may be dead, which a ping finds out. */
  const back = () => {
    if (stopped || away()) return;
    if (socket && Date.now() < quietAt - RENEW_EARLY_MS) return ping();
    openIn(0);
  };
  document.addEventListener('visibilitychange', back);
  window.addEventListener('online', back);
  void open();
  return () => {
    stopped = true;
    for (const timer of Object.values(timers)) clearTimeout(timer);
    document.removeEventListener('visibilitychange', back);
    window.removeEventListener('online', back);
    socket?.close();
  };
}
