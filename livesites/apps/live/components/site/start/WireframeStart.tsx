'use client';
// Start a Site's From a livedesign Wireframe (docs/specs/030-site/site-ai.md "From a livedesign Wireframe"): the
// person's livedesign designs through the same shared read Connect Content uses, then the chosen design's wireframe
// pages. Make the Site reads that page's elements and converts them (wireframe-to-site.ts).
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { DesignPageChoice, ListedSource } from '@liveworkspace/connected-content';
import { connectedApi, ConnectedError } from '@/lib/api/connected';
import { SourceList } from '../connected/SourceList';

export type WireframeChoice = { design: ListedSource | null; pageId: string | null };

type Pages = { designId: string; pages: DesignPageChoice[] } | { designId: string; error: string };

/** A site's pages a wireframe can start from: its wireframe pages, else every page when none says what it is. */
export function wireframePages(pages: readonly DesignPageChoice[]): DesignPageChoice[] {
  const wire = pages.filter((p) => p.kind === 'wireframe');
  return wire.length ? wire : pages.filter((p) => p.kind === null);
}

export function WireframeStart({
  ownerId,
  value,
  onChange,
}: {
  ownerId: string | null;
  value: WireframeChoice;
  onChange: (next: WireframeChoice) => void;
}) {
  const [answer, setAnswer] = useState<Pages | null>(null);
  const [attempt, setAttempt] = useState(0);
  const designId = value.design?.itemId ?? null;
  // The caller's of the moment, for the read's answer: only a new site or a retry reads again.
  const latest = useRef({ onChange, design: value.design });
  useLayoutEffect(() => {
    latest.current = { onChange, design: value.design };
  });
  useEffect(() => {
    if (!ownerId || !designId) return;
    const ctl = new AbortController();
    connectedApi.designPages(ownerId, designId, ctl.signal).then(
      ({ pages }) => {
        const wire = wireframePages(pages);
        setAnswer({ designId, pages: wire });
        if (wire[0]) latest.current.onChange({ design: latest.current.design, pageId: wire[0].id });
      },
      (err: unknown) => {
        if (ctl.signal.aborted) return;
        setAnswer({
          designId,
          error: err instanceof ConnectedError ? err.message : "Couldn't open it. Try again.",
        });
      },
    );
    return () => ctl.abort();
  }, [ownerId, designId, attempt]);

  if (!ownerId)
    return (
      <p className="mt-6 rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">
        Sign in to start from one of your livedesign wireframes.
      </p>
    );
  const shown = answer && answer.designId === designId ? answer : null;
  return (
    <div className="mt-6 grid gap-5 md:grid-cols-2">
      <section aria-labelledby="start-wire-designs">
        <h3
          id="start-wire-designs"
          className="mb-2 text-sm font-semibold text-slate-900 dark:text-slate-100"
        >
          From livedesign
        </h3>
        <SourceList
          kind="design"
          ownerId={ownerId}
          picked={value.design}
          onPick={(siteItem) => onChange({ design: siteItem, pageId: null })}
        />
      </section>
      <section aria-labelledby="start-wire-pages">
        <h3
          id="start-wire-pages"
          className="mb-2 text-sm font-semibold text-slate-900 dark:text-slate-100"
        >
          Wireframe Page
        </h3>
        {!designId ? (
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Choose one from livedesign, then the wireframe page that becomes the site's home page.
          </p>
        ) : !shown ? (
          <div
            role="status"
            aria-busy="true"
            aria-label="Loading"
            className="flex flex-col gap-1.5"
          >
            {[0, 1].map((i) => (
              <span
                key={i}
                className="h-11 animate-pulse rounded-lg bg-slate-100 motion-reduce:animate-none dark:bg-slate-800"
              />
            ))}
          </div>
        ) : 'error' in shown ? (
          <div role="alert" className="text-sm text-amber-800 dark:text-amber-200">
            <p>{shown.error}</p>
            <button
              type="button"
              onClick={() => setAttempt((n) => n + 1)}
              className="mt-1 cursor-pointer font-semibold underline-offset-2 hover:underline"
            >
              Try Again
            </button>
          </div>
        ) : shown.pages.length === 0 ? (
          <p className="text-sm text-slate-600 dark:text-slate-400">
            It has no wireframe pages. Add one in livedesign, or choose another.
          </p>
        ) : (
          <div role="radiogroup" aria-label="Wireframe Page" className="flex flex-col gap-1.5">
            {shown.pages.map((p) => {
              const on = p.id === value.pageId;
              return (
                <button
                  key={p.id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => onChange({ design: value.design, pageId: p.id })}
                  className={`flex h-11 cursor-pointer items-center rounded-lg border px-3 text-left text-sm ${
                    on
                      ? 'border-brand-600 bg-brand-50 font-medium text-slate-900 dark:border-brand-500 dark:bg-brand-950/50 dark:text-slate-100'
                      : 'border-slate-200 text-slate-700 hover:border-slate-300 dark:border-slate-700 dark:text-slate-200'
                  }`}
                >
                  {p.name}
                </button>
              );
            })}
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              Its boxes become sections and its words come with them. Pictures come over as
              placeholders to replace.
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
