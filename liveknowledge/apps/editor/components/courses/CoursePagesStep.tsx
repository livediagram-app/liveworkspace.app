'use client';

// New Course's second step (docs/specs/030-knowledgebase/courses.md "Making a course"): the pages it reads, at least
// one. The knowledgebase's page tree with a filter on the left, each page ticked on or off; on the right, the pages
// picked in the order they will be read (the order they were ticked), each with Move Up, Move Down and Remove. One
// height whatever is shown, so the dialog never jumps between steps.
import { useMemo, useState, type Dispatch, type SetStateAction } from 'react';
import { isConnectedRow, pageTreeRows } from '@liveknowledge/document';
import { NoMatches, TextInput, lucideGlyph } from '@liveknowledge/ui';
import { lucideArrowDown, lucideArrowUp, lucideX } from '@liveworkspace/icons/lucide';
import { useEditorChrome } from '@/app/document/[id]/EditorContext';
import { sameTabsForBar } from '@/app/document/[id]/editor-view-bars';
import { PageIcon } from '@/components/ask/ask-icons';
import { COURSE_STEPS_MAX as STEPS_MAX } from '@liveknowledge/api-schema';
import { SmallTickIcon } from './course-icons';
import { Presence } from './Presence';

const MoveUpIcon = lucideGlyph(lucideArrowUp, 14);
const MoveDownIcon = lucideGlyph(lucideArrowDown, 14);
const UnpickIcon = lucideGlyph(lucideX, 14);

export function CoursePagesStep({
  picked,
  onChange,
}: {
  picked: string[];
  onChange: Dispatch<SetStateAction<string[]>>;
}) {
  const tabs = useEditorChrome((s) => s.tabs, sameTabsForBar);
  const pages = useMemo(
    () =>
      tabs
        .filter((t) => !isConnectedRow(t))
        .map((t) => ({ ...t, name: t.name || 'Untitled Page' })),
    [tabs],
  );
  const rows = useMemo(() => pageTreeRows(pages), [pages]);
  const [query, setQuery] = useState('');
  const words = query.trim().toLowerCase();
  // Filtered, the tree is flat: a match is shown without the pages above it.
  const shown = words ? rows.filter((r) => r.page.name.toLowerCase().includes(words)) : rows;
  const nameOf = (id: string) => pages.find((p) => p.id === id)?.name ?? 'Untitled Page';
  const full = picked.length >= STEPS_MAX;

  // Each change reads the latest list, so quick ticks never lose one.
  const toggle = (id: string) =>
    onChange((now) =>
      now.includes(id) ? now.filter((x) => x !== id) : now.length >= STEPS_MAX ? now : [...now, id],
    );
  const move = (id: string, by: -1 | 1) =>
    onChange((now) => {
      const at = now.indexOf(id);
      const to = at + by;
      if (at < 0 || to < 0 || to >= now.length) return now;
      const next = [...now];
      next.splice(at, 1);
      next.splice(to, 0, id);
      return next;
    });

  return (
    <div className="grid h-[31rem] max-h-[calc(100dvh-15rem)] min-h-0 grid-rows-[minmax(0,1fr)_auto] gap-4 px-6 py-5 sm:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)] sm:grid-rows-1">
      <section aria-label="This knowledgebase’s pages" className="flex min-h-0 flex-col gap-2.5">
        <TextInput
          type="search"
          value={query}
          aria-label="Find a page"
          placeholder="Find a page"
          onChange={(e) => setQuery(e.target.value)}
        />
        <div
          role="group"
          aria-label="Pages"
          className="min-h-0 flex-1 overflow-y-auto rounded-xl border border-slate-200 p-1 dark:border-slate-700"
        >
          {shown.length === 0 ? (
            <NoMatches
              things="pages"
              query={query}
              icon={<PageIcon />}
              onClear={() => setQuery('')}
              className="h-full"
            />
          ) : (
            shown.map(({ page, depth }) => {
              const on = picked.includes(page.id);
              const place = picked.indexOf(page.id) + 1;
              const blocked = !on && full;
              return (
                <button
                  key={page.id}
                  type="button"
                  role="checkbox"
                  aria-checked={on}
                  aria-disabled={blocked || undefined}
                  onClick={() => (blocked ? undefined : toggle(page.id))}
                  style={{ paddingLeft: 8 + (words ? 0 : (depth - 1) * 16) }}
                  className={`flex min-h-9 w-full items-center gap-2.5 rounded-lg pr-2 text-left text-[13.5px] motion-safe:transition-colors motion-safe:duration-micro focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-600 phone:min-h-11 ${
                    blocked
                      ? 'cursor-not-allowed text-slate-400'
                      : on
                        ? 'bg-brand-50 text-slate-900 dark:bg-brand-500/15 dark:text-slate-50'
                        : 'text-slate-800 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
                  }`}
                >
                  <span
                    aria-hidden
                    className={`flex size-4 shrink-0 items-center justify-center rounded border ${
                      on
                        ? 'border-brand-700 bg-brand-700 text-white dark:border-brand-600 dark:bg-brand-600'
                        : 'border-slate-300 dark:border-slate-600'
                    }`}
                  >
                    {on ? <SmallTickIcon /> : null}
                  </span>
                  <span aria-hidden className="shrink-0 opacity-70">
                    <PageIcon />
                  </span>
                  <span className="min-w-0 flex-1 truncate">{page.name}</span>
                  {on ? (
                    <span className="shrink-0 rounded-full bg-brand-700 px-1.5 text-[11px] font-bold tabular-nums text-white dark:bg-brand-600">
                      <span className="text-optical-centre">{place}</span>
                    </span>
                  ) : null}
                </button>
              );
            })
          )}
        </div>
      </section>
      <section aria-labelledby="course-order" className="flex min-h-0 flex-col gap-2.5">
        <div className="flex h-9 items-center justify-between">
          <h3
            id="course-order"
            className="text-[13px] font-semibold text-slate-900 dark:text-slate-50"
          >
            Reading Order
          </h3>
          <span className="text-[12px] tabular-nums text-slate-500 dark:text-slate-400">
            {picked.length} {picked.length === 1 ? 'page' : 'pages'}
          </span>
        </div>
        {picked.length === 0 ? (
          <p className="flex min-h-0 flex-1 items-center justify-center rounded-xl border border-dashed border-slate-300 px-6 text-center text-[13px] leading-relaxed text-slate-500 dark:border-slate-700 dark:text-slate-400">
            Tick at least one page. They’re read in the order you tick them, and you can change it
            here.
          </p>
        ) : (
          <ol className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto rounded-xl border border-slate-200 p-1 dark:border-slate-700">
            {picked.map((id, i) => (
              <li key={id}>
                <Presence appear>
                  <div className="flex items-center gap-2 rounded-lg py-1.5 pr-1 pl-2">
                    <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-brand-100 text-[11px] font-bold tabular-nums text-brand-800 dark:bg-brand-500/20 dark:text-brand-200">
                      <span className="text-optical-centre">{i + 1}</span>
                    </span>
                    <span className="min-w-0 flex-1 truncate text-[13.5px] text-slate-800 dark:text-slate-100">
                      {nameOf(id)}
                    </span>
                    <OrderButton
                      label={`Move ${nameOf(id)} up`}
                      disabled={i === 0}
                      onClick={() => move(id, -1)}
                    >
                      <MoveUpIcon />
                    </OrderButton>
                    <OrderButton
                      label={`Move ${nameOf(id)} down`}
                      disabled={i === picked.length - 1}
                      onClick={() => move(id, 1)}
                    >
                      <MoveDownIcon />
                    </OrderButton>
                    <OrderButton label={`Remove ${nameOf(id)}`} onClick={() => toggle(id)}>
                      <UnpickIcon />
                    </OrderButton>
                  </div>
                </Presence>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}

function OrderButton({
  label,
  disabled = false,
  onClick,
  children,
}: {
  label: string;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="flex size-7 shrink-0 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-800 focus-visible:outline-2 focus-visible:outline-brand-600 disabled:opacity-30 disabled:hover:bg-transparent phone:size-9 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
    >
      {children}
    </button>
  );
}
