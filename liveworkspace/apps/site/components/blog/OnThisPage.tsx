'use client';

import { useEffect, useState } from 'react';

// On This Page (liveworkspace/docs/specs/010-site/site.md "The Blog", The guide page): the guide's sections as links,
// the one being read marked. Plain links in the exported HTML, so they jump with JavaScript off; once the page runs,
// one IntersectionObserver marks the section nearest the top. A column beside the words from `lg`, a closed
// disclosure above them below it.

type Row = { id: string; title: string };

const ROW =
  'relative -ml-3 flex min-h-11 items-center rounded-[10px] px-3 py-1.5 text-[15px] leading-snug text-slate-900 transition-colors hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-600 dark:text-white dark:hover:bg-slate-800 aria-[current=location]:bg-slate-100 aria-[current=location]:font-semibold dark:aria-[current=location]:bg-slate-800';

function useCurrent(rows: readonly Row[]): string | null {
  const [current, setCurrent] = useState<string | null>(null);
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    const seen = new Map<string, boolean>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) seen.set(entry.target.id, entry.isIntersecting);
        const first = rows.find((row) => seen.get(row.id));
        if (first) setCurrent(first.id);
      },
      { rootMargin: '-80px 0px -55% 0px' },
    );
    for (const row of rows) {
      const section = document.getElementById(row.id);
      if (section) observer.observe(section);
    }
    return () => observer.disconnect();
  }, [rows]);
  return current;
}

function Rows({ rows, current }: { rows: readonly Row[]; current: string | null }) {
  return (
    <ul className="flex flex-col">
      {rows.map((row) => (
        <li key={row.id}>
          <a
            href={`#${row.id}`}
            aria-current={current === row.id ? 'location' : undefined}
            className={ROW}
          >
            {row.title}
          </a>
        </li>
      ))}
    </ul>
  );
}

export function OnThisPage({ rows }: { rows: readonly Row[] }) {
  const current = useCurrent(rows);
  return (
    <>
      <nav
        aria-label="On this page"
        data-agent-skip=""
        className="sticky top-24 hidden self-start lg:block"
      >
        <h2 className="mb-2 text-sm font-semibold text-slate-500 dark:text-slate-400">
          On This Page
        </h2>
        <Rows rows={rows} current={current} />
      </nav>
      <details
        data-agent-skip=""
        className="group rounded-2xl border border-slate-200 bg-white px-[18px] py-1 lg:hidden dark:border-slate-800 dark:bg-slate-900"
      >
        <summary className="relative flex min-h-11 cursor-pointer list-none items-center justify-between py-2 font-semibold text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-600 dark:text-white [&::-webkit-details-marker]:hidden">
          On This Page
          <svg
            aria-hidden
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            className="size-5 shrink-0 text-slate-400 transition-transform group-open:rotate-180 motion-reduce:transition-none"
          >
            <path d="m6 9 6 6 6-6" />
          </svg>
        </summary>
        <nav aria-label="On this page" className="pb-2 pl-3">
          <Rows rows={rows} current={current} />
        </nav>
      </details>
    </>
  );
}
