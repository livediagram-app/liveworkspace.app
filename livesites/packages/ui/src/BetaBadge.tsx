// The "Beta" badge beside the livesites logo, in the landing page's header and the editor's logo card (Thomas,
// 2026-12-29: 'Add a "BETA" badge next to the logo in the landing page and the editor'). A small tinted pill, read
// as words, not part of the logo.
export function BetaBadge({ className = '' }: { className?: string }) {
  return (
    <span
      data-beta-badge=""
      className={`inline-flex h-5 shrink-0 select-none items-center rounded-full bg-brand-50 px-1.5 text-[10px] font-semibold uppercase leading-none tracking-wider text-brand-700 ring-1 ring-inset ring-brand-200 dark:bg-brand-500/15 dark:text-brand-200 dark:ring-brand-400/30 ${className}`.trim()}
    >
      <span className="text-optical-line">Beta</span>
    </span>
  );
}
