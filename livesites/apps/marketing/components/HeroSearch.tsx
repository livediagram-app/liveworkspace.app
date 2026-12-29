'use client';

import { ctaHref } from '@livesites/api-schema';
import { siteTemplateCreateHref } from '@livesites/templates/site/link';
import { Glyph, START_BLANK_HREF, isComposingKey } from '@livesites/ui';
import { useDeferredValue, useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { heroSearch, type HeroTemplate } from '@/lib/hero-starts';
import { TEMPLATE_SHOT_SIZE, templateShot } from '@/lib/template-shots';

// The hero's template search (docs/specs/019-marketing/marketing-site.md "Hero"): a search form whose
// best matches list under the bar as real links, each making that site template's site. Enter opens the top
// match, Down moves into the list (Up and Down walk it, Up off the top returns to the box), Escape
// clears the box. The list shows while focus is inside the search and the box holds a query. Start
// Blank sits inside the bar, a plain link that opens a new site on one empty page.

const createHref = (id: string) => ctaHref(siteTemplateCreateHref(id), 'Home.HeroSearch');

/** `templates`: the site templates, handed down from the server so the search's script carries only these few words. */
export function HeroSearch({ templates }: { templates: readonly HeroTemplate[] }) {
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);
  // The list follows the box a beat behind, so a fast typist never waits on five previews mounting.
  const shown = useDeferredValue(query);
  const matches = heroSearch(templates, shown);
  const open = focused && shown.trim() !== '';
  const listId = useId();
  const statusId = useId();
  const rootRef = useRef<HTMLFormElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // On a short phone the bar sits low in the first screen, so the list would open below the fold
  // (and under the keyboard): the moment it opens past what is visible, the search scrolls up to
  // sit under the sticky header, its scroll-mt, with the matches in view.
  useEffect(() => {
    if (!open) return;
    const list = document.getElementById(listId);
    const visible = window.visualViewport?.height ?? window.innerHeight;
    if (list && list.getBoundingClientRect().bottom > visible) {
      rootRef.current?.scrollIntoView({ block: 'start' });
    }
  }, [open, listId]);

  const links = () => [
    ...(rootRef.current?.querySelectorAll<HTMLAnchorElement>('[data-hero-result]') ?? []),
  ];
  const onKeyDown = (e: KeyboardEvent) => {
    // Only the box and the results: Start Blank in the bar keeps its own keys.
    const target = e.target as HTMLElement;
    if (target !== inputRef.current && !target.hasAttribute('data-hero-result')) return;
    if (isComposingKey(e)) return;
    // An input method's keys pick or drop a word: the search keeps what is typed.
    if (e.nativeEvent.isComposing || e.nativeEvent.keyCode === 229) return;
    if (e.key === 'Escape') {
      setQuery('');
      inputRef.current?.focus();
      return;
    }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const all = links();
    if (all.length === 0) return;
    e.preventDefault();
    const at = all.indexOf(document.activeElement as HTMLAnchorElement);
    if (e.key === 'ArrowDown') all[Math.min(at + 1, all.length - 1)]?.focus();
    else if (at <= 0) inputRef.current?.focus();
    else all[at - 1]?.focus();
  };

  return (
    <form
      ref={rootRef}
      role="search"
      aria-label="Templates"
      onSubmit={(e) => {
        e.preventDefault();
        const top = heroSearch(templates, query)[0];
        if (top) window.location.assign(createHref(top.id));
      }}
      onKeyDown={onKeyDown}
      // The results are for the box and the list: focus moving to Start Blank in the bar closes
      // them, so it never shows the matches for what was typed.
      onFocus={(e) => setFocused(!(e.target as HTMLElement).closest('[data-hero-blank]'))}
      onBlur={(e) => {
        if (!rootRef.current?.contains(e.relatedTarget)) setFocused(false);
      }}
      className="relative mx-auto mt-12 w-full max-w-2xl sm:mt-14 scroll-mt-20 text-left"
    >
      {/* Tighter gaps and padding below sm: on a 320px phone they leave the box room for its whole
          placeholder ("Search templates") beside Start Blank, instead of "Search templat". */}
      <div
        data-hero-anchor="target"
        className="flex h-16 items-center gap-2 rounded-2xl bg-white pl-4 pr-2 sm:gap-3 sm:pl-5 shadow-[0_0_0_4px_var(--hero-ring)] transition-shadow focus-within:shadow-[0_0_0_4px_var(--hero-ring-focus)]"
      >
        <Glyph size={20} units={24} className="shrink-0 text-slate-500">
          <circle cx="11" cy="11" r="7" />
          <path d="M20 20 L16 16" />
        </Glyph>
        <label htmlFor="hero-search" className="sr-only">
          Search templates
        </label>
        <input
          ref={inputRef}
          id="hero-search"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search templates"
          autoComplete="off"
          aria-controls={listId}
          aria-describedby={statusId}
          className="min-w-0 flex-1 bg-transparent text-base text-slate-900 outline-none placeholder:text-slate-500 sm:text-lg [&::-webkit-search-cancel-button]:hidden"
        />
        <a
          href={ctaHref(START_BLANK_HREF, 'Home.HeroBlank')}
          data-hero-blank=""
          className="inline-flex h-12 shrink-0 items-center rounded-xl bg-(--hero-cta) px-3 text-sm font-semibold text-white transition-colors hover:bg-(--hero-cta-hover) sm:px-5 sm:text-base"
        >
          <span className="text-optical-centre">Start Blank</span>
        </a>
      </div>

      {/* Said once the list settles, for a screen reader: how many matched, or that none did. */}
      <p id={statusId} aria-live="polite" className="sr-only">
        {open
          ? matches.length > 0
            ? `${matches.length} templates match. Press Enter to open the first, or Down to choose.`
            : 'No templates match.'
          : ''}
      </p>

      <div
        id={listId}
        hidden={!open}
        className="absolute inset-x-0 top-[4.75rem] z-30 rounded-2xl bg-white p-2 text-slate-900 border border-cyan-100 shadow-[0_30px_60px_-20px_var(--hero-card-shadow)] dark:border-transparent"
      >
        {matches.length > 0 ? (
          <ul aria-label="Matching templates" className="flex flex-col">
            {matches.map((t) => (
              <li key={t.id}>
                <a
                  data-hero-result=""
                  href={createHref(t.id)}
                  className="flex items-center gap-4 rounded-xl px-3 py-2.5 outline-none hover:bg-slate-100 focus-visible:bg-slate-100 focus-visible:ring-2 focus-visible:ring-cyan-500"
                >
                  {/* The site's own home page, a photograph: never re-lit. */}
                  <span className="block h-12 w-[4.5rem] shrink-0 overflow-hidden rounded-lg ring-1 ring-slate-900/10">
                    <img
                      src={templateShot(t.id, 'desktop-720')}
                      alt=""
                      width={TEMPLATE_SHOT_SIZE['desktop-720'].width}
                      height={TEMPLATE_SHOT_SIZE['desktop-720'].height}
                      decoding="async"
                      className="h-full w-full object-cover object-top"
                    />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-semibold">
                      <span className="sr-only">Use the </span>
                      {t.name}
                      <span className="sr-only"> template</span>
                    </span>
                    <span className="block truncate text-sm text-slate-600">
                      {t.label}: {t.blurb}
                    </span>
                  </span>
                  <span className="hidden shrink-0 items-center rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700 sm:inline-flex">
                    <span className="text-optical-line">{t.category}</span>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-3 py-3 text-[15px] text-slate-700">
            Nothing matches &ldquo;{shown.trim()}&rdquo;. Start blank, or browse every template
            below.
          </p>
        )}
        <a
          data-hero-result=""
          href="#templates"
          className="mt-1 flex items-center justify-between rounded-xl border-t border-slate-100 px-3 py-3 text-sm font-medium text-brand-700 outline-none hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-cyan-500"
        >
          Browse every template
          <span aria-hidden>↓</span>
        </a>
      </div>
    </form>
  );
}
