// An item's real preview (the index's, extension.md "Toolbar popup"), with a calm placeholder while it loads and the
// app's mark when there is nothing to draw.
import { useEffect, useState } from 'react';
import type { Appearance, ItemView } from '../shared/types';
import { AppIcon } from './AppIcon';
import { rpc } from './rpc';

type Props = {
  item: Pick<ItemView, 'id' | 'app' | 'updatedAt' | 'title'>;
  appearance: Appearance;
  className?: string;
  /** How the picture sits in its box: `cover` crops to fill a card, `contain` shows it whole. */
  fit?: 'cover' | 'contain';
};

export function Preview({ item, appearance, className = '', fit = 'cover' }: Props) {
  const key = `${item.id}:${item.updatedAt}:${appearance}`;
  // The answer for one key; a newer key reads as loading until its own answer comes.
  const [held, setHeld] = useState<{ key: string; src: string | null } | null>(null);
  const src = held?.key === key ? held.src : undefined;
  const setSrc = (next: string | null) => setHeld({ key, src: next });
  useEffect(() => {
    let live = true;
    rpc
      .preview({ id: item.id, v: item.updatedAt, appearance })
      .then((url) => live && setHeld({ key, src: url }))
      .catch(() => live && setHeld({ key, src: null }));
    return () => {
      live = false;
    };
  }, [key, item.id, item.updatedAt, appearance]);

  return (
    <div className={`relative overflow-hidden bg-slate-100 dark:bg-slate-800 ${className}`}>
      {src === undefined && (
        <div className="absolute inset-0 animate-shimmer bg-slate-200/70 dark:bg-slate-700/60" />
      )}
      {src === null && (
        <div className="absolute inset-0 flex items-center justify-center opacity-80">
          <AppIcon app={item.app} size={28} />
        </div>
      )}
      {src && (
        <img
          src={src}
          alt={`Preview of ${item.title}`}
          className={`absolute inset-0 size-full ${fit === 'cover' ? 'object-cover object-left-top' : 'object-contain'}`}
          draggable={false}
          onError={() => setSrc(null)}
        />
      )}
    </div>
  );
}
