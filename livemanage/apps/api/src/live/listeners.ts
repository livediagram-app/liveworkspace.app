// The pages listening to one object: a person's own, or the one that stands for a space's list (livemanage/docs/specs/
// 015-api/api.md "Live updates"). They are told that something changed and never what, so a socket holds nothing private.
// Sockets hibernate: an object with pages open and nothing happening isn't running.
import { ROOM_FULL_CLOSE, ROOM_FULL_REASON } from '@liveworkspace/api-schema/room-capacity';
import {
  ACCESS_CHANGED_CLOSE,
  GRANT_LAPSED_CLOSE,
  ROOM_PING,
  ROOM_PONG,
} from '@liveworkspace/api-schema/room-wire';
import { openRoomSockets } from '@liveworkspace/index-app';

/** Until when a page is told of changes, and the share link it got in by, if any. */
export type Listener = { until: number; code: string | null };

/** What the Worker tells the object of who is joining. Only the Worker reaches an object, and it writes this afresh. */
export const LISTENER = 'X-Live-Listener';
/** The object that stands for a space's list. No person's id holds a colon. */
export const spaceObject = (spaceId: string) => `space:${spaceId}`;

/** Far more than any space has pages open. Past it a page asks on its timer, as it does with no socket. */
export const LISTENERS_MOST = 1_000;

export class Listeners {
  private readonly state: DurableObjectState;
  constructor(state: DurableObjectState) {
    this.state = state;
    // Answered without waking the object.
    if (typeof WebSocketRequestResponsePair !== 'undefined')
      state.setWebSocketAutoResponse(new WebSocketRequestResponsePair(ROOM_PING, ROOM_PONG));
  }

  /** Lets a page listen. It is told at once, as it may have missed something on its way here. */
  add(socket: WebSocket, listener: Listener, version: number | null): void {
    if (this.open(Date.now()).length >= LISTENERS_MOST) {
      socket.accept();
      socket.close(ROOM_FULL_CLOSE, ROOM_FULL_REASON);
      return;
    }
    this.state.acceptWebSocket(socket);
    socket.serializeAttachment(listener);
    say(socket, version);
  }

  /** Something changed. `version`: when the file was saved, where that tells it from what a page has. */
  tell(version: number | null = null): void {
    for (const socket of this.open(Date.now())) say(socket, version);
  }

  /** Who may listen may have changed: everyone, or whoever came by one of these links, is told and has to ask again. */
  end(codes?: readonly string[]): number {
    const going = this.open(Date.now()).filter((socket) => {
      const { code } = listenerOf(socket);
      return !codes || (code !== null && codes.includes(code));
    });
    for (const socket of going) close(socket, ACCESS_CHANGED_CLOSE, 'access-changed');
    return going.length;
  }

  /** The sockets still owed a word. One whose time is up is closed here rather than by an alarm, which would wake the
   *  object for every idle page: until now it was told nothing either. */
  private open(now: number): WebSocket[] {
    return openRoomSockets(this.state.getWebSockets()).filter((socket) => {
      if (listenerOf(socket).until > now) return true;
      close(socket, GRANT_LAPSED_CLOSE, 'grant-lapsed');
      return false;
    });
  }
}

const listenerOf = (socket: WebSocket): Listener =>
  (socket.deserializeAttachment() as Listener | null) ?? { until: 0, code: null };

function say(socket: WebSocket, version: number | null): void {
  try {
    socket.send(version === null ? 'changed' : `changed:${version}`);
  } catch {
    // It has gone, and asks again when it is back.
  }
}
function close(socket: WebSocket, code: number, why: string): void {
  try {
    socket.close(code, why);
  } catch {
    // Already gone.
  }
}
