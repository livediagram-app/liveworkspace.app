'use client';
// Where a button or link goes (site-editor.md "Right panel", Link): None, a Page of the site, a Website or an Email,
// as segments, then the page or the address. The page list ends with New Page…, which asks for a name in place and
// adds that page with the link pointed at it, so a button can lead to a page that doesn't exist yet. A website typed without its scheme gets `https://` when the field is
// left; an email says when it isn't one, and an address when the site could never link to it. The address is saved when the field is left or Enter is pressed; Escape
// puts it back.
import { useId, useState } from 'react';
import { isComposingKey, Select } from '@livesites/ui';
import { SITE_LIMITS, safeHref, type Site, type SiteLink } from '@livesites/design/site';
import { INPUT, PictureChoice } from './fields';
import { AddPageForm } from '../pages/AddPageForm';

const NEW_PAGE = '__new-page';

type Kind = 'none' | 'page' | 'url' | 'email';

const KINDS: { id: Kind; label: string }[] = [
  { id: 'none', label: 'None' },
  { id: 'page', label: 'Page' },
  { id: 'url', label: 'Website' },
  { id: 'email', label: 'Email' },
];

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** A typed web address as one a visitor's browser opens: `https://` added when it has no scheme. */
export function normaliseUrl(typed: string): string {
  const t = typed.trim();
  if (!t) return '';
  if (/^[a-z][a-z0-9+.-]*:/i.test(t) || t.startsWith('/') || t.startsWith('#')) return t;
  return `https://${t}`;
}

/** An automatic link's address as a person reads it: the email, or the number without `tel:`. */
const autoWords = (link: SiteLink) =>
  link.kind === 'email' ? link.email : link.kind === 'url' ? link.url.replace(/^tel:/, '') : '';

export function LinkField({
  site,
  value,
  onChange,
  onNewPage,
  auto,
}: {
  site: Site;
  value: SiteLink | undefined;
  onChange: (link: SiteLink | undefined) => void;
  /** Adds a page with this name and points the link at it (one undo step). Without it, no New Page… */
  onNewPage?: (title: string) => void;
  /** Where the link goes with None, by its words (an email or phone number: `autoLink`). */
  auto?: SiteLink | null;
}) {
  const [naming, setNaming] = useState(false);
  const canAdd = !!onNewPage && site.pages.length < SITE_LIMITS.pages;
  const kind: Kind =
    value?.kind === 'page' || value?.kind === 'url' || value?.kind === 'email'
      ? value.kind
      : 'none';
  const pageId = useId();
  return (
    <div className="space-y-2">
      <PictureChoice<Kind>
        label="Goes To"
        options={KINDS.map((k) => ({ value: k.id, label: k.label, picture: null, caption: true }))}
        value={kind}
        onChange={(next) => {
          if (next === kind) return;
          if (next === 'none') onChange(undefined);
          else if (next === 'page') onChange({ kind: 'page', pageId: site.pages[0]?.id ?? '' });
          else if (next === 'url') onChange({ kind: 'url', url: '' });
          else onChange({ kind: 'email', email: '' });
        }}
      />
      {!value && auto ? (
        <p className="text-[11px] leading-snug text-slate-500 dark:text-slate-400">
          Goes to {autoWords(auto)} by itself.
        </p>
      ) : null}
      {value?.kind === 'page' && naming && onNewPage ? (
        <AddPageForm
          site={site}
          parentId={null}
          onDone={(added) => {
            setNaming(false);
            if (added) onNewPage(added.title);
          }}
        />
      ) : value?.kind === 'page' ? (
        <Select
          id={pageId}
          aria-label="Page"
          size="md"
          value={value.pageId}
          onChange={(e) => {
            const next = e.currentTarget.value;
            if (next === NEW_PAGE) setNaming(true);
            else onChange({ kind: 'page', pageId: next });
          }}
          className="w-full"
          selectClassName="h-8 w-full text-[13px]"
        >
          {site.pages.map((p) => (
            <option key={p.id} value={p.id}>
              {p.title} ({p.route})
            </option>
          ))}
          {canAdd ? <option value={NEW_PAGE}>New Page…</option> : null}
        </Select>
      ) : null}
      {value?.kind === 'url' || value?.kind === 'email' ? (
        <AddressInput
          key={value.kind}
          kind={value.kind}
          value={value.kind === 'url' ? value.url : value.email}
          onCommit={(typed) =>
            onChange(
              value.kind === 'url'
                ? { kind: 'url', url: normaliseUrl(typed) }
                : { kind: 'email', email: typed.trim() },
            )
          }
        />
      ) : null}
    </div>
  );
}

function AddressInput({
  kind,
  value,
  onCommit,
}: {
  kind: 'url' | 'email';
  value: string;
  onCommit: (typed: string) => void;
}) {
  // What is typed while the field has focus; out of it, the saved address (which a change elsewhere may move).
  const [typed, setTyped] = useState<string | null>(null);
  const draft = typed ?? value;
  const setDraft = (next: string) => setTyped(next);
  const hint = useId();
  // An address is one the published page would write as a link: the renderer's own check.
  const bad =
    draft.trim() !== '' &&
    (kind === 'email' ? !EMAIL.test(draft.trim()) : !safeHref(normaliseUrl(draft)));
  return (
    <div>
      <input
        type={kind === 'url' ? 'url' : 'email'}
        inputMode={kind}
        aria-label={kind === 'url' ? 'Web Address' : 'Email Address'}
        aria-invalid={bad || undefined}
        aria-describedby={bad ? hint : undefined}
        autoFocus={value === ''}
        className={`${INPUT} ${bad ? 'border-amber-500 focus:border-amber-500 focus:ring-amber-500/25 dark:border-amber-400' : ''}`}
        value={draft}
        placeholder={kind === 'url' ? 'example.com' : 'hello@example.com'}
        spellCheck={false}
        autoCapitalize="off"
        autoCorrect="off"
        onFocus={() => setTyped(value)}
        onChange={(e) => setDraft(e.currentTarget.value)}
        onBlur={() => {
          setTyped(null);
          if (draft !== value) onCommit(draft);
        }}
        onKeyDown={(e) => {
          if (isComposingKey(e.nativeEvent)) return;
          if (e.key === 'Enter') e.currentTarget.blur();
          else if (e.key === 'Escape') {
            e.stopPropagation();
            setDraft(value);
            // The draft is put back before the blur reads it.
            requestAnimationFrame(() => (e.target as HTMLInputElement).blur());
          }
        }}
      />
      {bad ? (
        <p id={hint} className="mt-1 text-[11px] text-amber-700 dark:text-amber-300">
          {kind === 'email'
            ? 'That doesn’t look like an email address yet.'
            : 'That address can’t be a link. Use one that starts with https://.'}
        </p>
      ) : null}
    </div>
  );
}
