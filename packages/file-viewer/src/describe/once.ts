// One event of an element, or its failure (liveworkspace/docs/specs/006-media/file-viewer.md "Describing a file").

/** Resolves at `name`; rejects at `error`, or when `signal` stops the wait. */
export function once(el: EventTarget, name: string, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const done = new AbortController();
    const settle = (end: () => void) => () => {
      done.abort();
      end();
    };
    const options = { signal: done.signal };
    el.addEventListener(
      name,
      settle(() => resolve()),
      options,
    );
    el.addEventListener(
      'error',
      settle(() => reject(new Error(`no ${name}`))),
      options,
    );
    const stop = settle(() => reject(new DOMException('Stopped', 'AbortError')));
    if (signal.aborted) stop();
    else signal.addEventListener('abort', stop, options);
  });
}
