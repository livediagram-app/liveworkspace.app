'use client';
// How a connected section shows (docs/specs/050-connected-content/connected-content.md "Choose how it shows"): each
// kind's own choices, shared by Connect Content and the Design panel's From. Articles: the show, how many and A Page
// per Article with its route. Forms: which form and the button's words. Designs: which pages and the show.
import type { ReactNode } from 'react';
import { SegmentedToggle } from '@liveworkspace/ui';
import type { ArticlesShow, ConnectedSectionKind, DesignShow } from '@livesite/design/site';
import {
  ARTICLE_COUNTS,
  ARTICLE_SHOWS,
  DESIGN_SHOW_CHOICES,
  type ConnectDraft,
} from './connect-draft';

const SELECT =
  'w-full cursor-pointer rounded-md border border-slate-200 bg-white px-2 py-1.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100';
const INPUT =
  'w-full rounded-md border border-slate-200 bg-white px-2 py-1.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100';

function Field({
  label,
  children,
  hint,
}: {
  label: string;
  children: ReactNode;
  hint?: string | null;
}) {
  return (
    <label className="flex flex-col gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
      {label}
      {children}
      {hint ? <span className="font-normal text-amber-700 dark:text-amber-300">{hint}</span> : null}
    </label>
  );
}

export function ShowOptions({
  kind,
  draft,
  onChange,
  routeProblem,
  loadingChoices,
}: {
  kind: ConnectedSectionKind;
  draft: ConnectDraft;
  onChange: (patch: Partial<ConnectDraft>) => void;
  /** Why the posts route can't be used, or null. */
  routeProblem?: string | null;
  /** A form's tabs or a design's pages still loading. */
  loadingChoices?: boolean;
}) {
  if (kind === 'articles')
    return (
      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-slate-600 dark:text-slate-300">Show</span>
          <SegmentedToggle<ArticlesShow>
            label="Show"
            value={draft.show}
            onChange={(show) => onChange({ show })}
            options={ARTICLE_SHOWS.map((o) => ({
              value: o.id,
              label: o.label,
              description: SHOW_WORDS[o.id],
            }))}
          />
        </div>
        {draft.show === 'latest' ? null : (
          <Field label="How Many">
            <select
              className={SELECT}
              value={draft.count}
              onChange={(e) => onChange({ count: Number(e.currentTarget.value) })}
            >
              {ARTICLE_COUNTS.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </Field>
        )}
        <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-800 dark:text-slate-100">
          <input
            type="checkbox"
            checked={draft.postsOn}
            onChange={(e) => onChange({ postsOn: e.currentTarget.checked })}
            className="size-4 accent-cyan-600"
          />
          A Page per Article
        </label>
        {draft.postsOn ? (
          <Field label="Posts Go Under" hint={routeProblem}>
            <input
              className={INPUT}
              value={draft.postsUnder}
              onChange={(e) => onChange({ postsUnder: e.currentTarget.value })}
              spellCheck={false}
              aria-invalid={!!routeProblem || undefined}
            />
          </Field>
        ) : null}
      </div>
    );
  if (kind === 'form') {
    if (loadingChoices) return <ChoiceSkeleton />;
    return (
      <div className="flex flex-col gap-3">
        {draft.formChoices.length > 1 ? (
          <Field label="Form">
            <select
              className={SELECT}
              value={draft.form?.tabId ?? ''}
              onChange={(e) => {
                const tabId = e.currentTarget.value;
                onChange({ form: draft.formChoices.find((f) => f.tabId === tabId) ?? null });
              }}
            >
              {draft.formChoices.map((f) => (
                <option key={f.tabId} value={f.tabId}>
                  {f.name}
                </option>
              ))}
            </select>
          </Field>
        ) : null}
        {draft.form && !draft.form.open ? (
          <p className="text-xs text-amber-700 dark:text-amber-300">
            This form isn't taking answers right now. The site shows it closed until it opens again
            in liveplanner.
          </p>
        ) : null}
        <Field label="Button">
          <input
            className={INPUT}
            value={draft.submit}
            maxLength={40}
            placeholder="Send"
            onChange={(e) => onChange({ submit: e.currentTarget.value })}
          />
        </Field>
      </div>
    );
  }
  if (kind === 'design') {
    if (loadingChoices) return <ChoiceSkeleton />;
    const all = draft.pages.length === 0;
    return (
      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-slate-600 dark:text-slate-300">Show</span>
          <SegmentedToggle<DesignShow>
            label="Show"
            value={draft.designShow}
            onChange={(designShow) => onChange({ designShow })}
            options={DESIGN_SHOW_CHOICES.map((o) => ({
              value: o.id,
              label: o.label,
              description:
                o.id === 'gallery'
                  ? 'The pages side by side, each with its name.'
                  : 'One page large at a time, the rest beside it.',
            }))}
          />
        </div>
        <fieldset className="flex flex-col gap-1.5">
          <legend className="mb-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
            Pages
          </legend>
          <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-800 dark:text-slate-100">
            <input
              type="checkbox"
              checked={all}
              onChange={() => onChange({ pages: [] })}
              className="size-4 accent-cyan-600"
            />
            Every Page
          </label>
          {draft.designPages.slice(0, 24).map((p) => {
            const on = !all && draft.pages.includes(p.id);
            return (
              <label
                key={p.id}
                className="flex cursor-pointer items-center gap-2 text-sm text-slate-800 dark:text-slate-100"
              >
                <input
                  type="checkbox"
                  checked={on}
                  disabled={!on && draft.pages.length >= 12}
                  onChange={() =>
                    onChange({
                      pages: on ? draft.pages.filter((x) => x !== p.id) : [...draft.pages, p.id],
                    })
                  }
                  className="size-4 accent-cyan-600"
                />
                <span className="truncate">{p.name}</span>
              </label>
            );
          })}
        </fieldset>
      </div>
    );
  }
  return null;
}

const SHOW_WORDS: Record<ArticlesShow, string> = {
  latest: 'The three newest as cards in a row.',
  grid: 'Cards three across.',
  list: 'One article to a row.',
  featured: 'The newest large, the rest as rows beside it.',
};

function ChoiceSkeleton() {
  return (
    <div role="status" aria-busy="true" aria-label="Loading" className="flex flex-col gap-2">
      <span className="h-3 w-24 animate-pulse rounded bg-slate-100 motion-reduce:animate-none dark:bg-slate-800" />
      <span className="h-8 w-full animate-pulse rounded-md bg-slate-100 motion-reduce:animate-none dark:bg-slate-800" />
    </div>
  );
}
