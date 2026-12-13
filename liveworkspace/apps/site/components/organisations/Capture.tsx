import { CAPTURES, type CaptureName } from './captures';

// A real capture of the Explorer on the Organisations page (liveworkspace/docs/specs/010-site/site.md "Organisations",
// The captures), in a window frame named for what it shows, or alone for a dialog. One image per appearance, the
// other hidden by the `dark` class, so a page fetches only its own. Lazy unless `eager` (the hero's), and sized, so
// nothing moves as it lands.

export function captureSrc(name: CaptureName, theme: 'light' | 'dark'): string {
  return `/captures/organisations/${name}-${theme}.webp`;
}

export function Capture({
  name,
  title,
  alt,
  eager = false,
  className = '',
}: {
  name: CaptureName;
  /** The window bar's caption ("Harbour Studio · People"); none draws the capture alone, as a dialog. */
  title?: string;
  alt: string;
  eager?: boolean;
  className?: string;
}) {
  const { width, height } = CAPTURES[name];
  return (
    <figure
      className={`m-0 overflow-hidden rounded-2xl bg-white shadow-xl ring-1 shadow-slate-900/10 ring-slate-900/10 dark:bg-slate-900 dark:shadow-black/40 dark:ring-white/10 ${className}`}
    >
      {title ? (
        <div
          aria-hidden
          className="flex items-center gap-1.5 border-b border-slate-200 bg-slate-50 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-950"
        >
          <span className="size-2.5 rounded-full bg-slate-300 dark:bg-slate-700" />
          <span className="size-2.5 rounded-full bg-slate-300 dark:bg-slate-700" />
          <span className="size-2.5 rounded-full bg-slate-300 dark:bg-slate-700" />
          <span className="ml-2 truncate text-xs font-medium text-slate-600 dark:text-slate-400">
            {title}
          </span>
        </div>
      ) : null}
      {(['light', 'dark'] as const).map((theme) => (
        <img
          key={theme}
          src={captureSrc(name, theme)}
          width={width}
          height={height}
          alt={alt}
          // The hero's light take is fetched with the page; every other one as it nears the screen.
          loading={eager && theme === 'light' ? 'eager' : 'lazy'}
          decoding="async"
          className={`block h-auto w-full ${theme === 'light' ? 'dark:hidden' : 'hidden dark:block'}`}
        />
      ))}
    </figure>
  );
}
