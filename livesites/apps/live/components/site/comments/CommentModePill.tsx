'use client';
// Comment mode's pill (docs/specs/030-site/section-comments.md "On the canvas"): while it is on, a quiet pill under
// the site toolbar says what a press does now, and its close (or Escape, or C) ends it.
import { CloseIcon, lucideGlyph } from '@livesites/ui';
import { lucideMessageCircle } from '@liveworkspace/icons/lucide';
import { setSiteEditor, useSiteEditor } from '../site-editor-store';

const Bubble = lucideGlyph(lucideMessageCircle, 14);

export function CommentModePill() {
  const on = useSiteEditor((s) => s.commenting);
  if (!on) return null;
  return (
    <div
      role="status"
      data-toolbar-obstacle=""
      className="pointer-events-auto fixed left-1/2 top-[72px] z-[var(--z-overlay)] flex -translate-x-1/2 animate-fade-in items-center gap-2 rounded-full border border-cyan-700/20 bg-white py-1 pl-3 pr-1 text-sm font-medium text-slate-800 shadow-lg shadow-slate-900/10 dark:border-cyan-400/25 dark:bg-slate-900 dark:text-slate-100"
    >
      <span className="text-cyan-700 dark:text-cyan-400">
        <Bubble aria-hidden />
      </span>
      <span className="whitespace-nowrap">Click a section to comment</span>
      <button
        type="button"
        aria-label="Stop commenting"
        onClick={() => setSiteEditor({ commenting: false })}
        className="touch-target-y relative flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
      >
        <CloseIcon size={12} />
      </button>
    </div>
  );
}
