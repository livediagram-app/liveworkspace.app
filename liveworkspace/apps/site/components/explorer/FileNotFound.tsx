'use client';

import { buttonClassName } from '@liveworkspace/ui';

/** A file's address nobody here can open: deleted, never there, or not theirs, which are never told apart. */
export function FileNotFound() {
  return (
    <main
      data-file-missing=""
      className="flex flex-1 flex-col items-center justify-center px-6 py-20 text-center"
    >
      <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-50">File Not Found</h1>
      <p className="mt-3 max-w-md text-[15px] text-pretty text-slate-600 dark:text-slate-300">
        It was deleted, or it isn’t shared with you. Ask whoever sent it to share it again.
      </p>
      {/* A page load, so the Explorer opens afresh. */}
      <a href="/explorer" className={buttonClassName({ size: 'md', className: 'mt-6' })}>
        Go to the Explorer
      </a>
    </main>
  );
}
