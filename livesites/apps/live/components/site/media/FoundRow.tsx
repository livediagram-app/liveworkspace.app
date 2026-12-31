'use client';
// What a pasted link was found to be, under its field (docs/specs/030-site/video-and-embeds.md "In the editor"): its
// still, its name and a line, grey blocks while it is read, and a refusal in plain words. Announced as it changes.
import { useState, type ReactNode } from 'react';
import { lucideGlyph } from '@livesites/ui';
import { lucideCircleAlert, lucideGlobe, lucidePlay } from '@liveworkspace/icons/lucide';
import type { FoundState } from './useFoundMedia';

const Alert = lucideGlyph(lucideCircleAlert, 16);
const Globe = lucideGlyph(lucideGlobe, 20);
const Play = lucideGlyph(lucidePlay, 20);

/** A still from another site, or its glyph when there is none or it won't load. */
export function Still({ src, video }: { src: string | undefined; video?: boolean }) {
  const [failed, setFailed] = useState<string | null>(null);
  return (
    <span className="grid h-14 w-24 shrink-0 place-items-center overflow-hidden rounded-lg bg-slate-100 text-slate-500 ring-1 ring-slate-900/10 dark:bg-slate-800 dark:text-slate-400 dark:ring-white/10">
      {src && failed !== src ? (
        <img
          src={src}
          alt=""
          referrerPolicy="no-referrer"
          onError={() => setFailed(src)}
          className="size-full object-cover"
        />
      ) : video ? (
        <Play />
      ) : (
        <Globe />
      )}
    </span>
  );
}

export function FoundRow({
  is,
  children,
}: {
  is: FoundState;
  /** The found link's still, name and line. */
  children: ReactNode;
}) {
  return (
    <div aria-live="polite" className="min-h-[74px]">
      {is.state === 'reading' ? (
        <div role="status" className="flex items-center gap-3 p-2" aria-label="Reading the link">
          <span className="h-14 w-24 shrink-0 animate-pulse rounded-lg bg-slate-200 motion-reduce:animate-none dark:bg-slate-800" />
          <span className="flex-1 space-y-2">
            <span className="block h-3 w-2/3 animate-pulse rounded bg-slate-200 motion-reduce:animate-none dark:bg-slate-800" />
            <span className="block h-3 w-1/3 animate-pulse rounded bg-slate-200 motion-reduce:animate-none dark:bg-slate-800" />
          </span>
        </div>
      ) : is.state === 'refused' ? (
        <p className="flex items-start gap-2 p-2 text-[13px] leading-snug text-amber-800 dark:text-amber-300">
          <span className="mt-px shrink-0">
            <Alert />
          </span>
          {is.words}
        </p>
      ) : is.state === 'found' ? (
        <div className="flex items-center gap-3 rounded-xl bg-slate-50 p-2 dark:bg-slate-800/60">
          {children}
        </div>
      ) : null}
    </div>
  );
}

export function FoundWords({ name, line }: { name: string; line: string }) {
  return (
    <span className="min-w-0">
      <span className="block truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
        {name}
      </span>
      <span className="block text-[13px] leading-snug text-slate-600 dark:text-slate-300">
        {line}
      </span>
    </span>
  );
}
