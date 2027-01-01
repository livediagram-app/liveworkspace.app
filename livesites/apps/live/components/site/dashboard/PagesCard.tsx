'use client';
// Card 4, Pages (docs/specs/040-publishing/site-dashboard.md "What it shows, in order" 4): each page as its picture with its
// views, most visited first. Choosing one shows that page's own last 7 and 30 days and where its visitors came from.
import { useId, useState } from 'react';
import { Button, lucideGlyph } from '@livesites/ui';
import { lucideTriangleAlert } from '@liveworkspace/icons/lucide';
import type { Site } from '@livesites/design/site';
import { countWords, numberWords, sourcesOf, type PageRow } from './dashboard-model';
import { Bar, CardTitle, DashCard, PagePicture, Tag, TOUCH } from './dash-ui';
import { SourceList } from './VisitsCard';

/** Pages shown before Show All: two rows of five. */
const FIRST = 10;

const FixIcon = lucideGlyph(lucideTriangleAlert, 12);

export function PagesCard({
  site,
  rows,
  elsewhere,
  counted,
  edited,
  fixes,
  onOpenPage,
}: {
  site: Site;
  rows: readonly PageRow[];
  /** Views of addresses the site no longer has. */
  elsewhere: number;
  /** There are numbers to show. */
  counted: boolean;
  edited: ReadonlySet<string>;
  fixes: ReadonlyMap<string, number>;
  onOpenPage: (pageId: string) => void;
}) {
  const [chosen, setChosen] = useState<string | null>(null);
  const [all, setAll] = useState(false);
  const panel = useId();
  const top = Math.max(1, ...rows.map((r) => r.views30));
  const shown = all ? rows : rows.slice(0, FIRST);
  const open = rows.find((r) => r.page.id === chosen) ?? null;
  return (
    <DashCard part="pages" tint="slate" className="p-5 @2xl:p-6">
      <CardTitle
        part="pages"
        aside={counted ? 'Views in the last 30 days, most visited first' : undefined}
      >
        Pages
      </CardTitle>
      <ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-5 @2xl:grid-cols-3 @[60rem]:grid-cols-5">
        {shown.map((row) => {
          const { page } = row;
          const fix = fixes.get(page.id) ?? 0;
          const name = page.title.trim() || page.route;
          const on = page.id === chosen;
          return (
            <li key={page.id} className="min-w-0">
              <button
                type="button"
                data-dash-page={page.id}
                aria-expanded={on}
                aria-controls={on ? panel : undefined}
                onClick={() => setChosen(on ? null : page.id)}
                className="group flex w-full cursor-pointer flex-col gap-2 rounded-xl text-left outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-4 dark:focus-visible:ring-offset-slate-900"
              >
                <span
                  className={`relative block w-full overflow-hidden rounded-xl transition-shadow duration-micro group-active:opacity-90 motion-reduce:transition-none ${
                    on
                      ? 'ring-2 ring-brand-600 dark:ring-brand-400'
                      : 'ring-1 ring-slate-900/10 group-hover:shadow-md group-hover:ring-slate-900/20 dark:ring-white/12 dark:group-hover:ring-white/25'
                  }`}
                >
                  <PagePicture site={site} pageId={page.id} className="aspect-[16/10] w-full" />
                  {edited.has(page.id) ? (
                    <span className="absolute left-2 top-2 flex">
                      <Tag tone="idle">Edited</Tag>
                    </span>
                  ) : null}
                  {fix > 0 ? (
                    <span
                      data-dash-fix=""
                      className="absolute bottom-2 left-2 inline-flex h-5 items-center gap-1 rounded-md bg-white/95 px-1.5 text-[11px] font-semibold text-slate-800 shadow-sm ring-1 ring-slate-900/10 dark:bg-slate-900/95 dark:text-slate-100 dark:ring-white/14"
                    >
                      <span aria-hidden className="text-amber-700 dark:text-amber-300">
                        <FixIcon />
                      </span>
                      <span className="text-optical-line tabular-nums">{fix} to Fix</span>
                    </span>
                  ) : null}
                </span>
                {/* A number too long to stand beside the name takes the next line. */}
                <span className="flex w-full flex-wrap items-baseline justify-between gap-x-2 text-sm">
                  <span className="max-w-full truncate font-medium text-slate-900 dark:text-slate-100">
                    {name}
                  </span>
                  {counted ? (
                    <span data-dash-views="" className="ml-auto whitespace-nowrap">
                      <span className="font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                        {numberWords(row.views30)}
                      </span>
                      <span className="text-xs text-slate-600 dark:text-slate-400">
                        {row.views30 === 1 ? ' view' : ' views'}
                      </span>
                    </span>
                  ) : null}
                </span>
                {counted ? (
                  <span className="w-full">
                    <Bar share={row.views30 / top} />
                  </span>
                ) : null}
              </button>
            </li>
          );
        })}
      </ul>
      {open ? (
        <PageNumbers
          id={panel}
          row={open}
          counted={counted}
          onOpen={() => onOpenPage(open.page.id)}
        />
      ) : null}
      {rows.length > FIRST ? (
        <div className="mt-4">
          <Button
            size="sm"
            variant="ghost"
            className={`-ml-3 ${TOUCH}`}
            aria-expanded={all}
            onClick={() => setAll((v) => !v)}
          >
            {all ? 'Show Fewer' : `Show All ${rows.length}`}
          </Button>
        </div>
      ) : null}
      {elsewhere > 0 ? (
        <p className="mt-4 text-[13px] text-slate-600 dark:text-slate-400">
          {countWords(elsewhere, 'more view')} went to addresses the site no longer has.
        </p>
      ) : null}
    </DashCard>
  );
}

/** One page's own numbers. */
function PageNumbers({
  id,
  row,
  counted,
  onOpen,
}: {
  id: string;
  row: PageRow;
  counted: boolean;
  onOpen: () => void;
}) {
  const name = row.page.title.trim() || row.page.route;
  const sources = sourcesOf(row.from, row.visits30, 5);
  return (
    <section
      id={id}
      aria-label={`${name}’s numbers`}
      data-dash-page-numbers={row.page.id}
      className="mt-5 grid gap-x-8 gap-y-5 rounded-xl border border-slate-200 bg-slate-50 p-4 motion-safe:animate-fade-in @2xl:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] @2xl:p-5 dark:border-slate-700 dark:bg-slate-800/50"
    >
      <div className="flex min-w-0 flex-col items-start gap-4">
        <div className="min-w-0 max-w-full leading-snug">
          <h4 className="truncate text-[15px] font-semibold text-slate-900 dark:text-slate-50">
            {name}
          </h4>
          <p className="truncate text-[13px] text-slate-600 dark:text-slate-400">
            {row.page.route}
          </p>
        </div>
        {counted ? (
          <dl className="grid w-full grid-cols-2 gap-4">
            {(
              [
                ['Last 7 Days', row.views7, row.visits7],
                ['Last 30 Days', row.views30, row.visits30],
              ] as const
            ).map(([label, views, visits]) => (
              <div key={label} className="flex flex-col">
                <dt className="text-[13px] text-slate-600 dark:text-slate-400">{label}</dt>
                <dd className="text-xl font-bold tabular-nums text-slate-900 dark:text-white">
                  {countWords(views, 'view')}
                </dd>
                <dd className="text-[13px] tabular-nums text-slate-600 dark:text-slate-400">
                  {countWords(visits, 'visit')} began here
                </dd>
              </div>
            ))}
          </dl>
        ) : null}
        <Button size="sm" variant="secondary" className={TOUCH} onClick={onOpen}>
          Open Page
        </Button>
      </div>
      <div className="min-w-0">
        <h5 className="text-[13px] font-semibold text-slate-900 dark:text-slate-100">
          Where They Came From
        </h5>
        {sources.length > 0 ? (
          <SourceList sources={sources} className="mt-3" />
        ) : (
          <p className="mt-2 text-sm text-pretty text-slate-600 dark:text-slate-300">
            {row.views30 > 0
              ? 'Everyone who saw this page reached it from another page of your site.'
              : 'Once someone arrives on this page, the website that sent them shows here.'}
          </p>
        )}
      </div>
    </section>
  );
}
