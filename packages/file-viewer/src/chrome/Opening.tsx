'use client';

// While a file opens (liveworkspace/docs/specs/006-media/file-viewer.md "When it can't be shown"): a spinner, what is
// opening, and, where it can be told, how far it is. It waits a moment first, so a file that is quick shows nothing.
export function Opening({ name, progress }: { name: string; progress?: number }) {
  const percent = progress === undefined ? 0 : Math.round(progress * 100);
  return (
    <div
      data-file-opening=""
      className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-4 px-6 text-white [animation:fade-in_150ms_ease-out_150ms_both] motion-reduce:[animation:none]"
    >
      <svg
        width="34"
        height="34"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        aria-hidden
        className="animate-spin motion-reduce:animate-none"
      >
        <circle cx="12" cy="12" r="9" opacity=".25" />
        <path d="M21 12a9 9 0 0 0-9-9" />
      </svg>
      <p role="status" className="m-0 max-w-full truncate text-[13.5px] text-white/80">
        Opening {name}
      </p>
      {progress === undefined ? null : (
        <span
          role="progressbar"
          aria-label={`Opening ${name}`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
          className="block h-1 w-44 overflow-hidden rounded-full bg-white/20"
        >
          <span
            className="block h-full rounded-full bg-white transition-[width] duration-short motion-reduce:transition-none"
            style={{ width: `${Math.max(4, percent)}%` }}
          />
        </span>
      )}
    </div>
  );
}
