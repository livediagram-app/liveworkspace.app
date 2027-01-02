// Tests only: the server's side of a live update (docs/specs/015-api/api.md "Live updates"), with no network.
import { vi } from 'vitest';

export class FakeSocket {
  static readonly OPEN = 1;
  static all: FakeSocket[] = [];
  /** Whether a new one opens by itself, as it does with a server there. */
  static answers = true;
  /** Whether a ping is answered, as the server does without waking. */
  static pongs = true;
  readyState = 0;
  sent: string[] = [];
  onopen: (() => void) | null = null;
  onmessage: ((event: { data: unknown }) => void) | null = null;
  onclose: ((event: { code: number }) => void) | null = null;
  readonly url: string;

  constructor(url: string) {
    this.url = url;
    FakeSocket.all.push(this);
    queueMicrotask(() => (FakeSocket.answers ? this.open() : this.drop()));
  }
  open() {
    this.readyState = 1;
    this.onopen?.();
  }
  send(text: string) {
    this.sent.push(text);
    if (text === 'ping' && FakeSocket.pongs) queueMicrotask(() => this.say('pong'));
  }
  say(data: unknown) {
    this.onmessage?.({ data });
  }
  /** The connection goes, or the server ends it with a code of its own. */
  drop(code = 1006) {
    if (this.readyState === 3) return;
    this.readyState = 3;
    this.onclose?.({ code });
  }
  close() {
    this.drop(1000);
  }
  static open() {
    return FakeSocket.all.filter((s) => s.readyState === 1);
  }
  static install() {
    FakeSocket.all = [];
    FakeSocket.answers = true;
    FakeSocket.pongs = true;
    vi.stubGlobal('WebSocket', FakeSocket);
  }
}

/** Puts the page out of sight, or back in it. */
export function look(at: 'visible' | 'hidden') {
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(at);
  document.dispatchEvent(new Event('visibilitychange'));
}
