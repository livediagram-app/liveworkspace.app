'use client';
// How a connected section shows (docs/specs/050-connected-content/connected-content.md "Choose how it shows"): each
// kind's own choices, shared by Connect Content and the Design panel's From. Every kind: its Show, the layout.
// Articles: how many and A Page per Article with its route. Forms: which form and the button's words. Designs: which
// pages.
import { ChoiceSkeleton, Field, INPUT, SELECT, ShowToggle } from './option-parts';
import type { ConnectedSectionKind, ConnectedState } from '@livesites/design/site';
import { CardsOptions } from './CardsOptions';
import { DiagramOptions } from './DiagramOptions';
import {
  ARTICLE_COUNTS,
  ARTICLE_SHOWS,
  DECK_SHOW_CHOICES,
  INFOGRAPHIC_SHOW_CHOICES,
  SITE_SHOW_CHOICES,
  DOCS_SHOW_CHOICES,
  FORM_SHOW_CHOICES,
  type ConnectDraft,
} from './connect-draft';

export function ShowOptions({
  kind,
  draft,
  onChange,
  routeProblem,
  loadingChoices,
  state,
}: {
  kind: ConnectedSectionKind;
  draft: ConnectDraft;
  onChange: (patch: Partial<ConnectDraft>) => void;
  /** Why the posts route can't be used, or null. */
  routeProblem?: string | null;
  /** A form's tabs or a design's pages still loading. */
  loadingChoices?: boolean;
  /** The source's last read: a Cards section's fields and a deck's slides come from it. */
  state?: ConnectedState | null | undefined;
}) {
  if (kind === 'diagram')
    return loadingChoices ? (
      <ChoiceSkeleton />
    ) : (
      <DiagramOptions draft={draft} onChange={onChange} />
    );
  if (kind === 'cards')
    return loadingChoices ? (
      <ChoiceSkeleton />
    ) : (
      <CardsOptions draft={draft} onChange={onChange} state={state} />
    );
  if (kind === 'deck') {
    const slides =
      state && typeof state === 'object' && 'kind' in state && state.kind === 'deck'
        ? state.slides
        : [];
    return (
      <div className="flex flex-col gap-3">
        <ShowToggle
          choices={DECK_SHOW_CHOICES}
          value={draft.deckShow}
          onChange={(deckShow) => onChange({ deckShow })}
        />
        {draft.deckShow === 'featured' ? (
          <>
            {slides.length > 1 ? (
              <Field label="Slide">
                <select
                  className={SELECT}
                  value={draft.slide || slides[0]!.id}
                  onChange={(e) => onChange({ slide: e.currentTarget.value })}
                >
                  {slides.map((sl, i) => (
                    <option key={sl.id} value={sl.id}>
                      {`${i + 1}. ${sl.name}`}
                    </option>
                  ))}
                </select>
              </Field>
            ) : null}
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Featured shows this slide's speaker notes on the site.
            </p>
          </>
        ) : null}
      </div>
    );
  }
  if (kind === 'infographic')
    return (
      <ShowToggle
        choices={INFOGRAPHIC_SHOW_CHOICES}
        value={draft.infographicShow}
        onChange={(infographicShow) => onChange({ infographicShow })}
      />
    );
  if (kind === 'articles')
    return (
      <div className="flex flex-col gap-3">
        <ShowToggle
          choices={ARTICLE_SHOWS}
          value={draft.show}
          onChange={(show) => onChange({ show })}
        />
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
        <ShowToggle
          choices={FORM_SHOW_CHOICES}
          value={draft.formShow}
          onChange={(formShow) => onChange({ formShow })}
        />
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
        <ShowToggle
          choices={SITE_SHOW_CHOICES}
          value={draft.designShow}
          onChange={(designShow) => onChange({ designShow })}
        />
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
  if (kind === 'docs')
    return (
      <ShowToggle
        choices={DOCS_SHOW_CHOICES}
        value={draft.docsShow}
        onChange={(docsShow) => onChange({ docsShow })}
      />
    );
  return null;
}
