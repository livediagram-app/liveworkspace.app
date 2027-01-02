// The files' pictures for a page drawn small (Contents, a prototype's screen; liveworkspace/docs/specs/004-index/
// linked-files.md "Exports and everywhere else"): each thumbnail this reader can have, by the key a drawing asks for it by
// (linkedFileHrefKey). One they can't has no address, and the drawing stands its quiet box. Nothing is loaded until a page
// shows a file.
import { useEffect, useMemo, useState } from 'react';
import { linkedFileHrefKey } from '@liveworkspace/element-model/linked-file';

const PREFIX = linkedFileHrefKey('');
/** Whether an id a drawing asks for is a file's, not a gallery picture's. */
export const isLinkedFileKey = (id: string): boolean => id.startsWith(PREFIX);

export function useLinkedFileSources(ids: readonly string[]): (key: string) => string | undefined {
  const wanted = [...new Set(ids.filter(isLinkedFileKey))].sort().join('\n');
  const [sources, setSources] = useState<ReadonlyMap<string, string>>(new Map());
  useEffect(() => {
    if (!wanted) return;
    let live = true;
    const stops: (() => void)[] = [];
    const show = (key: string, src: string | null) =>
      setSources((was) => {
        if (!live || (was.get(key) ?? null) === src) return was;
        const next = new Map(was);
        if (src) next.set(key, src);
        else next.delete(key);
        return next;
      });
    void Promise.all([import('./linked-file-reads'), import('./linked-file-pictures')]).then(
      ([{ linkedFileReads }, { takeLinkedThumb }]) => {
        if (!live) return;
        for (const key of wanted.split('\n')) {
          const id = key.slice(PREFIX.length);
          let version: number | undefined;
          let release = () => {};
          const look = () => {
            const read = linkedFileReads.get(id);
            if (read.status === 'loading') return;
            const next = read.status === 'here' ? read.file.thumb : undefined;
            if (next === version) return;
            release();
            release = () => {};
            version = next;
            if (next === undefined) return show(key, null);
            const taken = takeLinkedThumb(id, next);
            release = taken.release;
            void taken.url.then((src) => version === next && show(key, src));
          };
          stops.push(linkedFileReads.watch(id, look), () => release());
          look();
        }
      },
      () => {},
    );
    return () => {
      live = false;
      for (const stop of stops) stop();
      setSources(new Map());
    };
  }, [wanted]);
  return useMemo(() => (key: string) => sources.get(key), [sources]);
}
