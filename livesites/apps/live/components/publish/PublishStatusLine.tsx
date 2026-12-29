'use client';

// The bottom strip's line (docs/specs/040-publishing/publishing.md "The Publish panel"): where the site is live and how
// many changes are waiting, "Live at livesites.app/live/harbour-and-hearth · 3 changes to publish". A press opens the
// Publish sheet. Nothing shows until the status is read, and nothing on a phone, where the pill carries the dot.
import { openPublish } from './publish-store';
import { usePublishStatus } from './usePublishStatus';
import { statusLine, statusTone, type Tone } from './publish-words';

const DOT: Record<Tone, string> = {
  live: 'bg-emerald-500',
  pending: 'bg-amber-400',
  idle: 'bg-slate-300 dark:bg-slate-600',
  warning: 'bg-amber-500',
  error: 'bg-red-500',
};

export function PublishStatusLine() {
  const status = usePublishStatus();
  const line = statusLine(status);
  if (!line) return null;
  return (
    <button
      type="button"
      data-publish-status=""
      onClick={openPublish}
      className="hidden h-8 min-w-0 shrink cursor-pointer items-center gap-1.5 truncate rounded-md px-2 text-xs text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 sm:flex dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
    >
      <span aria-hidden className={`size-2 shrink-0 rounded-full ${DOT[statusTone(status)]}`} />
      <span className="truncate">{line}</span>
    </button>
  );
}
