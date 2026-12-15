'use client';

// Who is in an item now, as faces: Home's Continue and Live Now, a space's Activity, and the file card's preview corner
// (one-explorer.md "The file card: a dog-ear sheet"). The index keeps names only, so each face is initials on a tone.

import type { ReactNode } from 'react';
import { initials } from '../library/person-name';

// A face's colour from the name, one of six calm tones, so a person keeps theirs on every visit.
const FACE_TONES = [
  'bg-orange-600',
  'bg-sky-700',
  'bg-violet-600',
  'bg-teal-700',
  'bg-pink-700',
  'bg-amber-700',
] as const;
const toneOf = (name: string) => {
  let h = 0;
  for (let i = 0; i < name.length; i += 1) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return FACE_TONES[h % FACE_TONES.length]!;
};

/** Up to three faces, overlapping: the names a call or an edit gives (no picture: the index keeps names only). */
export function Faces({
  names,
  size = 22,
  ring = 'ring-white dark:ring-slate-800',
}: {
  names: readonly string[];
  size?: number;
  ring?: string;
}): ReactNode {
  const shown = names.slice(0, 3);
  if (shown.length === 0) return null;
  return (
    <span aria-hidden className="flex shrink-0 -space-x-1.5">
      {shown.map((name, i) => (
        <span
          key={`${name}-${i}`}
          className={`inline-flex items-center justify-center rounded-full font-bold text-white ring-2 ${ring} ${toneOf(name)}`}
          style={{ width: size, height: size, fontSize: Math.round(size * 0.4) }}
        >
          <span className="text-optical-centre">{initials(name)}</span>
        </span>
      ))}
    </span>
  );
}
