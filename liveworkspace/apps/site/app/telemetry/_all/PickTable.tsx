'use client';

import type { PickRow } from './pick-figures';

// A table of choices by kind (owner, 2026-12-12): each with its count in the window as a bar, and the span before.
export function PickTable({
  caption,
  rows,
  names,
}: {
  caption: string;
  rows: PickRow[];
  names: Record<string, string>;
}) {
  const most = Math.max(1, ...rows.map((r) => r.now));
  const count = (n: number) => n.toLocaleString('en-GB');
  return (
    <table className="w-full text-left text-sm">
      <caption className="sr-only">{caption}</caption>
      <thead className="text-xs text-slate-500 dark:text-slate-400">
        <tr>
          <th scope="col" className="pb-2 font-medium">
            Choice
          </th>
          <th scope="col" className="w-2/5 pb-2 font-medium">
            <span className="sr-only">As a bar</span>
          </th>
          <th scope="col" className="pb-2 text-right font-medium">
            Now
          </th>
          <th scope="col" className="pb-2 text-right font-medium">
            Before
          </th>
        </tr>
      </thead>
      <tbody className="tabular-nums text-slate-700 dark:text-slate-200">
        {rows.map((r) => (
          <tr key={r.type} className="border-t border-slate-100 dark:border-slate-800">
            <th scope="row" className="py-2 pr-3 font-medium">
              {names[r.type] ?? r.type}
            </th>
            <td className="py-2 pr-3">
              <span
                aria-hidden
                className="block h-2 rounded-full bg-[var(--color-brand-500)]"
                style={{ width: `${(r.now / most) * 100}%`, minWidth: r.now ? 4 : 0 }}
              />
            </td>
            <td className="py-2 text-right">{count(r.now)}</td>
            <td className="py-2 text-right text-slate-500 dark:text-slate-400">
              {count(r.before)}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
