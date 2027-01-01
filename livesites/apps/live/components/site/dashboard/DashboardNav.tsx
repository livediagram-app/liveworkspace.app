'use client';
// The sidebar's list while the Dashboard shows (docs/specs/040-publishing/site-dashboard.md "The switch"): a link to each of
// its parts, with where that part stands in a small tag.
import type { ReactNode } from 'react';
import { lucideGlyph } from '@livesites/ui';
import {
  lucideChartLine,
  lucideCircleAlert,
  lucideFileText,
  lucideGlobe,
  lucideLink,
} from '@liveworkspace/icons/lucide';
import { usePublishStatus } from '@/components/publish/usePublishStatus';
import { useSite } from '../useSite';
import { numberWords, publishingTag, spanOf } from './dashboard-model';
import { pinPart, useCurrentPart } from './current-part';
import { useDashboard } from './dashboard-store';
import { dashPartId, Tag, type DashPart } from './dash-ui';
import { useNeeds } from './useNeeds';

const ICON = {
  publishing: lucideGlyph(lucideGlobe, 16),
  needs: lucideGlyph(lucideCircleAlert, 16),
  visits: lucideGlyph(lucideChartLine, 16),
  pages: lucideGlyph(lucideFileText, 16),
  from: lucideGlyph(lucideLink, 16),
};

/** Brings a part into view and hands it the focus, gliding unless motion is reduced. */
export function jumpTo(part: DashPart): void {
  const el = document.getElementById(dashPartId(part));
  if (!el) return;
  const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  pinPart(part);
  el.focus({ preventScroll: true });
  el.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' });
}

export function DashboardNav() {
  const { site } = useSite();
  const status = usePublishStatus();
  const visits = useDashboard((s) => s.visits);
  const needs = useNeeds();
  const current = useCurrentPart();
  if (!site) return null;
  const standing = publishingTag(status);
  const count = (n: number) => <Quiet>{numberWords(n)}</Quiet>;
  const rows: { part: DashPart; label: string; tag: ReactNode }[] = [
    {
      part: 'publishing',
      label: 'Publishing',
      tag: standing ? <Tag tone={standing.tone}>{standing.words}</Tag> : null,
    },
    {
      part: 'needs',
      label: 'Needs You',
      tag:
        needs.items.length > 0 ? (
          <Tag tone="pending">{needs.items.length}</Tag>
        ) : needs.checking ? null : (
          <Tag tone="live">None</Tag>
        ),
    },
    {
      part: 'visits',
      label: 'Visits',
      // Nothing is counted before a publish, so no 0 says otherwise.
      tag: visits && status && status.state !== 'never' ? count(spanOf(visits, 30).visits) : null,
    },
    { part: 'pages', label: 'Pages', tag: count(site.pages.length) },
    { part: 'from', label: 'Came From', tag: null },
  ];
  return (
    <nav aria-label="Dashboard" data-dashboard-nav="" className="px-2 py-2">
      <ul className="flex flex-col gap-0.5">
        {rows.map(({ part, label, tag }) => {
          const Glyph = ICON[part];
          return (
            <li key={part}>
              <a
                href={`#${dashPartId(part)}`}
                data-dash-jump={part}
                aria-current={part === current ? 'location' : undefined}
                onClick={(e) => {
                  // The address keeps its own hash, which names the tab.
                  e.preventDefault();
                  jumpTo(part);
                }}
                className="group flex h-10 items-center gap-2.5 rounded-lg px-2.5 text-[13px] font-medium text-slate-700 aria-[current]:bg-brand-50 aria-[current]:text-slate-900 dark:aria-[current]:bg-brand-950/60 dark:aria-[current]:text-white outline-none transition-colors duration-micro hover:bg-slate-100 hover:text-slate-900 focus-visible:ring-2 focus-visible:ring-brand-500 active:bg-slate-200 motion-reduce:transition-none dark:text-slate-200 dark:hover:bg-slate-800 dark:hover:text-white dark:active:bg-slate-700"
              >
                <Glyph
                  aria-hidden
                  className="shrink-0 text-slate-500 group-aria-[current]:text-brand-700 dark:text-slate-400 dark:group-aria-[current]:text-brand-300"
                />
                <span className="min-w-0 flex-1 truncate">{label}</span>
                {tag}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

const Quiet = ({ children }: { children: ReactNode }) => (
  <span className="shrink-0 text-xs tabular-nums text-slate-600 dark:text-slate-400">
    {children}
  </span>
);
