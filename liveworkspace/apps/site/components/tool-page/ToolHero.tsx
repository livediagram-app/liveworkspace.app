import type { ReactNode } from 'react';

// The hero of Build with CLI and Web Extension (liveworkspace/docs/specs/010-site/site.md "Build with CLI and Web
// Extension"): the eyebrow naming the page, its headline, lede, two buttons and what it needs, beside its drawing.
// The page's own words and art come in as props, so the two pages share one shape.

export function ToolHero({
  eyebrow,
  title,
  lede,
  actions,
  note,
  art,
}: {
  eyebrow: string;
  title: string;
  lede: ReactNode;
  /** The two buttons: the page's primary first. */
  actions: ReactNode;
  /** What it needs and what it costs, under the buttons. */
  note: ReactNode;
  art: ReactNode;
}) {
  return (
    <section
      aria-labelledby="tool-title"
      className="relative overflow-hidden border-b border-slate-200/70 bg-gradient-to-b from-brand-50/80 via-brand-50/30 to-transparent dark:border-slate-800/70 dark:from-brand-500/10 dark:via-brand-500/5"
    >
      <span
        aria-hidden
        className="absolute inset-0 [background-image:radial-gradient(color-mix(in_srgb,var(--color-brand-500)_12%,transparent)_1px,transparent_1px)] [background-size:22px_22px] [mask-image:linear-gradient(to_bottom,black,transparent_85%)]"
      />
      <div className="relative mx-auto grid max-w-6xl grid-cols-1 items-center gap-12 px-4 pt-14 pb-16 sm:px-6 sm:pt-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,30rem)] lg:pb-20">
        <div className="min-w-0">
          <p className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-xs font-semibold tracking-wide text-brand-700 uppercase ring-1 ring-brand-100 dark:bg-slate-900 dark:text-brand-300 dark:ring-brand-500/20">
            {eyebrow}
          </p>
          <h1
            id="tool-title"
            className="mt-4 text-4xl font-semibold tracking-tight text-balance text-slate-900 sm:text-5xl dark:text-slate-100"
          >
            {title}
          </h1>
          <p className="mt-4 max-w-xl text-lg leading-relaxed text-slate-600 dark:text-slate-300">
            {lede}
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">{actions}</div>
          <p className="mt-5 text-sm text-slate-500 dark:text-slate-400">{note}</p>
        </div>
        <div className="flex min-w-0 justify-center lg:justify-end">{art}</div>
      </div>
    </section>
  );
}
