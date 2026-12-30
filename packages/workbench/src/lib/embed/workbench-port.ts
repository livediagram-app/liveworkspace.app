// The page's side of the workbench messages (each product's docs/specs/013-workspace/workbench-embeds.md "Workbench
// messages", blueprint "Workbench messages"): every send targets the bound origin, so a parent of any
// other origin never receives it; a message is accepted only from the parent window at that origin and
// only once it parses. Anything else from elsewhere is not a workbench's message and is dropped silently;
// an unknown or invalid message from the workbench is logged once per type.

type Message = { type: string };

export type WorkbenchPortOf<ToPage extends Message, ToWorkbench extends Message> = {
  origin: string;
  send: (message: ToWorkbench) => void;
  subscribe: (listener: (message: ToPage) => void) => () => void;
  close: () => void;
};

export function createWorkbenchPortOf<ToPage extends Message, ToWorkbench extends Message>({
  parse,
  replayed,
}: {
  parse: (data: unknown) => ToPage | { ignored: string } | { invalid: string };
  /**
   * A message type whose latest is kept for a listener that subscribes later: the host posts it the moment it hears
   * hello, before the item has loaded and its view is there to listen, so a late listener would never hear it.
   */
  replayed?: ToPage['type'];
}) {
  return function createWorkbenchPort(
    origin: string,
    win: Window,
  ): WorkbenchPortOf<ToPage, ToWorkbench> {
    const listeners = new Set<(message: ToPage) => void>();
    const logged = new Set<string>();
    let latest: ToPage | null = null;
    const logOnce = (line: string, type: string) => {
      const key = `${line} ${type}`;
      if (logged.has(key)) return;
      logged.add(key);
      console.warn(line, { type });
    };

    const onMessage = (event: MessageEvent) => {
      if (event.origin !== origin || event.source !== win.parent) return;
      const parsed = parse(event.data);
      if ('ignored' in parsed) return logOnce('[workbench] message-ignored', parsed.ignored);
      if ('invalid' in parsed) return logOnce('[workbench] message-invalid', parsed.invalid);
      if (replayed !== undefined && parsed.type === replayed) latest = parsed;
      listeners.forEach((l) => l(parsed));
    };
    win.addEventListener('message', onMessage);

    return {
      origin,
      send: (message) => win.parent.postMessage(message, origin),
      subscribe: (listener) => {
        listeners.add(listener);
        if (latest) listener(latest);
        return () => listeners.delete(listener);
      },
      close: () => {
        listeners.clear();
        win.removeEventListener('message', onMessage);
      },
    };
  };
}
